"""DockerSandbox without a daemon: the argv it builds and how it drives the CLI.

A fake `docker` (tests/fake_docker.py) is put first on PATH, so the real
control flow (deadline, kill, inspect, always remove) runs everywhere,
including CI machines without Docker.
"""

from __future__ import annotations

import json
import logging
import os
import sys
import time
from pathlib import Path

import pytest

from conftest import TEST_SECRET
from judge.config import Settings
from judge.executor import execute
from judge.models import FunctionExecuteRequest
from judge.sandbox import (CONTAINER_PREFIX, HARNESS_COMMAND, NATIVE_WORKDIR_TMPFS, PROGRAM_HARNESS_COMMAND,
                           RUNNER_USER, DockerSandbox, RunLimits)

FAKE = Path(__file__).with_name("fake_docker.py")
SETTINGS = Settings(environment="production", secret=TEST_SECRET, startup_grace_ms=0)


@pytest.fixture
def fake_docker(tmp_path, monkeypatch):
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    if os.name == "nt":
        (bin_dir / "docker.cmd").write_text(f'@"{sys.executable}" "{FAKE}" %*\n')
    else:
        script = bin_dir / "docker"
        script.write_text(f'#!/bin/sh\nexec "{sys.executable}" "{FAKE}" "$@"\n')
        script.chmod(0o755)
    monkeypatch.setenv("PATH", f"{bin_dir}{os.pathsep}{os.environ['PATH']}")
    monkeypatch.setenv("FAKE_DOCKER_DIR", str(tmp_path))

    class Fake:
        dir = tmp_path

        def mode(self, mode):
            monkeypatch.setenv("FAKE_DOCKER_MODE", mode)

        def calls(self):
            path = tmp_path / "calls.jsonl"
            lines = path.read_text(encoding="utf-8").splitlines() if path.exists() else []
            return [json.loads(line) for line in lines]

        def commands(self, name):
            return [c["argv"] for c in self.calls() if c["argv"][0] == name]

    return Fake()


def request(time_ms=5_000, **overrides):
    body = {"language": "python", "code": "def fn_marker():\n    return 'USER_CODE_MARKER'\n",
            "function_name": "fn_marker", "cases": [{"id": "CASE_ID_MARKER", "inputs": {}, "expected": 1}],
            "limits": {"time_ms": time_ms, "memory_mb": 256}, **overrides}
    return FunctionExecuteRequest.model_validate(body)


def _pairs(argv):
    return set(zip(argv, argv[1:]))


def test_argv_carries_every_isolation_flag():
    # Catches: a refactor silently dropping an isolation flag from `docker run`.
    argv = DockerSandbox(SETTINGS).build_argv("tensordojo-run-x", RunLimits(time_ms=1000, memory_mb=256))
    for pair in [("--network", "none"), ("--tmpfs", "/tmp:rw,noexec,nosuid,size=16m"), ("--memory", "256m"),
                 ("--memory-swap", "256m"), ("--pids-limit", "64"), ("--cpus", "1"), ("--cap-drop", "ALL"),
                 ("--security-opt", "no-new-privileges"), ("--user", "10001:10001"), ("--ipc", "none"),
                 ("--pull", "never"), ("--log-driver", "none"), ("--name", "tensordojo-run-x")]:
        assert pair in _pairs(argv), pair
    assert {"-i", "--read-only"} <= set(argv)
    for forbidden in ("-v", "--volume", "--mount", "-e", "--env-file", "--privileged", "--rm",
                      "-p", "--publish", "--network=host", "--pid", "--userns"):
        assert forbidden not in argv
    # After the image comes only the fixed command: the function harness itself, as the container's
    # PID 1 (no `timeout` wrapper), told so by the one environment variable it gets.
    assert argv[argv.index(SETTINGS.runner_image) + 1:] == HARNESS_COMMAND
    assert [argv[i + 1] for i, arg in enumerate(argv) if arg == "--env"] == ["TENSORDOJO_SANDBOX_INIT=1"]
    assert argv.index("--init=false") < argv.index(SETTINGS.runner_image)
    assert "--runtime" not in argv


