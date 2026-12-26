"""The function harness runs user code only in a worker process, never in its own.

The supervising harness keeps the payload, the nonce, the MAC key and the time budget; the
worker gets the code and one case's inputs at a time. These tests run the real harness (in
process for the supervisor, a real child process for the worker) or the real service on
local-unsafe. The Docker-only properties (PID 1, the sweep, /proc/1) are in
test_docker_integration.py.
"""

from __future__ import annotations

import errno
import json
import struct
import subprocess
import sys
import time
from pathlib import Path

import pytest

from judge import harness, program_harness
from judge.executor import execute
from judge.harness import MEMORY_ERROR, RUNTIME_ERROR, TIME_LIMIT_ERROR, run_payload
from judge.models import FunctionExecuteRequest
from judge.sandbox import LocalUnsafeSandbox, SandboxResult

from conftest import signed_frame


def payload(code, cases, time_limit_ms=5_000, deadline_ms=30_000):
    return {"code": code, "function_name": "f", "cases": cases, "time_limit_ms": time_limit_ms,
            "deadline_ms": deadline_ms}


def request(code, cases, time_ms=5_000):
    return FunctionExecuteRequest.model_validate({"language": "python", "code": code, "function_name": "f",
                                                  "cases": cases, "limits": {"time_ms": time_ms, "memory_mb": 256}})


# User code that sends one well-formed reply line itself, numbered `offset` from the request being
# answered (None: no number), then keeps the worker from sending its own.
FORGED_REPLY = """
import json, os, sys, time
def forge(offset=0, **fields):
    frame = sys._getframe()
    while "number" not in frame.f_locals or "requests" not in frame.f_locals:
        frame = frame.f_back
    line = {"kind": "result", "status": "ok", "stdout": "", "error": None, "error_type": None, **fields}
    if offset is not None:
        line["number"] = frame.f_locals["number"] + offset
    os.write(frame.f_locals["replies"], (json.dumps(line) + "\\n").encode())
    time.sleep(60)
"""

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


@pytest.mark.skipif(sys.platform == "win32", reason="real-time signals are POSIX-only")
def test_a_death_by_a_signal_without_a_name_costs_only_its_case(tmp_path):
    # Catches: signal.Signals() raising for a real-time signal, which ended the whole run as a
    # harness error with every case not_run. Both harnesses.
    code = "import os\ndef f(die):\n    if die:\n        os.kill(os.getpid(), 35)\n    return 1\n"
    doc = run_payload(payload(code, [{"id": "a", "inputs": {"die": True}}, {"id": "b", "inputs": {"die": False}}]))
    assert [c["status"] for c in doc["cases"]] == ["error", "ok"]
    assert "killed by signal number 35" in doc["cases"][0]["error"]
    program = "import os\nif input() == 'die':\n    os.kill(os.getpid(), 35)\n"
    doc = program_harness.run_payload(
        {"code": program, "language": "python", "case_time_ms": 10_000, "case_memory_mb": 256, "total_time_ms": 20_000,
         "cases": [{"id": "a", "stdin": "die\n"}, {"id": "b", "stdin": "live\n"}]}, str(tmp_path))
    assert [c["status"] for c in doc["cases"]] == ["error", "ok"]
    assert "killed by signal number 35" in doc["cases"][0]["error"]


def test_a_crash_is_seen_while_a_child_of_the_worker_holds_the_reply_pipe():
    # Catches: a worker's end noticed only through its reply pipe, which any process it left
    # behind keeps open: the crash then waited out the budget and read as a time limit.
    code = ("import os, subprocess, sys\ndef f(crash):\n    if crash:\n        for fd in range(3, 10):\n"
            "            try:\n                os.set_inheritable(fd, True)\n            except OSError:\n"
            "                pass\n"
            "        subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(4)'], close_fds=False)\n"
            "        os._exit(7)\n    return 1\n")
    doc = run_payload(payload(code, [{"id": "a", "inputs": {"crash": True}}, {"id": "b", "inputs": {"crash": False}}],
                              time_limit_ms=2_500))
    a, b = doc["cases"]
    assert "exited with code 7" in a["error"], a
    assert a["runtime_ms"] < 2_000
    assert (b["status"], b["actual"]) == ("ok", 1)


