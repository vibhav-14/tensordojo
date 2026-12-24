"""Numbers and statuses in a result document are claims by code the user controls.

User code can rewrite harness globals (`_elapsed_ms`, `_case_result`) or forge a whole framed
document, so every number the response carries must be bounded by something the service
measured, and status patterns the harness cannot produce must be refused.
"""

from __future__ import annotations

import json

import pytest

from judge.executor import execute
from conftest import signed_frame
from judge.harness import TIME_LIMIT_ERROR, begin_marker, end_marker
from judge.models import FunctionExecuteRequest
from judge.sandbox import RunLimits, SandboxResult

TIME_MS = 1_000


def request(n_cases=3):
    cases = [{"id": f"c{i}", "inputs": {}, "expected": 1} for i in range(1, n_cases + 1)]
    return FunctionExecuteRequest.model_validate({"language": "python", "code": "def f():\n    return 1\n",
                                         "function_name": "f", "cases": cases,
                                         "limits": {"time_ms": TIME_MS, "memory_mb": 256}})


def case(i, status="ok", **changes):
    base = {"id": f"c{i}", "status": status, "actual": 1 if status == "ok" else None, "stdout": "",
            "error": None if status != "error" else "ValueError: x", "error_type": None if status != "error"
            else "ValueError", "runtime_ms": 0}
    return {**base, **changes}


class DocSandbox:
    """Answers every run with one framed document and a chosen measured wall time."""

    def __init__(self, doc: dict, wall_ms: int) -> None:
        self._doc, self._wall_ms = doc, wall_ms

    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult:
        return SandboxResult(stdout=signed_frame(payload, json.dumps(self._doc)), exit_code=0, wall_ms=self._wall_ms)

    def health(self) -> tuple[bool, bool]:
        return True, True


class UnsignedSandbox:
    """Answers with a framed document whose MAC line is missing or made without the run's key."""

    def __init__(self, mac: str | None) -> None:
        self._mac = mac

    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult:
        nonce = json.loads(payload)["nonce"]
        body = json.dumps(ok_doc([case(1), case(2), case(3)]))
        mac_line = "" if self._mac is None else f"{self._mac}\n"
        out = f"\n{begin_marker(nonce)}\n{body}\n{mac_line}{end_marker(nonce)}\n".encode()
        return SandboxResult(stdout=out, exit_code=0, wall_ms=50)

    def health(self) -> tuple[bool, bool]:
        return True, True


@pytest.mark.parametrize("mac", [None, "0" * 64])
def test_a_report_without_the_runs_mac_is_a_corrupt_report(settings, mac):
    # Catches: the service taking a function report on the nonce alone, so code that learns
    # the nonce (local-unsafe hides nothing) could forge an all-passing one.
    response = execute(request(), UnsignedSandbox(mac), settings)

    assert response.verdict == "runtime_error"
    assert [c.status for c in response.cases] == ["not_run"] * 3
    assert "corrupted its result report" in response.stderr


def ok_doc(cases):
    return {"status": "ok", "error": None, "error_type": None, "cases": cases}


def test_runtimes_are_bounded_by_the_limit_and_the_measured_wall_time(settings):
    # Catches: a patched _elapsed_ms planting arbitrary numbers (a channel for hidden inputs,
    # or an int overflow downstream) in per-case and total runtimes.
    planted = 987_654_321
    doc = ok_doc([case(i, runtime_ms=planted) for i in (1, 2, 3)])

    response = execute(request(), DocSandbox(doc, wall_ms=120), settings)

    assert response.verdict == "accepted"
    assert all(c.runtime_ms == TIME_MS for c in response.cases)
    assert response.runtime_ms == 120


@pytest.mark.parametrize(
    "statuses",
    [
        ["ok", "not_run", "ok"],  # a gap: the harness never skips a case and runs a later one
        ["not_run", "ok", "ok"],
        ["ok", "ok", "not_run"],  # stopped after a case that did not fail
        ["not_run", "not_run", "not_run"],  # an "ok" document in which nothing ran
    ],
)
def test_status_patterns_the_harness_cannot_produce_are_a_corrupt_report(settings, statuses):
    # Catches: forged documents choosing any status per case (more than the 1 bit per hidden
    # case the API accepts showing) being graded as if real.
    doc = ok_doc([case(i, s) for i, s in enumerate(statuses, start=1)])

    response = execute(request(), DocSandbox(doc, wall_ms=50), settings)

    assert response.verdict == "runtime_error"
    assert [c.status for c in response.cases] == ["not_run"] * 3
    assert "corrupted its result report" in response.stderr


def test_a_run_stopped_by_a_failing_case_is_graded(settings):
    # Catches: the pattern check refusing what the harness really writes when a case hits the
    # time or output limit and the rest never run.
    doc = ok_doc([case(1), case(2, "error"), case(3, "not_run")])

    response = execute(request(), DocSandbox(doc, wall_ms=50), settings)

    assert response.verdict == "runtime_error"
    assert [c.status for c in response.cases] == ["passed", "error", "not_run"]


def test_a_compile_error_report_with_a_case_run_is_a_corrupt_report(settings):
    # Catches: a forged compile_error document that also reports case results.
    doc = {"status": "compile_error", "error": "SyntaxError: x", "error_type": "SyntaxError",
           "cases": [case(1), case(2, "not_run"), case(3, "not_run")]}

    response = execute(request(), DocSandbox(doc, wall_ms=50), settings)

    assert response.verdict == "runtime_error"


@pytest.mark.parametrize(("wall_ms", "verdict"), [(40, "runtime_error"), (TIME_MS + 200, "time_limit_exceeded")])
def test_a_time_limit_claim_counts_only_when_the_time_was_really_spent(settings, wall_ms, verdict):
    # Catches: code raising the harness's TimeLimit (or forging its error type) to report
    # time_limit_exceeded at will, a verdict the API passes on for hidden cases.
    doc = ok_doc([case(1), case(2, "error", error_type=TIME_LIMIT_ERROR,
                                error=f"{TIME_LIMIT_ERROR}: time limit exceeded"), case(3, "not_run")])

    response = execute(request(), DocSandbox(doc, wall_ms=wall_ms), settings)

    assert response.verdict == verdict
