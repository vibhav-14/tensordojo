"""The function harness runs user code only in a worker process, never in its own.

The supervising harness keeps the payload, the nonce, the MAC key and the time budget; the
worker gets the code and one case's inputs at a time. These tests run the real harness (in
process for the supervisor, a real child process for the worker) or the real service on
local-unsafe. The Docker-only properties (PID 1, the sweep, /proc/1) are in
test_docker_integration.py.
"""

from __future__ import annotations

import json
import sys
import time

import pytest

from judge import program_harness
from judge.executor import execute
from judge.harness import MEMORY_ERROR, RUNTIME_ERROR, TIME_LIMIT_ERROR, run_payload
from judge.models import FunctionExecuteRequest
from judge.sandbox import LocalUnsafeSandbox


def payload(code, cases, time_limit_ms=5_000, deadline_ms=30_000):
    return {"code": code, "function_name": "f", "cases": cases, "time_limit_ms": time_limit_ms,
            "deadline_ms": deadline_ms}


def request(code, cases, time_ms=5_000):
    return FunctionExecuteRequest.model_validate({"language": "python", "code": code, "function_name": "f",
                                                  "cases": cases, "limits": {"time_ms": time_ms, "memory_mb": 256}})


SEARCH_MEMORY = """
import gc
def f(tag):
    if tag != "first":
        return []
    found_payload = found_other_case = False
    for obj in gc.get_objects():
        if isinstance(obj, dict):
            found_payload |= "nonce" in obj or "backstop_s" in obj
            values = obj.values()
        elif isinstance(obj, (list, tuple)):
            values = obj
        else:
            continue
        # Built from two halves so this source's own constants never match.
        found_other_case |= any(isinstance(v, str) and v.startswith("SENTINEL-OTHER") and v.endswith("-77")
                                for v in values)
    return [found_payload, found_other_case]
"""


def test_a_case_cannot_reach_the_nonce_the_key_or_later_cases_inputs(local_sandbox, settings):
    # Catches: the worker holding the payload (nonce, MAC key, every case's inputs), which lets
    # user code forge a report or read hidden inputs of cases it has not been given.
    cases = [{"id": "t1", "inputs": {"tag": "first"}, "expected": [False, False]},
             {"id": "t2", "inputs": {"tag": "SENTINEL-OTHER-CASE-77"}, "expected": []}]
    response = execute(request(SEARCH_MEMORY, cases), local_sandbox, settings)
    assert response.verdict == "accepted", response.cases


TAMPER_AND_SPIN = """
import signal, time
def f():
    for name in ("SIGALRM", "SIGTERM", "SIGINT", "SIGXCPU"):
        if hasattr(signal, name):
            signal.signal(getattr(signal, name), signal.SIG_IGN)
    if hasattr(signal, "pthread_sigmask"):
        signal.pthread_sigmask(signal.SIG_BLOCK, {signal.SIGALRM})
    time.time = time.monotonic = time.perf_counter = lambda: 0.0
    while True:
        pass
"""


def test_a_slow_case_is_stopped_at_the_budget_whatever_it_tampers_with():
    # Catches: a case that ignores or blocks signals, or patches the clock, outliving the time
    # budget (it used to be enforced by a SIGALRM timer inside the process user code controls).
    cases = [{"id": "a", "inputs": {}}, {"id": "b", "inputs": {}}]
    start = time.monotonic()
    doc = run_payload(payload(TAMPER_AND_SPIN, cases, time_limit_ms=500))
    elapsed = time.monotonic() - start
    assert [c["status"] for c in doc["cases"]] == ["error", "not_run"]
    assert doc["cases"][0]["error_type"] == TIME_LIMIT_ERROR
    assert doc["cases"][0]["runtime_ms"] >= 490  # the supervisor's clock, not the patched one
    assert elapsed < 0.5 + 3  # worker start-up and teardown, never the service's deadline


