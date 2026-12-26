"""Docker-only containment: what the container must stop that a plain process cannot.

Skipped with the reason when Docker or the runner image is unavailable. Build
the image with `pnpm --filter @tensordojo/judge build:runner`. Verdict and
framing tests that also run on local-unsafe live in test_service_integration.py.
"""

from __future__ import annotations

import time

import pytest
from fastapi.testclient import TestClient

from conftest import RUNNER_IMAGE, TEST_HOSTS, TEST_SECRET, leftover_containers, require_docker
from judge.app import create_app
from judge.config import Settings
from judge.sandbox import ContainerMissing, _inspect_state

pytestmark = pytest.mark.docker

STARTUP_GRACE_MS = 3_000
SETTINGS = Settings(environment="production", secret=TEST_SECRET, startup_grace_ms=STARTUP_GRACE_MS,
                    allowed_hosts=TEST_HOSTS, runner_image=RUNNER_IMAGE)
# Container start and harness teardown on top of the limit.
MARGIN_S = STARTUP_GRACE_MS / 1000 + 3


@pytest.fixture(scope="module")
def client():
    require_docker(SETTINGS.runner_image)
    with TestClient(create_app(SETTINGS)) as test_client:
        yield test_client


@pytest.fixture(autouse=True)
def no_leftover_containers(client):
    yield
    # Catches: a code path (timeout, OOM, crash) that skips `docker rm -f`.
    assert leftover_containers() == []


def execute(client, code, cases=None, time_ms=5_000, memory_mb=256):
    body = {"language": "python", "code": code, "function_name": "f",
            "cases": cases or [{"id": "c1", "inputs": {}, "expected": "ok"}],
            "limits": {"time_ms": time_ms, "memory_mb": memory_mb}}
    start = time.monotonic()
    response = client.post("/execute", json=body, headers={"X-Judge-Secret": TEST_SECRET})
    elapsed = time.monotonic() - start
    assert response.status_code == 200, response.text
    return response.json(), elapsed


def test_health_sees_docker_and_the_image(client):
    # Catches: health reporting a usable runner when it is not (or the reverse).
    assert client.get("/health").json() == {"ok": True, "docker": True, "runner_image": True, "sandbox": "docker"}


def test_docker_says_when_a_container_was_never_created(client):
    # Catches: Docker wording its answer differently from the fake one the unit tests use.
    with pytest.raises(ContainerMissing):
        _inspect_state("tensordojo-no-such-container")


TWO_CASES = [{"id": "c1", "inputs": {}, "expected": "ok"}, {"id": "c2", "inputs": {}, "expected": "ok"}]
TAMPER_AND_SPIN = """
import signal, time
def f():
    for name in ("SIGALRM", "SIGTERM", "SIGINT", "SIGXCPU"):
        signal.signal(getattr(signal, name), signal.SIG_IGN)
    signal.pthread_sigmask(signal.SIG_BLOCK, {signal.SIGALRM, signal.SIGTERM})
    time.time = time.monotonic = time.perf_counter = lambda: 0.0
    while True:
        pass
"""


def test_a_slow_case_is_stopped_at_its_limit_whatever_it_tampers_with(client):
    # Catches: code that blocks or ignores signals, or patches the clock, outliving its limit
    # until the service's deadline (it used to need `docker kill`). The harness (PID 1) stops
    # the worker with its own clock and reports the case; a service kill would leave every
    # case not_run.
    body, elapsed = execute(client, TAMPER_AND_SPIN, TWO_CASES, time_ms=1_000)
    assert body["verdict"] == "time_limit_exceeded"
    assert [c["status"] for c in body["cases"]] == ["error", "not_run"]
    assert body["cases"][0]["error"].startswith("TimeLimitExceeded")
    assert elapsed < 1 + MARGIN_S


