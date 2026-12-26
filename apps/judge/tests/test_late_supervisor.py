"""The time budget holds however late the supervising harness runs.

User code runs as the harness's own user, so it may be able to slow the harness down (scheduling
class, priority, CPU affinity). A harness that wakes up late finds the reply or the exit already
waiting; by its own clock the budget is spent, so that must be a timeout, not an answer.

The harness's clock is moved forward instead of sleeping, so nothing here depends on timing.
"""

from __future__ import annotations

import os
import time

import pytest

from judge import harness, program_harness
from judge.harness import TIME_LIMIT_ERROR

LATE_S = 60.0
FAST = "import os\ndef f(how):\n    if how == 'exit':\n        os._exit(3)\n" \
       "    if how == 'junk':\n        for fd in range(3, 10):\n            try:\n" \
       "                os.write(fd, b'not json\\n')\n            except OSError:\n                pass\n" \
       "    return 1\n"


@pytest.fixture
def clock(monkeypatch):
    """The harnesses' clock with an offset the test moves: `clock.late()` is a descheduled harness."""
    real = time.perf_counter

    class Clock:
        offset = 0.0

        def late(self) -> None:
            self.offset += LATE_S

    moved = Clock()
    monkeypatch.setattr(time, "perf_counter", lambda: real() + moved.offset)
    return moved


@pytest.mark.parametrize("how", ["reply", "exit", "junk"])
def test_an_answer_found_after_the_budget_is_a_timeout(clock, monkeypatch, how):
    # Catches: a function whose reply (or crash) was already queued when the supervisor woke up
    # past the deadline being graded, with the runtime clamped to the limit downstream.
    run = harness._Run({"code": FAST, "function_name": "f", "cases": [], "time_limit_ms": 5_000, "deadline_ms": 30_000})
    try:
        assert run.start_worker() is None
        ask = run.worker.ask

        def ask_while_descheduled(message, timeout_s):
            # The supervisor loses the CPU right after it sends the case, until the worker is done.
            send = run.worker._requests.put

            def send_then_late(data):
                run.worker._requests.put = send  # this once: closing the worker sends too
                send(data)
                wait_until(lambda: run.worker._reply is not None or run.worker._end is not None)
                if how == "exit":
                    run.worker._proc.wait(timeout=30)
                clock.late()

            run.worker._requests.put = send_then_late
            return ask(message, timeout_s)

        monkeypatch.setattr(run.worker, "ask", ask_while_descheduled)
        result, stop = run.run_case({"id": "a", "inputs": {"how": how}})
    finally:
        run.discard_worker()
    assert (result["status"], result["error_type"], stop) == ("error", TIME_LIMIT_ERROR, True)
    assert result["runtime_ms"] >= LATE_S * 1000  # reported as measured, not hidden


def wait_until(condition):
    give_up = time.monotonic() + 30
    while not condition():
        assert time.monotonic() < give_up
        time.sleep(0.01)


def wait_for_exit(proc):
    """Wait for a child without reaping it, so the harness still can."""
    if os.name == "posix":
        os.waitid(os.P_PID, proc.pid, os.WEXITED | os.WNOWAIT)
    else:
        proc.wait(timeout=30)


def run_program(tmp_path):
    return program_harness.run_payload(
        {"code": "print(3)\n", "language": "python", "case_time_ms": 20_000, "case_memory_mb": 256,
         "total_time_ms": 40_000, "cases": [{"id": "a", "stdin": ""}, {"id": "b", "stdin": ""}]}, str(tmp_path))


def is_the_program(proc):
    """Not the syntax check that runs before it."""
    return program_harness.SYNTAX_FLAG not in proc.args


def assert_stopped_by_time(doc):
    assert [c["status"] for c in doc["cases"]] == ["error", "not_run"]
    assert doc["cases"][0]["error_type"] == program_harness.TIME_LIMIT_ERROR
    assert doc["cases"][0]["actual"] is None


def test_a_program_that_exited_before_a_late_harness_starts_waiting_is_a_timeout(clock, monkeypatch, tmp_path):
    # Catches: a program that finished while the harness was descheduled between starting it and
    # waiting for it being given a fresh time limit, or its exit accepted at the zero-second wait.
    popen = program_harness.subprocess.Popen

    def popen_then_late(*args, **kwargs):
        proc = popen(*args, **kwargs)
        if is_the_program(proc):
            wait_for_exit(proc)
            clock.late()
        return proc

    monkeypatch.setattr(program_harness.subprocess, "Popen", popen_then_late)
    assert_stopped_by_time(run_program(tmp_path))


def test_a_program_whose_exit_is_noticed_late_is_a_timeout(clock, monkeypatch, tmp_path):
    # Catches: a harness that wakes past the deadline with the exit already waiting taking it for
    # an answer in time.
    wait = program_harness._wait

    def wait_then_late(proc, *args):
        status = wait(proc, *args)
        if is_the_program(proc):
            clock.late()
        return status

    monkeypatch.setattr(program_harness, "_wait", wait_then_late)
    assert_stopped_by_time(run_program(tmp_path))
