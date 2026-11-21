"""Sandbox backends: where the harness runs for one submission.

`DockerSandbox` (production): one fresh, locked-down container per run, driven
through the Docker CLI. `LocalUnsafeSandbox` (development only): the same
harness, payload, wall-clock kill, output caps and nonce framing in a plain
subprocess, with NO isolation at all.

The Docker CLI (argument lists, never a shell string) is used instead of the Docker
SDK: no extra dependency, it talks to Docker Desktop's named pipe and Linux
sockets alike, and every command it runs can be copied into a terminal when
an operator debugs a run.
"""

from __future__ import annotations

import json
import logging
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from pathlib import Path
from dataclasses import dataclass
from collections.abc import Callable
from typing import IO, Protocol

from judge.config import Settings

log = logging.getLogger(__name__)

CONTAINER_PREFIX = "tensordojo-run-"
RUNNER_USER = "10001:10001"
HARNESS_COMMAND = ["python", "-I", "-B", "/opt/tensordojo/harness.py"]
STDOUT_KEEP_BYTES = 2 * 1024 * 1024
STDERR_KEEP_BYTES = 10 * 1024
DOCKER_COMMAND_TIMEOUT_S = 30
HEALTH_TIMEOUT_S = 5
# Extra seconds the in-container `timeout` waits beyond the service deadline;
# it only matters if the service dies mid-run and cannot kill the container.
BACKSTOP_EXTRA_S = 5


@dataclass(frozen=True)
class RunLimits:
    time_ms: int
    memory_mb: int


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
        pass  # the container exited before reading everything; its result says why


class DockerSandbox:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def build_argv(self, name: str, limits: RunLimits) -> list[str]:
        memory = f"{limits.memory_mb}m"
        backstop_s = (limits.time_ms + self._settings.startup_grace_ms) / 1000 + BACKSTOP_EXTRA_S
        argv = [
            "docker", "run", "-i",
            "--name", name,
            "--pull", "never",
            "--network", "none",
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
        if self._settings.docker_runtime:
            argv += ["--runtime", self._settings.docker_runtime]
        argv += [self._settings.runner_image,
                 "timeout", "--signal=KILL", f"{backstop_s:.1f}", *HARNESS_COMMAND]
        return argv

    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult:
        if shutil.which("docker") is None:
            return SandboxResult(infra_error="docker CLI not found on PATH")
        name = f"{CONTAINER_PREFIX}{uuid.uuid4().hex}"
        deadline_s = (limits.time_ms + self._settings.startup_grace_ms) / 1000
        start = time.monotonic()
        proc: subprocess.Popen[bytes] | None = None
        try:
            proc = subprocess.Popen(self.build_argv(name, limits), stdin=subprocess.PIPE,
                                    stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            out, err, timed_out = _collect(proc, payload, deadline_s, lambda: _docker("kill", name))
            wall_ms = int((time.monotonic() - start) * 1000)
            state = _inspect_state(name)
            stderr = bytes(err.data)
            if state is None or state.get("Error") or str(state.get("StartedAt", "")).startswith("0001-"):
                detail = (state or {}).get("Error") or stderr.decode("utf-8", "replace").strip()
                return SandboxResult(stderr=stderr, wall_ms=wall_ms,
                                     infra_error=f"runner container did not start: {detail}")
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
        if shutil.which("docker") is None:
            return False, False
        docker_ok = _docker("version", "--format", "{{.Server.Version}}", timeout=HEALTH_TIMEOUT_S) is not None
        image_ok = docker_ok and _docker("image", "inspect", self._settings.runner_image,
                                         timeout=HEALTH_TIMEOUT_S) is not None
        return docker_ok, image_ok


class LocalUnsafeSandbox:
    """Runs the harness in a plain subprocess. NO isolation: user code can read
    and write anything this user can. Development only, never untrusted users.

    Kept to the Docker contract where it can be: same payload on stdin, same
    wall-clock deadline, same output caps. No memory limit, no network or
    filesystem restriction. The child gets an empty working directory and only
    the environment Python needs to start, so service secrets are not inherited.
    """

    _harness = Path(__file__).resolve().parent / "harness.py"
    _passed_env = ("PATH", "SYSTEMROOT", "TEMP", "TMP", "TMPDIR", "LANG")

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult:
        deadline_s = (limits.time_ms + self._settings.startup_grace_ms) / 1000
        env = {k: os.environ[k] for k in self._passed_env if k in os.environ}
        start = time.monotonic()
        with tempfile.TemporaryDirectory(prefix="tensordojo-local-") as workdir:
            try:
                proc = subprocess.Popen(
                    [sys.executable, "-I", "-B", str(self._harness)], cwd=workdir, env=env,
                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                    # Own process group on POSIX, so a kill reaches forked children too.
                    start_new_session=os.name == "posix")
            except OSError as exc:
                return SandboxResult(infra_error=f"could not start the harness: {exc}")
            try:
                out, err, timed_out = _collect(proc, payload, deadline_s, lambda: _kill_tree(proc))
            finally:
                _kill_tree(proc)
                proc.wait()
            return SandboxResult(stdout=bytes(out.data), stderr=bytes(err.data), exit_code=proc.returncode,
                                 timed_out=timed_out, wall_ms=int((time.monotonic() - start) * 1000))

    def health(self) -> tuple[bool, bool]:
        return False, False


def _kill_tree(proc: subprocess.Popen[bytes]) -> None:
    """Kill the harness and anything user code started from it."""
    if os.name == "posix":
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            pass
        return
    if proc.poll() is None:
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(proc.pid)], capture_output=True,
                       timeout=DOCKER_COMMAND_TIMEOUT_S, check=False)
        if proc.poll() is None:
            proc.kill()


def _collect(proc: subprocess.Popen[bytes], payload: bytes, deadline_s: float,
             kill: Callable[[], object]) -> tuple[_Drain, _Drain, bool]:
    """Feed the payload, drain both pipes with caps, and enforce the deadline."""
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
    out.join(DOCKER_COMMAND_TIMEOUT_S)
    err.join(DOCKER_COMMAND_TIMEOUT_S)
    return out, err, timed_out


def make_sandbox(settings: Settings) -> Sandbox:
    if settings.sandbox == "local-unsafe":
        return LocalUnsafeSandbox(settings)
    return DockerSandbox(settings)


def _docker(*args: str, timeout: float = DOCKER_COMMAND_TIMEOUT_S) -> str | None:
    """Run a docker CLI command; return stdout, or None if it failed."""
    try:
        done = subprocess.run(["docker", *args], capture_output=True, timeout=timeout, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        log.warning("docker %s failed: %s", args[0], exc)
        return None
    return done.stdout.decode("utf-8", "replace") if done.returncode == 0 else None


def _inspect_state(name: str) -> dict | None:
    raw = _docker("inspect", "--type", "container", "--format", "{{json .State}}", name)
    if raw is None:
        return None
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return None


def _remove(name: str) -> None:
    for _ in range(3):
        try:
            done = subprocess.run(["docker", "rm", "-f", name], capture_output=True,
                                  timeout=DOCKER_COMMAND_TIMEOUT_S, check=False)
        except (OSError, subprocess.TimeoutExpired) as exc:
            log.error("removing container %s failed: %s", name, exc)
            continue
        stderr = done.stderr.decode("utf-8", "replace")
        if done.returncode == 0 or "No such container" in stderr:
            return
        log.error("removing container %s failed: %s", name, stderr.strip())
    log.error("container %s was not removed; remove it with `docker rm -f %s`", name, name)