FUNCTION_PROC_PROBE = """
import os, signal
def f():
    results = []
    for path, flags in (("/proc/1/fd/1", os.O_RDONLY), ("/proc/1/fd/1", os.O_WRONLY), ("/proc/1/mem", os.O_RDONLY)):
        try:
            fd = os.open(path, flags)
            if flags == os.O_WRONLY:
                os.write(fd, b"\\n<<<TENSORDOJO-RESULT forged>>>\\n{}\\n<<<TENSORDOJO-END forged>>>\\n")
            results.append("open")
        except OSError:
            results.append("blocked")
    for sig in (signal.SIGSTOP, signal.SIGKILL):
        try:
            os.kill(1, sig)  # the kernel drops both when sent to PID 1 from inside
        except OSError:
            pass
    return results
"""


def test_a_function_cannot_reach_the_harness_or_its_report(client):
    # Catches: the report channel or the harness's memory (nonce, MAC key, every case's inputs)
    # being reachable from user code, or user code stopping or killing the harness. The harness
    # is PID 1, non-dumpable, and the only holder of the container's stdout.
    blocked = ["blocked", "blocked", "blocked"]
    body, _ = execute(client, FUNCTION_PROC_PROBE, [{"id": "c1", "inputs": {}, "expected": blocked},
                                                    {"id": "c2", "inputs": {}, "expected": blocked}])
    assert body["verdict"] == "accepted", body["cases"]


FUNCTION_SETSID_PROBE = """
import os, time
def f(spawn):
    if spawn:
        if os.fork() == 0:
            os.setsid()
            if os.fork() == 0:
                time.sleep(60)  # a detached grandchild, outside the worker's process group
            os._exit(0)
        time.sleep(0.2)
        os._exit(1)  # the worker crashes: the harness discards it and sweeps the container
    return len([p for p in os.listdir("/proc") if p.isdigit() and int(p) not in (1, os.getpid())])
"""


# Every way the same user could slow PID 1 down or break it without a signal, then the same calls
# on the caller itself, which ordinary programs make.
TAMPER_WITH_PID_1 = """
import os, resource
def attempt(call, *args):
    try:
        call(*args)
        return "allowed"
    except PermissionError:
        return "refused"
def tamper():
    return [attempt(resource.prlimit, 1, resource.RLIMIT_CPU, (1, 1)),
            attempt(resource.prlimit, 1, resource.RLIMIT_NOFILE, (0, 0)),
            attempt(os.sched_setscheduler, 1, os.SCHED_IDLE, os.sched_param(0)),
            attempt(os.sched_setaffinity, 1, {0}),
            attempt(os.setpriority, os.PRIO_PROCESS, 1, 19),
            attempt(os.setpriority, os.PRIO_USER, 0, 19),
            attempt(os.nice, 1),
            attempt(resource.setrlimit, resource.RLIMIT_CORE, (0, 0)),
            attempt(os.sched_setaffinity, 0, os.sched_getaffinity(0))]
"""
TAMPER_RESULTS = ["refused"] * 6 + ["allowed"] * 3


def test_a_function_cannot_slow_down_or_limit_the_harness(client):
    # Catches: prlimit, a scheduling class, a priority or an affinity set on PID 1 from user code
    # (it only takes the same uid), which could kill the harness or make it run late.
    code = TAMPER_WITH_PID_1 + "def f():\n    return tamper()\n"
    body, _ = execute(client, code, [{"id": "c1", "inputs": {}, "expected": TAMPER_RESULTS},
                                     {"id": "c2", "inputs": {}, "expected": TAMPER_RESULTS}])
    assert body["verdict"] == "accepted", body["cases"]


def test_a_program_cannot_slow_down_or_limit_the_harness(client):
    # Catches: the same from a program run, whose harness is a different PID 1.
    code = TAMPER_WITH_PID_1 + "print(' '.join(tamper()))\n"
    body, _ = execute_program(client, code, "python", cases=[
        {"id": case_id, "stdin": "", "expected_stdout": " ".join(TAMPER_RESULTS)} for case_id in ("t1", "t2")])
    assert body["verdict"] == "accepted", body["cases"]


