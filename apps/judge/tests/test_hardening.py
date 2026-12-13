"""Hostile or broken sandbox output must never crash the service or leak secrets."""

from __future__ import annotations

import json
import logging

import pytest

from judge.executor import execute
from judge.harness import begin_marker, end_marker
from judge.models import FunctionExecuteRequest
from judge.sandbox import RunLimits, SandboxResult


def request(code="def f():\n    return 1\n", cases=None, **extra):
    return FunctionExecuteRequest.model_validate({"language": "python", "code": code, "function_name": "f",
                                         "cases": cases or [{"id": "c1", "inputs": {}, "expected": 1}], **extra})


GOOD_CASE = {"id": "c1", "status": "ok", "actual": 1, "stdout": "", "error": None, "error_type": None, "runtime_ms": 0}


class DocSandbox:
    """Returns a framed result document whose raw JSON body a test chooses."""

    def __init__(self, body: str | None) -> None:
        self._body = body

    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult:
        nonce = json.loads(payload)["nonce"]
        out = f"\n{begin_marker(nonce)}\n{self._body}\n{end_marker(nonce)}\n".encode()
        return SandboxResult(stdout=out, exit_code=0)

    def health(self) -> tuple[bool, bool]:
        return True, True


def doc_body(**case_changes) -> str:
    case = {**GOOD_CASE, **case_changes}
    return json.dumps({"status": "ok", "error": None, "error_type": None, "cases": [case]})


@pytest.mark.parametrize(
    "body",
    [
        doc_body(runtime_ms="x"),
        doc_body(runtime_ms=-1),
        doc_body(runtime_ms=True),
        doc_body(error=5),
        doc_body(error_type=[]),
        doc_body(stdout=7),
        doc_body(id=1),
        doc_body(status="weird"),
        doc_body(actual={"$float": "nan", "x": 1}).replace('"x": 1', '"x": NaN'),
        doc_body(actual=0.5).replace("0.5", "NaN"),  # json.loads accepts NaN by default
        doc_body(actual=0.5).replace("0.5", "-Infinity"),
        doc_body(actual=0.5).replace("0.5", "1" * 5000),  # beyond the int digit limit
        doc_body(actual=0.5).replace("0.5", "[" * 50_000 + "]" * 50_000),  # recursion depth
        json.dumps({"status": "ok", "error": 5, "error_type": None, "cases": [GOOD_CASE]}),
        json.dumps({"status": "ok", "error": None, "error_type": None, "cases": [GOOD_CASE], "extra": 1}),
        json.dumps({"status": "ok", "error": None, "error_type": None, "cases": [{**GOOD_CASE, "more": 1}]}),
        json.dumps({"status": "harness_error", "error": "x", "error_type": "X", "cases": []}),
        json.dumps([1, 2]),
    ],
)
def test_malformed_user_documents_are_runtime_errors_not_crashes(settings, body):
    # Catches: user code forging a result document (it can write to the result
    # fd) whose odd field types crash the executor into an HTTP 500, or that
    # produce an internal_error the user can trigger on demand.
    response = execute(request(), DocSandbox(body), settings)
    assert response.verdict == "runtime_error"
    assert response.cases[0].status == "not_run"


def test_unexpected_exception_becomes_internal_error(settings, caplog):
    # Catches: any service bug escaping as an HTTP 500 with a stack trace.
    class Exploding(DocSandbox):
        def run(self, payload, limits):
            raise RuntimeError("boom at /srv/secret/path")

    with caplog.at_level(logging.ERROR):
        response = execute(request(), Exploding(None), settings)
    assert response.verdict == "internal_error"
    assert "/srv/secret/path" not in response.stderr
    assert "boom at /srv/secret/path" in caplog.text


def test_huge_int_return_is_a_case_error_not_internal(local_sandbox, settings):
    # Catches: a return value json cannot encode (10**5000 has too many digits)
    # killing the harness, so users could produce internal_error at will.
    response = execute(request(code="def f():\n    return 10**5000\n"), local_sandbox, settings)
    assert response.verdict == "runtime_error"
    assert response.cases[0].status == "error"