def test_the_last_reply_of_a_dead_worker_is_read(monkeypatch):
    # Catches: a worker's end reported before its last reply was read from the pipe, which turns the
    # user's own error into "exited with code 0". The reader here only looks once the end is known.
    read = harness._Worker._read

    class LateReader(harness._Worker):
        def _read(self):
            line = self._proc.stdout.readline()  # "ready"
            with self._arrived:
                self._reply, self._awaiting = line, False
                self._arrived.notify()
            self._proc.wait()
            time.sleep(0.2)
            read(self)

    monkeypatch.setattr(harness, "_Worker", LateReader)
    doc = run_payload(payload("def f(:\n", [{"id": "a", "inputs": {}}]))
    assert doc["status"] == "compile_error", doc
    assert "SyntaxError" in doc["error"]


def test_a_malformed_reply_while_loading_is_called_corrupt(monkeypatch):
    # Catches: a message that names the reply's outcome instead of what was wrong with it.
    monkeypatch.setattr(harness, "_claimed_error", lambda reply: None)
    doc = run_payload(payload("def f(:\n", [{"id": "a", "inputs": {}}]))
    assert doc["error"].endswith("sent a corrupt reply (corrupt)")


# Source that compiles slowly: CPython compiles a `finally` body twice, so nesting doubles the work.
SLOW_TO_COMPILE = "def f():\n" + "".join(
    " " * n + f"try:\n{' ' * n} pass\n{' ' * n}finally:\n" for n in range(1, 19)) + " " * 19 + "pass\n"


def test_compiling_is_charged_to_the_budget(monkeypatch):
    # Catches: source that is slow to compile being compiled in the supervising process, before
    # any of its limits exist, so the service had to kill the run.
    def compile_here(*args, **kwargs):
        raise AssertionError("the supervisor compiled user code")

    monkeypatch.setattr(harness, "compile", compile_here, raising=False)
    start = time.monotonic()
    doc = run_payload(payload(SLOW_TO_COMPILE, [{"id": "a", "inputs": {}}], time_limit_ms=300))
    assert (doc["status"], doc["error_type"]) == ("load_error", TIME_LIMIT_ERROR)
    assert doc["cases"][0]["status"] == "not_run"
    assert time.monotonic() - start < 0.3 + 3


def test_code_that_loads_cannot_claim_it_did_not_compile():
    # Catches: a compile error taken from a worker that has already started running user code.
    code = FORGED_REPLY + "def f():\n    return 1\nforge(kind='compile_error', error='x', error_type='SyntaxError')\n"
    doc = run_payload(payload(code, [{"id": "a", "inputs": {}}]))
    assert doc["status"] == "load_error"
    assert "corrupt reply" in doc["error"]


@pytest.mark.parametrize("offset", [-1, 1, None])
def test_a_reply_with_the_wrong_number_is_corrupt(offset):
    # Catches: the request's number not being compared, so a reply meant for another request
    # counts. The forged line is the worker's only one: nothing here depends on a race.
    code = FORGED_REPLY + f"def f(x):\n    if x == 1:\n        forge({offset}, actual=1)\n    return x\n"
    doc = run_payload(payload(code, [{"id": "a", "inputs": {"x": 1}}, {"id": "b", "inputs": {"x": 2}}]))
    a, b = doc["cases"]
    assert (a["status"], a["error_type"]) == ("error", RUNTIME_ERROR)
    assert "corrupt reply" in a["error"]
    assert (b["status"], b["actual"]) == ("ok", 2)


def test_a_host_that_cannot_start_threads_is_not_the_users_fault(monkeypatch):
    # Catches: thread.start() failing for the first worker escaping as a harness error, which is
    # reported as the user's, or leaving the worker running.
    started = []
    popen, start = subprocess.Popen, harness.threading.Thread.start

    def record(*args, **kwargs):
        started.append(popen(*args, **kwargs))
        return started[-1]

    def refuse_the_second(thread):
        if thread._target.__name__ == "_send":
            raise RuntimeError("can't start new thread")
        start(thread)

    monkeypatch.setattr(harness.subprocess, "Popen", record)
    monkeypatch.setattr(harness.threading.Thread, "start", refuse_the_second)
    with pytest.raises(harness.WorkerFailure, match="threads"):
        run_payload(payload("def f():\n    return 1\n", [{"id": "a", "inputs": {}}]))
    assert [proc.poll() is not None for proc in started] == [True]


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


# User code answering for itself: `answer(fields)` writes one well-formed reply line to the worker's
# reply pipe (the other descriptors refuse it), numbered like the request being answered.
ANSWER = """
import json, os, sys
def answer(**fields):
    number = sys._getframe(2).f_locals["number"]
    line = json.dumps({"number": number, "kind": "result", "status": "ok", "stdout": "", "error": None,
                       "error_type": None, **fields}) + "\\n"
    for fd in range(3, 10):
        try:
            os.write(fd, line.encode())
        except OSError:
            pass
"""