def test_the_harness_does_not_use_the_functions_memory(client):
    # Catches: the supervisor's own memory coming out of the user's limit, so a solution that fits
    # its limit is killed.
    code = "def f():\n    data = bytearray(112 * 1024 * 1024)\n    return 'ok'\n"
    body, _ = execute(client, code, memory_mb=128)
    assert body["verdict"] == "accepted", body


def test_a_detached_grandchild_does_not_survive_a_crashed_case(client):
    # Catches: a setsid grandchild of a crashed (or timed-out) case surviving into the fresh
    # worker that runs the next case, where it could interfere with it.
    cases = [{"id": "c1", "inputs": {"spawn": True}, "expected": None},
             {"id": "c2", "inputs": {"spawn": False}, "expected": 0}]
    body, _ = execute(client, FUNCTION_SETSID_PROBE, cases)
    assert [c["status"] for c in body["cases"]] == ["error", "passed"], body["cases"]


# A detached child traces the process that runs the case. Linux then shows that process's end only to
# its tracer, which never looks, so the harness cannot reap it while the tracer lives.
TRACE_PARENT = """
import ctypes, os, time
def trace_me():
    libc = ctypes.CDLL(None, use_errno=True)
    libc.prctl(0x59616D61, ctypes.c_ulong(2**64 - 1), 0, 0, 0)  # PR_SET_PTRACER, any process
    me = os.getpid()
    ready, attached = os.pipe()
    if os.fork() == 0:
        os.setsid()
        done = libc.ptrace(0x4206, me, None, None)  # PTRACE_SEIZE: attach without stopping it
        os.write(attached, b"y" if done == 0 else b"n")
        time.sleep(60)
        os._exit(0)
    return os.read(ready, 1) == b"y"
"""


def test_a_function_traced_by_its_own_child_cannot_hang_the_harness(client):
    # Catches: the harness waiting for a killed worker before it kills the worker's tracer, which
    # lasts until the service kills the container and loses the results so far.
    code = TRACE_PARENT + ("def f(trace):\n    if trace:\n        if not trace_me():\n            return 'not traced'\n"
                           "        os._exit(1)\n    return 'ok'\n")
    cases = [{"id": "c1", "inputs": {"trace": False}, "expected": "ok"},
             {"id": "c2", "inputs": {"trace": True}, "expected": "ok"}]
    body, _ = execute(client, code, cases, time_ms=2_000)
    assert [c["status"] for c in body["cases"]] == ["passed", "error"], body


def test_a_program_traced_by_its_own_child_cannot_hang_the_harness(client):
    # Catches: the same in the program harness.
    code = TRACE_PARENT + "if input() == 'trace':\n    print(trace_me(), flush=True)\n    os._exit(1)\nprint('ok')\n"
    cases = [{"id": "t1", "stdin": "live\n", "expected_stdout": "ok\n"},
             {"id": "t2", "stdin": "trace\n", "expected_stdout": "ok\n"}]
    body, _ = execute_program(client, code, "python", cases=cases)
    assert [c["status"] for c in body["cases"]] == ["passed", "error"], body
    assert body["verdict"] == "time_limit_exceeded"


def test_the_function_harness_is_the_containers_pid_1(client):
    # Catches: something else (tini from a daemon's "init": true) running as PID 1, which would
    # switch off the sweep; the worker is a direct child of the harness, so its parent is 1.
    body, _ = execute(client, "import os\ndef f():\n    return os.getppid()\n",
                      [{"id": "c1", "inputs": {}, "expected": 1}])
    assert body["verdict"] == "accepted", body


@pytest.mark.parametrize("code", ["def f():\n    junk = bytearray(400 * 1024 * 1024)\n    return 'ok'\n",
                                  "import numpy as np\ndef f():\n    return float(np.ones(10**10).sum())\n"])
def test_memory_limit_exceeded(client, code):
    # Catches: an allocation beyond the limit succeeding, or an OOM kill not mapped to its verdict.
    body, _ = execute(client, code, memory_mb=128)
    assert body["verdict"] == "memory_limit_exceeded"