@pytest.mark.parametrize("native", [False, True])
def test_program_runs_start_the_program_harness_with_the_same_isolation(native):
    # Catches: a program run losing an isolation flag, Python runs getting an executable scratch
    # directory they do not need, or C++ runs lacking one (their binary could not start).
    limits = RunLimits(time_ms=1000, memory_mb=512, harness="program", native=native)
    argv = DockerSandbox(SETTINGS).build_argv("n", limits)
    for pair in [("--network", "none"), ("--tmpfs", "/tmp:rw,noexec,nosuid,size=16m"), ("--memory", "512m"),
                 ("--pids-limit", "64"), ("--cap-drop", "ALL"), ("--user", "10001:10001")]:
        assert pair in _pairs(argv), pair
    assert "--read-only" in argv
    # The harness itself is the container's PID 1: no `timeout` wrapper holds the container's
    # stdout, and only this flag (never the local backend) lets it sweep other processes.
    assert argv[argv.index(SETTINGS.runner_image) + 1:] == PROGRAM_HARNESS_COMMAND
    assert ("--env", "TENSORDOJO_SANDBOX_INIT=1") in _pairs(argv)
    # A daemon default of "init": true would put tini at PID 1 instead (S1).
    assert "--init=false" in argv
    assert argv.index("--init=false") < argv.index(SETTINGS.runner_image)
    # Literal on purpose: a root-owned or noexec /work fails every C++ run (CI found one).
    assert NATIVE_WORKDIR_TMPFS == "/work:rw,exec,nosuid,size=64m,uid=10001,gid=10001,mode=0700"
    assert RUNNER_USER == "10001:10001"
    exec_dir = [("--tmpfs", NATIVE_WORKDIR_TMPFS), ("--env", "TMPDIR=/work")]
    assert all((pair in _pairs(argv)) == native for pair in exec_dir)
    envs = [argv[i + 1] for i, arg in enumerate(argv) if arg == "--env"]
    assert envs == ["TMPDIR=/work", "TENSORDOJO_SANDBOX_INIT=1"] if native else envs == ["TENSORDOJO_SANDBOX_INIT=1"]


def test_argv_adds_the_configured_runtime():
    # Catches: JUDGE_DOCKER_RUNTIME=runsc (gVisor) being ignored.
    settings = Settings(environment="production", secret=TEST_SECRET, docker_runtime="runsc")
    argv = DockerSandbox(settings).build_argv("n", RunLimits(time_ms=1000, memory_mb=256))
    assert ("--runtime", "runsc") in _pairs(argv)
    assert argv.index("--runtime") < argv.index(settings.runner_image)


def test_user_strings_go_only_to_stdin_never_argv(fake_docker):
    # Catches: user-controlled text reaching the docker command line (flag injection).
    fake_docker.mode("ok")
    response = execute(request(), DockerSandbox(SETTINGS), SETTINGS)
    assert response.verdict == "accepted"
    runs = [c for c in fake_docker.calls() if c["argv"][0] == "run"]
    assert len(runs) == 1
    for marker in ("USER_CODE_MARKER", "fn_marker", "CASE_ID_MARKER"):
        assert all(marker not in arg for c in fake_docker.calls() for arg in c["argv"])
        assert marker in runs[0]["stdin"]


def test_container_is_removed_after_a_normal_run(fake_docker):
    # Catches: successful runs leaking stopped containers.
    fake_docker.mode("ok")
    execute(request(), DockerSandbox(SETTINGS), SETTINGS)
    name = fake_docker.commands("run")[0][fake_docker.commands("run")[0].index("--name") + 1]
    assert name.startswith(CONTAINER_PREFIX)
    assert ["rm", "-f", name] in fake_docker.commands("rm")


