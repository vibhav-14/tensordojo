"""Sandbox backends: where the harness runs for one submission.

`DockerSandbox` (production): one fresh, locked-down container per run, driven
through the Docker CLI. `LocalUnsafeSandbox` (development only): the same
harness, payload, wall-clock kill, output caps and nonce framing in a plain
subprocess, with NO isolation at all.

The Docker CLI (argument lists, never a shell string) is used instead of the
Docker SDK: no extra dependency, it talks to Docker Desktop's named pipe and
Linux sockets alike, and every command it runs can be copied into a terminal
when an operator debugs a run. Error text from Docker is logged, never returned.
"""

from __future__ import annotations

import json
import logging
import os
import secrets
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import IO, Literal, Protocol

from judge.config import Settings

log = logging.getLogger(__name__)

CONTAINER_PREFIX = "tensordojo-run-"
RUNNER_USER = "10001:10001"
HARNESS_COMMAND = ["python", "-I", "-B", "/opt/tensordojo/harness.py"]
PROGRAM_HARNESS_COMMAND = ["python", "-I", "-B", "/opt/tensordojo/program_harness.py"]
# Compiled programs need a scratch directory they can execute from; /tmp stays noexec.
NATIVE_WORKDIR = "/work"
# Owned by the runner user, mode 0700: a tmpfs is root-owned 0755 by default, so the runner
# could not write its source or binary there.
NATIVE_WORKDIR_TMPFS = f"{NATIVE_WORKDIR}:rw,exec,nosuid,size=64m,uid=10001,gid=10001,mode=0700"
# Tells a harness it is PID 1 of a Docker sandbox (program_harness.SANDBOX_INIT_ENV).
SANDBOX_INIT_ENV = "TENSORDOJO_SANDBOX_INIT"
STDOUT_KEEP_BYTES = 2 * 1024 * 1024
STDERR_KEEP_BYTES = 10 * 1024
DOCKER_COMMAND_TIMEOUT_S = 30
HEALTH_TIMEOUT_S = 5
HEALTH_CACHE_S = 5.0
# What the Docker CLI says about a name it does not know, in lower case.
NO_SUCH_CONTAINER = "no such container"
STOPPED_STATES = ("created", "exited", "dead")


Harness = Literal["function", "program"]


@dataclass(frozen=True)
class RunLimits:
    """What one sandbox run gets: its wall-time budget, its memory, and which harness runs.

    `native` asks for an executable scratch directory (a compiled C++ program runs from it).
    """
    time_ms: int
    memory_mb: int
    harness: Harness = "function"
    native: bool = False


@dataclass(frozen=True)
class SandboxResult:
    stdout: bytes = b""
    stderr: bytes = b""
    exit_code: int | None = None
    timed_out: bool = False
    oom_killed: bool = False
    wall_ms: int = 0
    infra_error: str | None = None


class Sandbox(Protocol):
    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult: ...

    def health(self) -> tuple[bool, bool]:
        """(docker daemon reachable, runner image present)."""
        ...

    def sweep(self) -> None:
        """Remove leftovers of earlier runs that belong to this instance."""
        ...


class _Drain(threading.Thread):
    """Reads a pipe to EOF, keeping only a bounded head or tail of it."""

    def __init__(self, pipe: IO[bytes], keep: int, tail: bool) -> None:
        super().__init__(daemon=True)
        self._pipe, self._keep, self._tail = pipe, keep, tail
        self.data = bytearray()

    def run(self) -> None:
        while chunk := self._pipe.read(65536):
            if self._tail:
                self.data += chunk
                if len(self.data) > 2 * self._keep:
                    del self.data[: len(self.data) - self._keep]
            elif len(self.data) < self._keep:
                self.data += chunk[: self._keep - len(self.data)]
        if self._tail and len(self.data) > self._keep:
            del self.data[: len(self.data) - self._keep]


def _feed(pipe: IO[bytes], payload: bytes) -> None:
    try:
        pipe.write(payload)
        pipe.close()
    except (BrokenPipeError, OSError):
        pass  # the process exited before reading everything; its result says why


def _collect(proc: subprocess.Popen[bytes], payload: bytes, deadline_s: float, kill: Callable[[], object],
             after_exit: Callable[[], object] | None = None) -> tuple[_Drain, _Drain, bool]:
    """Feed the payload, drain both pipes with caps, and enforce the deadline.

    `after_exit` runs once the process has ended and before the pipes are
    drained to EOF, so leftover children holding the pipes cannot stall it.
    """
    assert proc.stdin and proc.stdout and proc.stderr
    out = _Drain(proc.stdout, STDOUT_KEEP_BYTES, tail=True)
    err = _Drain(proc.stderr, STDERR_KEEP_BYTES, tail=False)
    feeder = threading.Thread(target=_feed, args=(proc.stdin, payload), daemon=True)
    for thread in (out, err, feeder):
        thread.start()
    timed_out = False
    try:
        proc.wait(timeout=deadline_s)
    except subprocess.TimeoutExpired:
        timed_out = True
        kill()
        try:
            proc.wait(timeout=DOCKER_COMMAND_TIMEOUT_S)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()
    if after_exit:
        after_exit()
    out.join(DOCKER_COMMAND_TIMEOUT_S)
    err.join(DOCKER_COMMAND_TIMEOUT_S)
    return out, err, timed_out