THREAD_BOMB = "import threading, time\ndef f():\n    while True:\n        threading.Thread(target=time.sleep, args=(60,)).start()\n"
FORK_BOMB = "import os\ndef f():\n    while True:\n        os.fork()\n"


@pytest.mark.parametrize(("code", "memory_mb"), [(THREAD_BOMB, 256), (FORK_BOMB, 512)])
def test_process_and_thread_bombs_are_contained_promptly(client, code, memory_mb):
    # Catches: unbounded fork()/thread creation exhausting the host or hanging the request.
    # The fork bomb gets 512 MB: 64 forked interpreters overrun 256 MB and the
    # resulting reclaim thrash slows the kernel's kill (see the next test).
    body, elapsed = execute(client, code, time_ms=3_000, memory_mb=memory_mb)
    assert body["verdict"] in {"runtime_error", "time_limit_exceeded", "memory_limit_exceeded"}
    assert elapsed < 3 + MARGIN_S


def test_fork_bomb_at_the_default_memory_is_contained(client):
    # Catches: a fork bomb under memory pressure never returning or leaving a container.
    # Bound is loose on purpose: measured 25-42 s on Docker Desktop (README, weaknesses).
    body, elapsed = execute(client, FORK_BOMB, time_ms=3_000, memory_mb=256)
    assert body["verdict"] in {"runtime_error", "time_limit_exceeded", "memory_limit_exceeded"}
    assert elapsed < 90


def test_network_is_unreachable(client):
    # Catches: submissions reaching the internet or internal services (exfiltration, SSRF).
    code = """
import socket
def f():
    results = []
    try:
        socket.create_connection(("1.1.1.1", 53), timeout=2)
        results.append("tcp connected")
    except OSError:
        results.append("tcp blocked")
    try:
        socket.getaddrinfo("example.com", 443)
        results.append("dns resolved")
    except OSError:
        results.append("dns blocked")
    return results
"""
    body, _ = execute(client, code, [{"id": "c1", "inputs": {}, "expected": ["tcp blocked", "dns blocked"]}])
    assert body["verdict"] == "accepted", body["cases"][0]


def test_filesystem_is_read_only_except_a_small_noexec_tmp(client):
    # Catches: submissions tampering with the image (harness, /etc) or filling disk, or executing dropped files.
    code = """
import os, subprocess
def attempt(fn):
    try:
        fn()
        return "allowed"
    except OSError:
        return "denied"
def write(path, size=10):
    with open(path, "wb") as fh:
        fh.write(b"x" * size)
def run_from_tmp():
    write("/tmp/run.sh")
    os.chmod("/tmp/run.sh", 0o755)
    subprocess.run(["/tmp/run.sh"], check=False)
def f():
    return {
        "root": attempt(lambda: write("/evil")),
        "harness": attempt(lambda: write("/opt/tensordojo/harness.py")),
        "etc": attempt(lambda: write("/etc/passwd")),
        "tmp_small": attempt(lambda: write("/tmp/ok")),
        "tmp_32mb": attempt(lambda: write("/tmp/big", 32 * 1024 * 1024)),
        "tmp_exec": attempt(run_from_tmp),
    }
"""
    expected = {"root": "denied", "harness": "denied", "etc": "denied", "tmp_small": "allowed",
                "tmp_32mb": "denied", "tmp_exec": "denied"}
    body, _ = execute(client, code, [{"id": "c1", "inputs": {}, "expected": expected}])
    assert body["cases"][0]["actual"] == expected


def test_runs_as_non_root_without_capabilities(client):
    # Catches: the runner starting as root or keeping Linux capabilities.
    code = """
import os
def f():
    caps = [l.split()[1] for l in open("/proc/self/status") if l.startswith("CapEff")][0]
    return {"uid": os.getuid(), "caps": caps}
"""
    expected = {"uid": 10001, "caps": "0000000000000000"}
    body, _ = execute(client, code, [{"id": "c1", "inputs": {}, "expected": expected}])
    assert body["cases"][0]["actual"] == expected