def test_huge_int_against_small_expected_is_wrong_answer(local_sandbox, settings):
    # Catches: 10**400 overflowing float64 in the comparator (HTTP 500).
    response = execute(request(code="def f():\n    return 10**400\n"), local_sandbox, settings)
    assert response.verdict == "wrong_answer"


def test_user_code_cannot_break_the_harness_json(local_sandbox, settings):
    # Catches: `json.dumps = None` in user code disabling the harness report.
    code = "import json\njson.dumps = None\njson.loads = None\ndef f():\n    return 1\n"
    response = execute(request(code=code), local_sandbox, settings)
    assert response.verdict == "accepted"


def test_bare_begin_marker_then_exit_is_a_runtime_error(local_sandbox, settings):
    # Catches: a half-written frame (user writes the real begin marker and
    # exits) being reported as internal_error.
    code = (
        "import gc, os\n"
        "def f():\n"
        "    nonce = next(o['nonce'] for o in gc.get_objects() if isinstance(o, dict) and 'nonce' in o)\n"
        "    for fd in range(1, 10):\n"
        "        try:\n"
        "            os.write(fd, ('\\n<<<TENSORDOJO-RESULT ' + nonce + '>>>\\n{').encode())\n"
        "        except OSError:\n"
        "            pass\n"
        "    os._exit(0)\n"
    )
    response = execute(request(code=code), local_sandbox, settings)
    assert response.verdict == "runtime_error"


def test_failing_reference_leaks_no_reference_source(local_sandbox, settings, caplog):
    # Catches: hidden reference source lines (from its traceback) reaching the response.
    reference = "def f():\n    SECRET_REFERENCE_LINE = 1\n    raise ValueError(SECRET_REFERENCE_LINE)\n"
    with caplog.at_level(logging.ERROR):
        response = execute(request(cases=[{"id": "c1", "inputs": {}}], reference_code=reference),
                           local_sandbox, settings)
    assert response.verdict == "internal_error"
    assert response.stderr == "reference solution failed"
    assert all("SECRET_REFERENCE_LINE" not in (c.error or "") + c.stdout for c in response.cases)
    assert "SECRET_REFERENCE_LINE" in caplog.text


def test_non_finite_reference_output_is_a_reference_failure(local_sandbox, settings):
    # Catches: a NaN reference output silently making a case impossible to pass.
    reference = "def f():\n    return [1.0, float('nan')]\n"
    response = execute(request(cases=[{"id": "c1", "inputs": {}}], reference_code=reference),
                       local_sandbox, settings)
    assert response.verdict == "internal_error"
    assert response.stderr == "reference solution failed"


def test_infrastructure_error_text_is_logged_not_returned(settings, caplog):
    # Catches: Docker/OS error text (host paths, daemon details) reaching callers.
    class Broken(DocSandbox):
        def run(self, payload, limits):
            return SandboxResult(stderr=b"/var/lib/docker/secret", infra_error="daemon at /run/docker.sock refused")

    with caplog.at_level(logging.ERROR):
        response = execute(request(), Broken(None), settings)
    assert response.verdict == "internal_error"
    assert "docker" not in response.stderr.lower()
    assert "/run/docker.sock" in caplog.text


def test_service_reapplies_output_caps(settings):
    # Catches: a forged document with megabytes of stdout or a huge return
    # value reaching the response because only the untrusted harness capped them.
    body = doc_body(stdout="o" * 1_000_000, actual=[0.5] * 200_000)
    case = execute(request(), DocSandbox(body), settings).cases[0]
    assert case.status == "error"
    assert case.actual is None
    assert "OutputLimitExceeded" in case.error
    assert len(case.stdout.encode()) <= 10 * 1024 + 64


def test_service_truncates_long_error_text(settings):
    # Catches: a forged multi-megabyte error string passed through verbatim.
    body = doc_body(status="error", actual=None, error="e" * 1_000_000, error_type="ValueError")
    response = execute(request(), DocSandbox(body), settings)
    assert len(response.cases[0].error.encode()) <= 10 * 1024 + 64