class DockerSandbox:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        # Names carry an instance id so a sweep only ever touches this instance's containers.
        self._name_prefix = f"{CONTAINER_PREFIX}{settings.instance_id or secrets.token_hex(4)}-"
        self._health_lock = threading.Lock()
        self._health_cache: tuple[float, tuple[bool, bool]] | None = None

    def build_argv(self, name: str, limits: RunLimits) -> list[str]:
        """The `docker run` command. Only service-controlled values: user input goes to stdin."""
        memory = f"{limits.memory_mb}m"
        argv = [
            "docker", "run", "-i",
            "--name", name,
            "--pull", "never",
            "--network", "none",
            "--ipc", "none",
            "--read-only",
            "--tmpfs", "/tmp:rw,noexec,nosuid,size=16m",
            "--memory", memory, "--memory-swap", memory,
            "--pids-limit", "64",
            "--cpus", "1",
            "--cap-drop", "ALL",
            "--security-opt", "no-new-privileges",
            "--user", RUNNER_USER,
            "--ulimit", "nofile=256:256",
            # Output is streamed over the attach connection; "none" stops a
            # chatty program from filling the host disk with container logs.
            "--log-driver", "none",
        ]
        if limits.native:
            argv += ["--tmpfs", NATIVE_WORKDIR_TMPFS, "--env", f"TMPDIR={NATIVE_WORKDIR}"]
        if self._settings.docker_runtime:
            argv += ["--runtime", self._settings.docker_runtime]
        # Either harness runs as PID 1 (no `timeout` wrapper): then nothing dumpable holds the
        # container's stdout, the kernel shields it from signals sent from inside, and it kills
        # and reaps every other process when it discards user code. It keeps its own backstop.
        # --init=false overrides a daemon default ("init": true) that would put tini at PID 1.
        command = PROGRAM_HARNESS_COMMAND if limits.harness == "program" else HARNESS_COMMAND
        argv += ["--init=false", "--env", f"{SANDBOX_INIT_ENV}=1", self._settings.runner_image, *command]
        return argv

    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult:
        docker = shutil.which("docker")
        if docker is None:
            return SandboxResult(infra_error="docker CLI not found on PATH")
        name = f"{self._name_prefix}{uuid.uuid4().hex}"
        deadline_s = (limits.time_ms + self._settings.startup_grace_ms) / 1000
        start = time.monotonic()
        proc: subprocess.Popen[bytes] | None = None
        try:
            proc = subprocess.Popen([docker, *self.build_argv(name, limits)[1:]], stdin=subprocess.PIPE,
                                    stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            out, err, timed_out = _collect(proc, payload, deadline_s, lambda: _docker("kill", name))
            wall_ms = int((time.monotonic() - start) * 1000)
            stderr = bytes(err.data)
            try:
                state = _inspect_state(name)
            except ContainerMissing:
                # Docker never got as far as creating it: no user code ran, so whatever the clock
                # says this is not the user's time limit.
                return SandboxResult(stderr=stderr, wall_ms=wall_ms, timed_out=timed_out,
                                     infra_error=f"runner container {name} was never created")
            if state is None:
                if timed_out:
                    # The deadline passed. A fork bomb can slow Docker until the inspect fails, and
                    # an infrastructure error costs its author nothing.
                    log.warning("could not inspect container %s after it timed out", name)
                    return SandboxResult(stderr=stderr, wall_ms=wall_ms, timed_out=True)
                return SandboxResult(stderr=stderr, wall_ms=wall_ms, timed_out=timed_out,
                                     infra_error=f"could not inspect container {name} after the run")
            if state.get("Error") or str(state.get("StartedAt", "")).startswith("0001-"):
                detail = state.get("Error") or stderr.decode("utf-8", "replace").strip()
                return SandboxResult(stderr=stderr, wall_ms=wall_ms,
                                     infra_error=f"runner container {name} did not start: {detail}")
            return SandboxResult(stdout=bytes(out.data), stderr=stderr, exit_code=state.get("ExitCode"),
                                 timed_out=timed_out, oom_killed=bool(state.get("OOMKilled")), wall_ms=wall_ms)
        except OSError as exc:
            return SandboxResult(infra_error=f"could not run docker: {exc}")
        finally:
            if proc is not None and proc.poll() is None:
                proc.kill()
                proc.wait()
            if proc is not None:
                _remove(name)

    def health(self) -> tuple[bool, bool]:
        """Cached for a few seconds: health checks poll often and each probe spawns processes."""
        with self._health_lock:
            now = time.monotonic()
            if self._health_cache and now - self._health_cache[0] < HEALTH_CACHE_S:
                return self._health_cache[1]
            result = self._probe()
            self._health_cache = (now, result)
            return result

    def _probe(self) -> tuple[bool, bool]:
        if shutil.which("docker") is None:
            return False, False
        docker_ok = _docker("version", "--format", "{{.Server.Version}}", timeout=HEALTH_TIMEOUT_S) is not None
        image_ok = docker_ok and _docker("image", "inspect", self._settings.runner_image,
                                         timeout=HEALTH_TIMEOUT_S) is not None
        return docker_ok, image_ok

    def sweep(self) -> None:
        """Remove stopped containers left by an earlier run of this instance (e.g. after a crash).

        Useful when JUDGE_INSTANCE_ID is stable across restarts; with the random
        default a fresh process owns no earlier containers and this is a no-op.
        """
        status_filters = [arg for state in STOPPED_STATES for arg in ("--filter", f"status={state}")]
        listing = _docker("ps", "-a", "--filter", f"name={self._name_prefix}", *status_filters,
                          "--format", "{{.Names}}")
        for name in (listing or "").split():
            if name.startswith(self._name_prefix):  # the name filter is a substring match
                log.info("removing leftover container %s", name)
                _remove(name)


class _WindowsJob:
    """A Job Object that kills every process in it when terminated or closed.

    Windows has no process groups that a kill reaches; a job holds the harness
    and everything user code starts from it.
    """

    _KILL_ON_JOB_CLOSE = 0x2000
    _EXTENDED_LIMIT_INFORMATION = 9

    def __init__(self) -> None:
        import ctypes
        from ctypes import wintypes

        class BasicLimits(ctypes.Structure):
            _fields_ = [("PerProcessUserTimeLimit", ctypes.c_int64), ("PerJobUserTimeLimit", ctypes.c_int64),
                        ("LimitFlags", wintypes.DWORD), ("MinimumWorkingSetSize", ctypes.c_size_t),
                        ("MaximumWorkingSetSize", ctypes.c_size_t), ("ActiveProcessLimit", wintypes.DWORD),
                        ("Affinity", ctypes.c_size_t), ("PriorityClass", wintypes.DWORD),
                        ("SchedulingClass", wintypes.DWORD)]

        class ExtendedLimits(ctypes.Structure):
            _fields_ = [("BasicLimitInformation", BasicLimits), ("IoInfo", ctypes.c_uint64 * 6),
                        ("ProcessMemoryLimit", ctypes.c_size_t), ("JobMemoryLimit", ctypes.c_size_t),
                        ("PeakProcessMemoryUsed", ctypes.c_size_t), ("PeakJobMemoryUsed", ctypes.c_size_t)]

        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel32.CreateJobObjectW.restype = wintypes.HANDLE
        kernel32.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
        kernel32.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
        kernel32.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
        kernel32.TerminateJobObject.argtypes = [wintypes.HANDLE, wintypes.UINT]
        kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
        self._kernel32 = kernel32
        self._handle = kernel32.CreateJobObjectW(None, None)
        if not self._handle:
            raise OSError(ctypes.get_last_error(), "CreateJobObjectW failed")
        limits = ExtendedLimits()
        limits.BasicLimitInformation.LimitFlags = self._KILL_ON_JOB_CLOSE
        if not kernel32.SetInformationJobObject(self._handle, self._EXTENDED_LIMIT_INFORMATION,
                                                ctypes.byref(limits), ctypes.sizeof(limits)):
            self.close()
            raise OSError(ctypes.get_last_error(), "SetInformationJobObject failed")

    def assign(self, proc: subprocess.Popen[bytes]) -> None:
        import ctypes

        if not self._kernel32.AssignProcessToJobObject(self._handle, int(proc._handle)):  # type: ignore[attr-defined]
            raise OSError(ctypes.get_last_error(), "AssignProcessToJobObject failed")

    def terminate(self) -> None:
        self._kernel32.TerminateJobObject(self._handle, 1)

    def close(self) -> None:
        if self._handle:
            self._kernel32.CloseHandle(self._handle)
            self._handle = None


class LocalUnsafeSandbox:
    """Runs the harness in a plain subprocess. NO isolation: user code can read
    and write anything this user can. Development only, never untrusted users.

    Kept to the Docker contract where it can be: same payload on stdin, same
    wall-clock deadline, same output caps. No memory limit, no network or
    filesystem restriction. The child gets an empty working directory and only
    the environment Python needs to start, so service secrets are not inherited
    (though same-user code can still read the parent's environment, e.g. via
    /proc/<ppid>/environ on Linux). Everything the run starts is killed when it
    ends: a process group on POSIX, a Job Object on Windows. On POSIX two things
    escape: what calls setsid, and a program case still running when this has to
    kill the program harness itself (each case has its own session, which that
    harness normally kills).
    """

    _harnesses = {"function": Path(__file__).resolve().parent / "harness.py",
                  "program": Path(__file__).resolve().parent / "program_harness.py"}
    _passed_env = ("PATH", "SYSTEMROOT", "TEMP", "TMP", "TMPDIR", "LANG")

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult:
        deadline_s = (limits.time_ms + self._settings.startup_grace_ms) / 1000
        env = {k: os.environ[k] for k in self._passed_env if k in os.environ}
        start = time.monotonic()
        with tempfile.TemporaryDirectory(prefix="tensordojo-local-", ignore_cleanup_errors=True) as workdir:
            job = _WindowsJob() if os.name == "nt" else None
            try:
                proc = subprocess.Popen(
                    [sys.executable, "-I", "-B", str(self._harnesses[limits.harness])], cwd=workdir, env=env,
                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                    # Own process group on POSIX, so a kill reaches forked children too.
                    start_new_session=os.name == "posix")
            except OSError as exc:
                if job:
                    job.close()
                return SandboxResult(infra_error=f"could not start the harness: {exc}")
            try:
                if job:
                    job.assign(proc)  # before the payload is fed, so user code has not run yet
                kill = lambda: _kill_tree(proc, job)  # noqa: E731
                out, err, timed_out = _collect(proc, payload, deadline_s, kill, after_exit=kill)
            finally:
                _kill_tree(proc, job)
                proc.wait()
                if job:
                    job.close()
            return SandboxResult(stdout=bytes(out.data), stderr=bytes(err.data), exit_code=proc.returncode,
                                 timed_out=timed_out, wall_ms=int((time.monotonic() - start) * 1000))

    def health(self) -> tuple[bool, bool]:
        return False, False

    def sweep(self) -> None:
        pass  # nothing outlives a local run


def _kill_tree(proc: subprocess.Popen[bytes], job: _WindowsJob | None) -> None:
    """Kill the harness and anything user code started from it, even after the harness exited."""
    if job is not None:
        job.terminate()
        return
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        pass


def make_sandbox(settings: Settings) -> Sandbox:
    if settings.sandbox == "local-unsafe":
        return LocalUnsafeSandbox(settings)
    return DockerSandbox(settings)


def _run_docker(*args: str, timeout: float) -> subprocess.CompletedProcess[bytes] | None:
    """Run a docker CLI command; None if it could not run or did not finish."""
    docker = shutil.which("docker")
    if docker is None:
        return None
    try:
        return subprocess.run([docker, *args], capture_output=True, timeout=timeout, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        log.warning("docker %s failed: %s", args[0], exc)
        return None


def _docker(*args: str, timeout: float = DOCKER_COMMAND_TIMEOUT_S) -> str | None:
    """Run a docker CLI command; return stdout, or None if it failed."""
    done = _run_docker(*args, timeout=timeout)
    return done.stdout.decode("utf-8", "replace") if done and done.returncode == 0 else None


class ContainerMissing(Exception):
    """Docker answered that there is no such container."""


def _inspect_state(name: str) -> dict | None:
    """The container's state, None if Docker did not say; raises ContainerMissing if there is none."""
    done = _run_docker("inspect", "--type", "container", "--format", "{{json .State}}", name,
                       timeout=DOCKER_COMMAND_TIMEOUT_S)
    if done is None:
        return None
    if done.returncode != 0:
        if NO_SUCH_CONTAINER in done.stderr.decode("utf-8", "replace").lower():
            raise ContainerMissing(name)
        return None
    try:
        state = json.loads(done.stdout)
    except json.JSONDecodeError:
        return None
    return state if isinstance(state, dict) else None


def _remove(name: str) -> None:
    docker = shutil.which("docker")
    for _ in range(3):
        if docker is None:
            break
        try:
            done = subprocess.run([docker, "rm", "-f", name], capture_output=True,
                                  timeout=DOCKER_COMMAND_TIMEOUT_S, check=False)
        except (OSError, subprocess.TimeoutExpired) as exc:
            log.error("removing container %s failed: %s", name, exc)
            continue
        stderr = done.stderr.decode("utf-8", "replace")
        if done.returncode == 0 or NO_SUCH_CONTAINER in stderr.lower():
            return
        log.error("removing container %s failed: %s", name, stderr.strip())
    log.error("container %s was not removed; remove it with `docker rm -f %s`", name, name)