def test_closing_the_reply_pipe_does_not_stop_the_clock():
    # Catches: a case that closes its end of the reply pipe and keeps running being taken for a
    # finished (crashed) case, which would hand it a fresh worker and more time.
    code = "import os\ndef f():\n    for fd in range(3, 64):\n        try:\n            os.close(fd)\n" \
           "        except OSError:\n            pass\n    while True:\n        pass\n"
    doc = run_payload(payload(code, [{"id": "a", "inputs": {}}], time_limit_ms=500))
    assert doc["cases"][0]["error_type"] == TIME_LIMIT_ERROR


def test_a_corrupt_reply_fails_only_its_case():
    # Catches: garbage written to the reply pipe crashing the supervisor (no report at all) or
    # being taken for a result, or the worker that wrote it running the next case.
    code = ("import os\ndef f(bad):\n    if bad:\n        for fd in range(3, 10):\n            try:\n"
            "                os.write(fd, b'not json\\n')\n            except OSError:\n                pass\n"
            "    return os.getpid()\n")
    doc = run_payload(payload(code, [{"id": "a", "inputs": {"bad": True}}, {"id": "b", "inputs": {"bad": False}},
                                     {"id": "c", "inputs": {"bad": False}}]))
    a, b, c = doc["cases"]
    assert (a["status"], a["error_type"]) == ("error", RUNTIME_ERROR)
    assert "corrupt reply" in a["error"]
    assert (b["status"], c["status"]) == ("ok", "ok")
    assert b["actual"] == c["actual"]  # one fresh worker, kept warm for the cases after the failure


@pytest.mark.parametrize(("code", "status", "error"), [
    ("while True:\n    pass\n", "load_error", TIME_LIMIT_ERROR),
    ("import os\nos._exit(4)\n", "load_error", "exited with code 4"),
])
def test_loading_is_charged_to_the_budget_and_a_crash_while_loading_is_reported(code, status, error):
    # Catches: module-level code escaping the time budget, or a worker dying at import leaving
    # the supervisor without a document.
    doc = run_payload(payload(code + "def f():\n    return 1\n", [{"id": "a", "inputs": {}}], time_limit_ms=500))
    assert doc["status"] == status
    assert error in doc["error"]
    assert doc["cases"][0]["status"] == "not_run"


@pytest.mark.skipif(sys.platform == "win32", reason="SIGKILL is POSIX-only")
def test_a_worker_killed_by_sigkill_is_a_memory_error():
    # Catches: the kernel's OOM kill of the worker (the cgroup limit holds the whole container)
    # being reported as a crash, so a solution over its memory limit gets runtime_error.
    code = "import os, signal\ndef f():\n    os.kill(os.getpid(), signal.SIGKILL)\n"
    doc = run_payload(payload(code, [{"id": "a", "inputs": {}}]))
    assert doc["cases"][0]["error_type"] == MEMORY_ERROR


def test_the_function_harness_fails_closed_when_it_is_not_pid_1(settings, monkeypatch):
    # Catches: a daemon default ("init": true) putting tini at PID 1, which would switch off the
    # sweep and leave a dumpable process holding the report; nothing may run, and the service
    # must treat it as an infrastructure failure, not the user's error.
    monkeypatch.setenv(program_harness.SANDBOX_INIT_ENV, "1")
    sandbox = LocalUnsafeSandbox(settings)
    sandbox._passed_env = (*sandbox._passed_env, program_harness.SANDBOX_INIT_ENV)
    response = execute(request("def f():\n    return 1\n", [{"id": "a", "inputs": {}, "expected": 1}]), sandbox, settings)
    assert response.verdict == "internal_error"
    assert response.cases[0].status == "not_run"


def test_the_mac_key_never_reaches_the_response(local_sandbox, settings):
    # Catches: the key printed into the report or anything the user sees.
    response = execute(request("def f():\n    return 1\n", [{"id": "a", "inputs": {}, "expected": 1}]),
                       local_sandbox, settings)
    key = json.loads(local_sandbox.payloads[0])["key"]
    assert len(key) == 64
    assert key not in response.model_dump_json()