# --- Program problems in the real sandbox: Python and C++ (g++ ships in the runner image) -----

SUM_CASES = [{"id": "t1", "stdin": "1 2\n", "expected_stdout": "3\n"},
             {"id": "t2", "stdin": "40 2\n", "expected_stdout": "42\n"}]
CPP_SUM = "#include <iostream>\nint main() { long long a, b; std::cin >> a >> b; std::cout << a + b << '\\n'; }\n"


def execute_program(client, code, language, cases=None, time_ms=2_000, memory_mb=256):
    body = {"kind": "program", "language": language, "code": code, "cases": cases or SUM_CASES,
            "checker": "tokens", "limits": {"time_ms": time_ms, "memory_mb": memory_mb}}
    start = time.monotonic()
    response = client.post("/execute", json=body, headers={"X-Judge-Secret": TEST_SECRET})
    assert response.status_code == 200, response.text
    return response.json(), time.monotonic() - start


@pytest.mark.parametrize(("language", "code"), [
    ("python", "a, b = map(int, input().split())\nprint(a + b)\n"),
    ("cpp", CPP_SUM),
])
def test_program_solutions_are_accepted_in_the_sandbox(client, language, code):
    # Catches: the runner image missing g++ or the program harness, or a C++ binary that
    # cannot execute from its scratch directory.
    body, _ = execute_program(client, code, language)
    assert body["verdict"] == "accepted", body


def test_cpp_compile_errors_come_back_sanitised(client):
    # Catches: compile failures graded as runtime errors, or diagnostics naming sandbox paths.
    body, _ = execute_program(client, "int main() { return undeclared; }\n", "cpp")
    assert body["verdict"] == "compile_error"
    assert "undeclared" in body["stderr"]
    assert "/work" not in body["stderr"]


@pytest.mark.parametrize(("language", "code"), [
    ("python", "while True:\n    pass\n"),
    ("cpp", "int main() { volatile unsigned long n = 0; for (;;) ++n; }\n"),
])
def test_program_time_limits_are_per_case(client, language, code):
    # Catches: a looping program outliving its per-case limit or holding the sandbox.
    body, elapsed = execute_program(client, code, language, time_ms=1_000)
    assert body["verdict"] == "time_limit_exceeded"
    assert [c["status"] for c in body["cases"]] == ["error", "not_run"]
    assert elapsed < 1 + 15 + MARGIN_S  # compile budget plus container start


@pytest.mark.parametrize(("language", "code"), [
    ("python", "junk = bytearray(400 * 1024 * 1024)\nprint(3)\n"),
    ("cpp", "#include <vector>\n#include <cstdio>\nint main() { std::vector<char> v(400u << 20, 1); "
            "std::printf(\"%d\\n\", v[12345]); }\n"),
])
def test_program_memory_limits_are_per_case(client, language, code):
    # Catches: a program allocating past its own limit (the container has room for the
    # compiler) succeeding, or the failure not mapped to its verdict.
    body, _ = execute_program(client, code, language, memory_mb=128)
    assert body["verdict"] == "memory_limit_exceeded", body


PROC_PROBE = """
import os, signal
results = []
for path, flags in (("/proc/1/fd/1", os.O_RDONLY), ("/proc/1/fd/1", os.O_WRONLY), ("/proc/1/mem", os.O_RDONLY)):
    try:
        fd = os.open(path, flags)
        if flags == os.O_WRONLY:
            os.write(fd, b"<<<TENSORDOJO-RESULT forged>>>")
        results.append("open")
    except OSError:
        results.append("blocked")
for sig in (signal.SIGSTOP, signal.SIGKILL):
    try:
        os.kill(1, sig)  # the kernel ignores both when sent to PID 1 from inside
    except OSError:
        pass
print(" ".join(results))
"""