def test_an_extra_reply_is_never_taken_for_the_next_cases_answer():
    # Catches: a well-formed extra line shifting every later answer by one case, so a case is
    # graded on what the code returned for an earlier one.
    code = ANSWER + "def f(x):\n    if x == 1:\n        answer(actual='extra')\n    return x\n"
    doc = run_payload(payload(code, [{"id": str(x), "inputs": {"x": x}} for x in (1, 2, 3, 4)]))
    first, second, *later = doc["cases"]
    assert first["actual"] == "extra"  # the case's own word, as if it had returned it
    assert (second["status"], second["error_type"]) == ("error", RUNTIME_ERROR)
    assert "corrupt reply" in second["error"]
    assert [c["actual"] for c in later] == [3, 4]


def test_a_flood_of_replies_is_not_kept():
    # Catches: every line a worker writes being queued, so a flood fills the supervisor's memory
    # (it is PID 1: the whole run would die), or the reader thread left stuck behind it.
    code = ANSWER + ("import threading, time\ndef f(x):\n    if x == 1:\n"
                     "        def flood():\n            while True:\n"
                     "                for fd in range(3, 10):\n                    try:\n"
                     "                        os.write(fd, b'{}\\n' * 1000)\n"
                     "                    except OSError:\n                        pass\n"
                     "        threading.Thread(target=flood, daemon=True).start()\n        time.sleep(0.3)\n"
                     "    return x\n")
    run = harness._Run(payload(code, []))
    try:
        assert run.start_worker() is None
        worker = run.worker
        result, stop = run.run_case({"id": "a", "inputs": {"x": 1}})
        assert result["status"] == "error" and not stop
        assert run.worker is None  # discarded, with its threads and pipes
        assert not any(thread.is_alive() for thread in worker._threads)
        assert worker._reply is None
        assert run.run_case({"id": "b", "inputs": {"x": 2}})[0]["actual"] == 2
    finally:
        run.discard_worker()


def test_restarts_end_at_the_runs_deadline_with_the_results_so_far():
    # Catches: many crashing cases restarting workers, uncharged, until the service kills the run
    # and reports a time limit with nothing run.
    cases = [{"id": str(i), "inputs": {}} for i in range(100)]
    start = time.monotonic()
    doc = run_payload(payload("import os\ndef f():\n    os._exit(1)\n", cases, deadline_ms=1_500))
    elapsed = time.monotonic() - start
    ran = [c for c in doc["cases"] if c["status"] != "not_run"]
    assert ran[0]["error_type"] == RUNTIME_ERROR and "exited with code 1" in ran[0]["error"]
    assert ran[-1]["error_type"] == TIME_LIMIT_ERROR
    assert len(ran) < 100
    assert elapsed < 1.5 + 3


class Unstartable(harness._Worker):
    """A worker that starts only the first `working` times."""

    working = 0

    def __init__(self, *args):
        if type(self).working <= 0:
            raise harness.WorkerFailure("no process left")
        type(self).working -= 1
        super().__init__(*args)


@pytest.mark.parametrize("working", [0, 1])
def test_only_the_first_worker_failing_to_start_is_not_the_users_error(monkeypatch, working):
    # Catches: a sandbox that cannot start a process blamed on the user, or (the other way) code
    # that uses up the processes getting an infrastructure error, which costs no contest penalty.
    monkeypatch.setattr(harness, "_Worker", Unstartable)
    monkeypatch.setattr(Unstartable, "working", working)
    run = payload("import os\ndef f():\n    os._exit(1)\n", [{"id": "a", "inputs": {}}, {"id": "b", "inputs": {}}])
    if working == 0:
        with pytest.raises(harness.WorkerFailure):
            run_payload(run)
    else:
        doc = run_payload(run)
        assert [c["status"] for c in doc["cases"]] == ["error", "error"]
        assert "could not be started again" in doc["cases"][1]["error"]


@pytest.mark.parametrize(("error_type", "verdict"), [("WorkerFailure", "internal_error"),
                                                     ("KeyError", "runtime_error")])
def test_a_report_that_no_worker_started_is_an_infrastructure_failure(settings, error_type, verdict):
    # Catches: a first worker that did not start reported as "the program corrupted its report".
    class Reporting(LocalUnsafeSandbox):
        def run(self, payload, limits):
            body = json.dumps({"status": "harness_error", "error": "x", "error_type": error_type, "cases": []})
            return SandboxResult(stdout=signed_frame(payload, body), exit_code=0, wall_ms=10)

    response = execute(request("def f():\n    return 1\n", [{"id": "a", "inputs": {}, "expected": 1}]),
                       Reporting(settings), settings)
    assert response.verdict == verdict


