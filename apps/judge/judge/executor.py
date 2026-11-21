"""Turns one /execute request into sandbox runs, comparisons and a verdict.

Synchronous on purpose: the service runs it in a worker thread, so a request
cancelled mid-run still finishes its sandbox cleanup.
"""

from __future__ import annotations

import json
import logging
import secrets
from dataclasses import dataclass, field
from typing import Any, Literal

from judge import harness
from judge.compare import values_match
from judge.config import Settings
from judge.models import CaseResult, ExecuteRequest, ExecuteResponse, Verdict
from judge.sandbox import RunLimits, Sandbox, SandboxResult

log = logging.getLogger(__name__)

MIN_MEMORY_MB = 64
STDERR_LIMIT = 10 * 1024
HARNESS_STATUSES = {"ok", "compile_error", "load_error", "harness_error"}
HARNESS_CASE_STATUSES = {"ok", "error", "not_run"}

RunKind = Literal["completed", "exited", "internal"]


@dataclass
class RunOutcome:
    kind: RunKind
    result: SandboxResult
    doc: dict[str, Any] | None = None
    notes: list[str] = field(default_factory=list)

    @property
    def stderr(self) -> str:
        return self.result.stderr.decode("utf-8", "replace")


def clamp_limits(request: ExecuteRequest, settings: Settings) -> RunLimits:
    return RunLimits(
        time_ms=min(request.limits.time_ms, settings.max_time_ms),
        memory_mb=max(MIN_MEMORY_MB, min(request.limits.memory_mb, settings.max_memory_mb)),
    )


def build_sandbox_payload(code: str, function_name: str, cases: list[tuple[str, dict[str, Any]]],
                          time_ms: int, nonce: str) -> bytes:
    """The only bytes that enter a sandbox: code, function name, case ids and inputs."""
    return json.dumps({
        "nonce": nonce,
        "code": code,
        "function_name": function_name,
        "cases": [{"id": case_id, "inputs": inputs} for case_id, inputs in cases],
        "time_limit_ms": time_ms,
    }).encode()


def parse_result_document(stdout: bytes, nonce: str) -> dict[str, Any] | None:
    """Return the harness document, None if absent; raise ValueError if malformed.

    Takes the last framed block: the harness writes it as its final act, so any
    earlier lookalike printed by user code is ignored.
    """
    begin = harness.begin_marker(nonce).encode()
    end = harness.end_marker(nonce).encode()
    start = stdout.rfind(begin)
    if start < 0:
        return None
    body_start = start + len(begin)
    stop = stdout.find(end, body_start)
    if stop < 0:
        raise ValueError("result document has no end marker")
    doc = json.loads(stdout[body_start:stop])
    if not isinstance(doc, dict) or doc.get("status") not in HARNESS_STATUSES or not isinstance(doc.get("cases"), list):
        raise ValueError("result document has an unexpected shape")
    return doc


def run_in_sandbox(sandbox: Sandbox, code: str, function_name: str,
                   cases: list[tuple[str, dict[str, Any]]], limits: RunLimits) -> RunOutcome:
    nonce = secrets.token_hex(16)
    payload = build_sandbox_payload(code, function_name, cases, limits.time_ms, nonce)
    result = sandbox.run(payload, limits)
    if result.infra_error:
        return RunOutcome("internal", result, notes=[result.infra_error])
    try:
        doc = parse_result_document(result.stdout, nonce)
        if doc is not None:
            _check_case_ids(doc, [case_id for case_id, _ in cases])
    except (ValueError, json.JSONDecodeError) as exc:
        if result.timed_out or result.oom_killed:
            return RunOutcome("exited", result)  # killed mid-write; the kill decides the verdict
        return RunOutcome("internal", result, notes=[f"malformed harness output: {exc}"])
    if doc is None:
        notes = [] if result.timed_out or result.oom_killed else [
            f"the program exited (code {result.exit_code}) before reporting results"]
        return RunOutcome("exited", result, notes=notes)
    if doc["status"] == "harness_error":
        return RunOutcome("internal", result, doc, notes=[f"harness error: {doc.get('error')}"])
    return RunOutcome("completed", result, doc)


def _check_case_ids(doc: dict[str, Any], expected_ids: list[str]) -> None:
    cases = doc["cases"]
    if doc["status"] == "ok" or cases:
        if [c.get("id") if isinstance(c, dict) else None for c in cases] != expected_ids:
            raise ValueError("result document case ids do not match the request")
        if any(c.get("status") not in HARNESS_CASE_STATUSES for c in cases):
            raise ValueError("result document has an unknown case status")