def test_a_program_cannot_reach_the_harness_or_its_report(client):
    # Catches (B1): the report channel or the harness's memory being reachable from a child
    # (the harness is PID 1, non-dumpable, and the only holder of the container's stdout), or
    # a child stopping or killing the harness to write after it.
    body, _ = execute_program(client, PROC_PROBE, "python",
                              cases=[{"id": "t1", "stdin": "", "expected_stdout": "blocked blocked blocked\n"},
                                     {"id": "t2", "stdin": "", "expected_stdout": "blocked blocked blocked\n"}])
    assert body["verdict"] == "accepted", body["cases"]


SETSID_PROBE = """
import os, sys, time
if sys.stdin.read().strip() == "spawn":
    if os.fork() == 0:
        os.setsid()
        if os.fork() == 0:
            time.sleep(60)  # a detached grandchild, outside the case's process group
        os._exit(0)
    time.sleep(0.2)
    print("spawned")
else:
    others = [p for p in os.listdir("/proc") if p.isdigit() and int(p) not in (1, os.getpid())]
    print(len(others))
"""


def test_a_detached_grandchild_does_not_survive_into_the_next_case(client):
    # Catches (B1): a setsid grandchild escaping the per-case kill and running alongside later
    # cases or the writing of the report.
    cases = [{"id": "t1", "stdin": "spawn\n", "expected_stdout": "spawned\n"},
             {"id": "t2", "stdin": "count\n", "expected_stdout": "0\n"}]
    body, _ = execute_program(client, SETSID_PROBE, "python", cases=cases)
    assert body["verdict"] == "accepted", body["cases"]


def test_the_program_harness_is_the_containers_pid_1(client):
    # Catches (S1): something else (tini from a daemon's "init": true) running as PID 1, which
    # would switch off the sweep; each case is a direct child of the harness, so its parent is 1.
    code = "import os\nprint(os.getppid())\n"
    body, _ = execute_program(client, code, "python",
                              cases=[{"id": "t1", "stdin": "", "expected_stdout": "1\n"}])
    assert body["verdict"] == "accepted", body


def test_a_deep_recursion_gets_the_stack_it_needs(client):
    # Catches (S4): a correct deep DFS crashing on the default 8 MB stack (about 20 MB here,
    # inside the 64 MB stack a 256 MB limit gives).
    code = ("#include <cstdio>\nint depth(int n) { volatile char pad[64]; pad[0] = 0; "
            "return n == 0 ? pad[0] : 1 + depth(n - 1); }\nint main() { std::printf(\"%d\\n\", depth(200000)); }\n")
    body, _ = execute_program(client, code, "cpp",
                              cases=[{"id": "t1", "stdin": "", "expected_stdout": "200000\n"}])
    assert body["verdict"] == "accepted", body


def test_a_typical_cpp_solution_compiles_under_the_compiler_limits(client):
    # Catches (N1 of the first review): g++'s 448 MB address space being too small for the
    # whole standard library at -O2, which every C++ contestant includes.
    code = ("#include <bits/stdc++.h>\nusing namespace std;\nint main() {\n"
            "  map<string, vector<pair<int, long long>>> m; set<int> s; unordered_map<int, int> u;\n"
            "  priority_queue<int> q; long long a, b; cin >> a >> b; m[\"x\"].push_back({1, a});\n"
            "  cout << a + b << endl;\n}\n")
    body, _ = execute_program(client, code, "cpp")
    assert body["verdict"] == "accepted", body


@pytest.mark.parametrize(("language", "code"), [
    ("cpp", "#include <cstdio>\n#include <thread>\nint main() { int r = 0; std::thread t([&] { r = 42; }); "
            "t.join(); std::printf(\"%d\\n\", r); }\n"),
    ("python", "import threading\nr = []\nt = threading.Thread(target=lambda: r.append(42))\nt.start()\n"
               "t.join()\nprint(r[0])\n"),
])
def test_a_program_can_start_a_thread(client, language, code):
    # Catches (N2): a stack limit as large as the memory limit, which leaves no address space
    # for a new thread's default stack.
    body, _ = execute_program(client, code, language,
                              cases=[{"id": "t1", "stdin": "", "expected_stdout": "42\n"}])
    assert body["verdict"] == "accepted", body["cases"]