@pytest.mark.parametrize("limit", harness.SUPERVISOR_ERRORS)
@pytest.mark.parametrize("where", ["case", "import"])
def test_a_limit_the_user_raises_is_an_ordinary_error(where, limit):
    # Catches: code that burns its time and then raises its own TimeLimitExceeded being reported as
    # over the time limit, a verdict only the supervisor's clock may give.
    code = f"class {limit}(Exception):\n    pass\ndef f():\n    raise {limit}('mine')\n"
    doc = run_payload(payload(code + ("f()\n" if where == "import" else ""), [{"id": "a", "inputs": {}}]))
    failed = doc if where == "import" else doc["cases"][0]
    assert failed["error_type"] == RUNTIME_ERROR
    assert f"{limit}: mine" in failed["error"]  # their message is kept


@pytest.mark.parametrize("value", ["'\\ud800'", "{'\\udfff': 1}", "nested(65)"])
def test_an_unsendable_return_value_fails_only_its_own_case(local_sandbox, settings, value):
    # Catches: one value the response cannot carry making the whole report corrupt, which hid the
    # results of every other case.
    code = "def nested(n):\n    v = 1\n    for _ in range(n):\n        v = [v]\n    return v\n" \
           f"def f(bad):\n    return {value} if bad else nested(64)\n"
    expected = json.loads("[" * 64 + "1" + "]" * 64)
    response = execute(request(code, [{"id": "a", "inputs": {"bad": True}, "expected": 1},
                                      {"id": "b", "inputs": {"bad": False}, "expected": expected}]),
                       local_sandbox, settings)
    assert [c.status for c in response.cases] == ["error", "passed"]
    assert response.verdict == "runtime_error"


def test_reading_descriptor_0_finds_it_empty():
    # Catches: fd 0 being the request pipe, so open(0).read() blocks until the time limit or eats
    # the next case's request.
    doc = run_payload(payload("def f():\n    return open(0, closefd=False).read()\n",
                              [{"id": "a", "inputs": {}}, {"id": "b", "inputs": {}}]))
    assert [(c["status"], c["actual"]) for c in doc["cases"]] == [("ok", ""), ("ok", "")]


def test_a_syntax_warning_is_not_the_first_cases_output():
    # Catches: Python's own warning about the source shown as something case 1 printed.
    doc = run_payload(payload('def f():\n    print("hi")\n    return "\\d"\n', [{"id": "a", "inputs": {}}]))
    assert doc["cases"][0]["stdout"] == "hi\n"


def test_code_too_deeply_nested_to_compile_is_a_compile_error():
    # Catches: the parser's RecursionError or MemoryError escaping as a harness error, which the
    # user would see as a corrupt report.
    doc = run_payload(payload("def f():\n    return " + "-" * 50_000 + "1\n", [{"id": "a", "inputs": {}}]))
    assert doc["status"] == "compile_error"
    assert "too deeply nested" in doc["error"]


def test_the_cpu_backstop_counts_every_cpu_outside_the_sandbox(monkeypatch):
    # Catches: a solution using several BLAS threads on local-unsafe killed by the CPU-time
    # backstop before its wall-time limit.
    monkeypatch.setattr(program_harness.os, "cpu_count", lambda: 8)
    assert program_harness.cpu_limit_s(12) == 96
    monkeypatch.setattr(program_harness, "in_sandbox_init", lambda: True)
    assert program_harness.cpu_limit_s(12) == 12


@pytest.mark.parametrize(("flag", "pid", "undumpable", "filtered", "refuses"), [
    ("1", 1, True, True, False), ("1", 1, False, True, True), ("1", 1, True, False, True),
    ("1", 7, True, True, True), (None, 7, False, False, False)])
def test_the_sandbox_refuses_to_run_when_its_measures_do_not_hold(monkeypatch, flag, pid, undumpable, filtered,
                                                                  refuses):
    # Catches: a prctl that failed being ignored, leaving the harness's memory (key, inputs)
    # readable or its limits writable, or the development backend refusing to run at all.
    monkeypatch.delenv(program_harness.SANDBOX_INIT_ENV, raising=False)
    if flag:
        monkeypatch.setenv(program_harness.SANDBOX_INIT_ENV, flag)
    monkeypatch.setattr(program_harness.os, "getpid", lambda: pid)
    monkeypatch.setattr(program_harness, "make_undumpable", lambda: undumpable)
    monkeypatch.setattr(program_harness, "install_syscall_filter", lambda: filtered)
    assert (program_harness.take_init_measures() is not None) == refuses