def execute(request: ExecuteRequest, sandbox: Sandbox, settings: Settings) -> ExecuteResponse:
    limits = clamp_limits(request, settings)
    expected: dict[str, Any] = {c.id: c.expected for c in request.cases if c.has_expected}

    missing = [(c.id, c.inputs) for c in request.cases if not c.has_expected]
    if missing:
        assert request.reference_code is not None  # guaranteed by request validation
        reference = run_in_sandbox(sandbox, request.reference_code, request.function_name, missing, limits)
        problem = _reference_problem(reference)
        if problem:
            log.error("reference solution failed: %s", problem)
            return _response(request, expected, "internal_error", None,
                             f"reference solution failed: {problem}\n{reference.stderr}", reference.result.wall_ms)
        for case in reference.doc["cases"]:  # type: ignore[index]
            expected[case["id"]] = case["actual"]

    user_cases = [(c.id, c.inputs) for c in request.cases]
    outcome = run_in_sandbox(sandbox, request.code, request.function_name, user_cases, limits)
    response = _grade(request, expected, outcome)
    log.info("execute verdict=%s passed=%d total=%d runtime_ms=%d",
             response.verdict, response.passed, response.total, response.runtime_ms)
    return response


def _reference_problem(outcome: RunOutcome) -> str | None:
    if outcome.kind != "completed":
        return "; ".join(outcome.notes) or _kill_reason(outcome.result) or "no result"
    doc = outcome.doc or {}
    if doc["status"] != "ok":
        return f"{doc['status']}: {doc.get('error')}"
    for case in doc["cases"]:
        if case["status"] != "ok":
            return f"case {case['id']}: {case.get('error') or case['status']}"
    return None


def _kill_reason(result: SandboxResult) -> str | None:
    if result.timed_out:
        return "time limit exceeded"
    if result.oom_killed:
        return "memory limit exceeded"
    return None


def _grade(request: ExecuteRequest, expected: dict[str, Any], outcome: RunOutcome) -> ExecuteResponse:
    result, doc = outcome.result, outcome.doc
    stderr = "\n".join(filter(None, [*outcome.notes, outcome.stderr]))
    if outcome.kind == "internal":
        return _response(request, expected, "internal_error", None, stderr, result.wall_ms)

    harness_cases = doc["cases"] if doc and doc["status"] == "ok" else None
    if doc and doc["status"] != "ok":
        stderr = "\n".join(filter(None, [doc.get("error"), stderr]))
    runtime_ms = sum(c.get("runtime_ms", 0) for c in harness_cases) if harness_cases else result.wall_ms
    return _response(request, expected, _verdict(outcome, harness_cases), harness_cases, stderr, runtime_ms)


def _verdict(outcome: RunOutcome, harness_cases: list[dict[str, Any]] | None) -> Verdict | None:
    """The verdict decided by how the run ended, or None to decide from the comparisons."""
    doc, result = outcome.doc, outcome.result
    error_types = {c.get("error_type") for c in harness_cases or []}
    if doc and doc["status"] == "load_error":
        error_types.add(doc.get("error_type"))
    if doc and doc["status"] == "compile_error":
        return "compile_error"
    if result.timed_out or harness.TIME_LIMIT_ERROR in error_types:
        return "time_limit_exceeded"
    if result.oom_killed or "MemoryError" in error_types:
        return "memory_limit_exceeded"
    if outcome.kind == "exited" or (doc and doc["status"] == "load_error"):
        return "runtime_error"
    if any(c["status"] != "ok" for c in harness_cases or []):
        return "runtime_error"
    return None


def _response(request: ExecuteRequest, expected: dict[str, Any], verdict: Verdict | None,
              harness_cases: list[dict[str, Any]] | None, stderr: str, runtime_ms: int) -> ExecuteResponse:
    by_id = {c["id"]: c for c in harness_cases or []}
    tolerance = request.tolerance
    cases = []
    for case in request.cases:
        ran = by_id.get(case.id)
        status = "not_run"
        if ran and ran["status"] == "ok":
            matched = values_match(ran["actual"], expected[case.id], tolerance.rtol, tolerance.atol)
            status = "passed" if matched else "failed"
        elif ran and ran["status"] == "error":
            status = "error"
        cases.append(CaseResult(
            id=case.id,
            status=status,
            actual=ran.get("actual") if ran else None,
            expected=expected.get(case.id),
            stdout=str(ran.get("stdout") or "") if ran else "",
            error=ran.get("error") if ran else None,
            runtime_ms=int(ran.get("runtime_ms") or 0) if ran else 0,
        ))
    passed = sum(c.status == "passed" for c in cases)
    if verdict is None:
        verdict = "accepted" if passed == len(cases) else "wrong_answer"
    return ExecuteResponse(
        verdict=verdict,
        passed=passed,
        total=len(cases),
        runtime_ms=runtime_ms,
        cases=cases,
        stderr=_truncate(stderr, STDERR_LIMIT),
    )


def _truncate(text: str, limit: int) -> str:
    data = text.encode("utf-8")
    if len(data) <= limit:
        return text
    return data[:limit].decode("utf-8", "ignore") + "\n[stderr truncated]"