def test_deadline_kills_and_removes_the_container(fake_docker):
    # Catches: a hung container holding the request, or being left behind after the kill.
    fake_docker.mode("hang")
    start = time.monotonic()
    response = execute(request(time_ms=300), DockerSandbox(SETTINGS), SETTINGS)
    assert response.verdict == "time_limit_exceeded"
    assert time.monotonic() - start < 10
    run_argv = fake_docker.commands("run")[0]
    name = run_argv[run_argv.index("--name") + 1]
    assert ["kill", name] in fake_docker.commands("kill")
    assert ["rm", "-f", name] in fake_docker.commands("rm")


def test_oom_killed_container_is_memory_limit_exceeded(fake_docker):
    # Catches: the OOMKilled flag from `docker inspect` not reaching the verdict.
    fake_docker.mode("oom")
    assert execute(request(), DockerSandbox(SETTINGS), SETTINGS).verdict == "memory_limit_exceeded"


def test_inspect_failure_is_reported_as_such_and_still_removes(fake_docker, caplog):
    # Catches: an inspect failure misreported as "did not start" (sending operators
    # the wrong way), its error text reaching the caller, or the container leaking.
    fake_docker.mode("inspect_fail")
    with caplog.at_level(logging.ERROR):
        response = execute(request(), DockerSandbox(SETTINGS), SETTINGS)
    assert response.verdict == "internal_error"
    assert "inspect" in caplog.text and "did not start" not in caplog.text
    assert "Error response from daemon" not in response.stderr
    assert len(fake_docker.commands("rm")) == 1


def test_an_inspect_failure_after_a_timeout_is_still_a_timeout(fake_docker):
    # Catches: a run that passed its deadline and then slowed Docker until the inspect failed being
    # an infrastructure error, which is not stored and carries no contest penalty.
    fake_docker.mode("hang_inspect_fail")
    response = execute(request(time_ms=300), DockerSandbox(SETTINGS), SETTINGS)
    assert response.verdict == "time_limit_exceeded"
    assert len(fake_docker.commands("rm")) == 1


def test_a_container_that_was_never_created_is_not_the_users_timeout(fake_docker, caplog):
    # Catches: an overloaded daemon that blocks `docker run` past the deadline being charged to the
    # user as a time limit (a contest penalty) for code that never ran.
    fake_docker.mode("hang_uncreated")
    with caplog.at_level(logging.ERROR):
        response = execute(request(time_ms=300), DockerSandbox(SETTINGS), SETTINGS)
    assert response.verdict == "internal_error"
    assert "never created" in caplog.text


def test_health_probes_are_cached(fake_docker):
    # Catches: every /health call (load balancers poll often) spawning docker processes.
    sandbox = DockerSandbox(SETTINGS)
    assert sandbox.health() == (True, True)
    assert sandbox.health() == (True, True)
    assert len(fake_docker.commands("version")) == 1


def test_sweep_removes_only_this_instances_stopped_containers(fake_docker):
    # Catches: a restart sweep deleting containers that belong to another judge instance.
    settings = Settings(environment="production", secret=TEST_SECRET, instance_id="abcd")
    (fake_docker.dir / "ps.txt").write_text(
        "tensordojo-run-abcd-1\ntensordojo-run-other-2\ntensordojo-run-abcdef-3\nunrelated\n")
    DockerSandbox(settings).sweep()
    assert fake_docker.commands("rm") == [["rm", "-f", "tensordojo-run-abcd-1"]]


def test_container_names_carry_the_instance_id(fake_docker):
    # Catches: names the sweep cannot attribute to this instance.
    fake_docker.mode("ok")
    settings = Settings(environment="production", secret=TEST_SECRET, instance_id="abcd")
    execute(request(), DockerSandbox(settings), settings)
    run_argv = fake_docker.commands("run")[0]
    assert run_argv[run_argv.index("--name") + 1].startswith("tensordojo-run-abcd-")