def verdict_of(program, arch, number, *arguments):
    """What a classic BPF filter returns for one system call: the instructions syscall_filter uses."""
    data = struct.pack("=II8x6Q", number, arch, *arguments, *[0] * (6 - len(arguments)))
    instructions = list(struct.iter_unpack("=HBBI", program))
    at = accumulator = 0
    while True:
        code, if_true, if_false, k = instructions[at]
        at += 1
        if code == 0x20:
            accumulator = struct.unpack_from("=I", data, k)[0]
        elif code in (0x15, 0x35):
            at += if_true if (accumulator == k if code == 0x15 else accumulator >= k) else if_false
        else:
            assert code == 0x06
            return {0x7FFF0000: "allow", 0x00050000 | errno.EPERM: "refuse",
                    0x00050000 | errno.ENOSYS: "unimplemented"}[k]


@pytest.mark.parametrize(("machine", "arch", "calls"), [
    ("x86_64", 0xC000003E, {"prlimit": 302, "setpriority": 141, "sched_setparam": 142, "sched_setscheduler": 144,
                            "sched_setaffinity": 203, "sched_setattr": 314}),
    ("aarch64", 0xC00000B7, {"prlimit": 261, "setpriority": 140, "sched_setparam": 118, "sched_setscheduler": 119,
                             "sched_setaffinity": 122, "sched_setattr": 274})])
def test_every_guarded_call_is_refused_unless_it_names_the_caller(machine, arch, calls):
    # Catches: a wrong jump offset, number or architecture in the filter, on either machine
    # (the kernel test below runs only on the machine it is on, and only some of the calls).
    program = program_harness.syscall_filter(machine)
    for name, number in calls.items():
        if name == "setpriority":  # (which, who): 0, 0 is the calling process; 1 and 2 are groups and users
            assert verdict_of(program, arch, number, 0, 0, 5) == "allow"
            for target in ((0, 1), (1, 0), (2, 0), (1, 1)):
                assert verdict_of(program, arch, number, *target, 5) == "refuse", target
        else:
            assert verdict_of(program, arch, number, 0, 7) == "allow", name
            assert verdict_of(program, arch, number, 1, 0) == "refuse", name
    assert verdict_of(program, arch, 39, 1) == "allow"  # any other call
    assert verdict_of(program, 0x40000003, 39) == "unimplemented"  # i386's own call table
    if machine == "x86_64":
        assert verdict_of(program, arch, 0x40000000 | 302, 1) == "unimplemented"  # the x32 table


FILTERED = """
import json, os, resource, subprocess, sys, threading
sys.path.insert(0, sys.argv[1])
import program_harness
assert program_harness.install_syscall_filter()
def attempt(call, *args):
    try:
        call(*args)
        return "allowed"
    except PermissionError:
        return "refused"
def attempts(pid):
    no_file = resource.RLIMIT_NOFILE
    return [attempt(resource.prlimit, pid, no_file, resource.getrlimit(no_file)),
            attempt(os.sched_setaffinity, pid, os.sched_getaffinity(0)),
            attempt(os.sched_setscheduler, pid, os.SCHED_BATCH, os.sched_param(0)),
            attempt(os.sched_setparam, pid, os.sched_param(0)),
            attempt(os.setpriority, os.PRIO_PROCESS, pid, 5)]
import numpy
numpy.linalg.svd(numpy.ones((50, 50)))
thread = threading.Thread(target=print)
thread.start(); thread.join()
child = subprocess.run([sys.executable, "-c", "import os\\ntry:\\n    os.setpriority(os.PRIO_PROCESS, os.getppid(), 9)\\n"
                        "except PermissionError:\\n    print('refused')"], capture_output=True, text=True)
print(json.dumps([attempts(os.getppid()), attempts(0), attempt(os.setpriority, os.PRIO_USER, 0, 9),
                  child.stdout.strip()]))
"""


@pytest.mark.skipif(not sys.platform.startswith("linux"), reason="seccomp is Linux-only")
def test_the_syscall_filter_refuses_only_calls_aimed_at_other_processes():
    # Catches: a wrong number or jump in the filter, which would either let user code change the
    # harness's limits and scheduling or break ordinary numpy, threads and subprocesses.
    judge_dir = str(Path(harness.__file__).parent)
    done = subprocess.run([sys.executable, "-c", FILTERED, judge_dir], capture_output=True, text=True, timeout=60)
    assert done.returncode == 0, done.stderr
    assert json.loads(done.stdout.splitlines()[-1]) == [["refused"] * 5, ["allowed"] * 5, "refused", "refused"]
