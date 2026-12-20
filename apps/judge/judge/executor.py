"""Turns one /execute request into sandbox runs, comparisons and a verdict.

Synchronous on purpose: the service runs it in a worker thread, so a request
cancelled mid-run still finishes its sandbox cleanup.

Everything read back from a sandbox is untrusted: user code can write a whole
forged result document. It is validated field by field, capped again here,
and a bad one is the user's runtime_error, never a crash or internal_error.
"""

from __future__ import annotations

import hmac
import json
import logging
import math
import secrets
from dataclasses import dataclass
from typing import Any, Literal

from judge import harness, program_harness
from judge.compare import NONFINITE_KEY, outputs_match, values_match
from judge.config import Settings
from judge.models import (CaseResult, ExecuteRequest, ExecuteResponse, FunctionExecuteRequest, ProgramExecuteRequest,
                          Verdict)
from judge.sandbox import RunLimits, Sandbox, SandboxResult

log = logging.getLogger(__name__)

MIN_MEMORY_MB = 64
TEXT_LIMIT = 10 * 1024
# Room for a 100x100 float matrix; the response stays bounded by the 2 MB read cap anyway.
ACTUAL_LIMIT_BYTES = 256 * 1024
# Deepest nesting a returned value may have; pydantic refuses to serialize far deeper ones.
MAX_JSON_DEPTH = 64
TRUNCATION_NOTE = "\n[truncated]"
REFERENCE_FAILED = "reference solution failed"
INTERNAL_ERROR = "internal error: the submission could not be judged"
HARNESS_STATUSES = {"ok", "compile_error", "load_error", "harness_error"}
# The program harness has no import step, so it never writes load_error.
PROGRAM_HARNESS_STATUSES = {"ok", "compile_error", "harness_error"}
# Process start-up allowed per case on top of its time limit, in the run's overall deadline.
PROGRAM_CASE_OVERHEAD_MS = 250
# The compile step's share of a C++ run's deadline: the harness's compile timeout plus slack.
COMPILE_BUDGET_MS = program_harness.COMPILE_TIMEOUT_S * 1000 + 2_000
# Seconds a harness's in-sandbox backstop waits beyond the service's own deadline.
BACKSTOP_EXTRA_S = 5
# Longest the cases of one program request may run in total, whatever JUDGE_MAX_TIME_MS allows:
# a submit makes two calls, and both must fit in the API's deadline (content enforces this cap).
PROGRAM_MAX_TOTAL_MS = 20_000
# Container memory on top of a program's own limit, for the harness that supervises it.
HARNESS_MEMORY_MB = 64
# g++ on a typical solution needs a few hundred MB; a C++ run's container gets at least this.
COMPILE_MEMORY_MB = 512
CASE_STATUSES = {"ok", "error", "not_run"}
DOC_FIELDS = {"status", "error", "error_type", "cases"}
CASE_FIELDS = {"id", "status", "actual", "stdout", "error", "error_type", "runtime_ms"}

# completed: a valid document; exited: no document; malformed: a corrupt or
# harness_error document; infra: the sandbox itself failed.
RunKind = Literal["completed", "exited", "malformed", "infra"]


class MalformedOutput(ValueError):
    """The sandbox produced a result document that breaks the harness contract."""


@dataclass
class RunOutcome:
    kind: RunKind
    result: SandboxResult
    doc: dict[str, Any] | None = None
    detail: str = ""

    @property
    def stderr(self) -> str:
        return self.result.stderr.decode("utf-8", "replace")


def clamp_limits(request: FunctionExecuteRequest, settings: Settings) -> RunLimits:
    return RunLimits(
        time_ms=min(request.limits.time_ms, settings.max_time_ms),
        memory_mb=max(MIN_MEMORY_MB, min(request.limits.memory_mb, settings.max_memory_mb)),
    )


def build_sandbox_payload(code: str, function_name: str, cases: list[tuple[str, dict[str, Any]]],
                          time_ms: int, nonce: str, key: str, backstop_s: float) -> bytes:
    """The only bytes that enter a sandbox: code, function name, case ids and inputs, the time
    budget, the nonce, and the report's MAC key (the harness keeps the last two from user code)."""
    return json.dumps({
        "nonce": nonce,
        "key": key,
        "backstop_s": backstop_s,
        "code": code,
        "function_name": function_name,
        "cases": [{"id": case_id, "inputs": inputs} for case_id, inputs in cases],
        "time_limit_ms": time_ms,
    }).encode()


def _reject_constant(name: str) -> None:
    raise MalformedOutput(f"non-standard JSON constant {name}")


def parse_result_document(stdout: bytes, nonce: str, case_ids: list[str],
                          program: bool = False, mac_key: str | None = None) -> dict[str, Any] | None:
    """Return the validated harness document, None if absent; raise MalformedOutput.

    `program` checks it against the program harness's contract: no load_error, and each
    case's `actual` is the program's stdout text. With `mac_key` the body must be followed by
    its HMAC under that key (both harnesses' frame), so knowing the nonce is not enough.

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
        raise MalformedOutput("result document has no end marker")
    body = stdout[body_start:stop]
    if mac_key is not None:
        body = _verified_body(body, mac_key)
    try:
        doc = json.loads(body, parse_constant=_reject_constant)
    except (ValueError, RecursionError) as exc:  # JSONDecodeError, int digit limit, nesting depth
        raise MalformedOutput(f"result document is not valid JSON: {type(exc).__name__}") from None
    _validate_document(doc, case_ids, program)
    return doc


def _verified_body(framed: bytes, mac_key: str) -> bytes:
    """The body of a MAC-carrying frame; raises MalformedOutput unless the MAC is right."""
    body, _, mac = framed.strip(b"\n").rpartition(b"\n")
    try:
        expected = program_harness.frame_mac(body.decode(), mac_key)
        valid = hmac.compare_digest(expected.encode(), mac)
    except UnicodeDecodeError:
        valid = False
    if not valid:
        raise MalformedOutput("result document is not authenticated")
    return body


def _validate_document(doc: Any, case_ids: list[str], program: bool = False) -> None:
    statuses = PROGRAM_HARNESS_STATUSES if program else HARNESS_STATUSES
    if not isinstance(doc, dict) or set(doc) != DOC_FIELDS or doc["status"] not in statuses:
        raise MalformedOutput("result document has an unexpected shape")
    if not _optional_text(doc["error"]) or not _optional_text(doc["error_type"]) or not isinstance(doc["cases"], list):
        raise MalformedOutput("result document has fields of the wrong type")
    if doc["status"] == "harness_error":
        return
    if [c.get("id") if isinstance(c, dict) else None for c in doc["cases"]] != case_ids:
        raise MalformedOutput("result document case ids do not match the request")
    for case in doc["cases"]:
        if set(case) != CASE_FIELDS or case["status"] not in CASE_STATUSES:
            raise MalformedOutput("result case has an unexpected shape")
        if not (isinstance(case["stdout"], str) and _is_text(case["stdout"]) and _optional_text(case["error"])
                and _optional_text(case["error_type"]) and type(case["runtime_ms"]) is int
                and case["runtime_ms"] >= 0 and _is_sendable_json(case["actual"])):
            raise MalformedOutput("result case has fields of the wrong type")
        # A program case that ran has its stdout text as `actual`; one that did not has none.
        ran_ok = case["status"] == "ok"
        if program and not (isinstance(case["actual"], str) if ran_ok else case["actual"] is None):
            raise MalformedOutput("result case has fields of the wrong type")
    _validate_status_pattern(doc["status"], [case["status"] for case in doc["cases"]])


def _validate_status_pattern(doc_status: str, statuses: list[str]) -> None:
    """Refuse case statuses the harness cannot write, which only a forged document holds.

    The harness runs cases in order and stops early only on a case that fails (time or output
    limit), so `not_run` is either every case (nothing was called) or a suffix after an error.
    """
    ran = [s for s in statuses if s != "not_run"]
    if doc_status != "ok":
        if ran:
            raise MalformedOutput(f"a {doc_status} document reports case results")
        return
    if not ran or "not_run" in statuses[: len(ran)]:
        raise MalformedOutput("result document skips a case and runs a later one, or runs none")
    if len(ran) < len(statuses) and ran[-1] != "error":
        raise MalformedOutput("result document stops after a case that did not fail")


def _is_text(value: str) -> bool:
    """Encodable as UTF-8: a lone surrogate survives JSON but would fail the response."""
    try:
        value.encode("utf-8")
    except UnicodeEncodeError:
        return False
    return True


def _optional_text(value: Any) -> bool:
    return value is None or (isinstance(value, str) and _is_text(value))


def _is_sendable_json(value: Any) -> bool:
    """JSON-native and safe to send back: finite floats, encodable strings and dict keys, and at
    most MAX_JSON_DEPTH levels of nesting (far deeper trips pydantic's recursion guard).
    Iterative, so any depth is safe to check."""
    stack: list[tuple[Any, int]] = [(value, 0)]
    while stack:
        item, depth = stack.pop()
        if isinstance(item, float):
            if not math.isfinite(item):
                return False
        elif isinstance(item, str):
            if not _is_text(item):
                return False
        elif isinstance(item, (list, dict)):
            if depth >= MAX_JSON_DEPTH:
                return False
            if isinstance(item, dict):
                if not all(isinstance(k, str) and _is_text(k) for k in item):
                    return False
                stack.extend((v, depth + 1) for v in item.values())
            else:
                stack.extend((v, depth + 1) for v in item)
        elif not (item is None or isinstance(item, (bool, int))):
            return False
    return True


def _has_nonfinite(value: Any) -> bool:
    stack = [value]
    while stack:
        item = stack.pop()
        if isinstance(item, dict):
            if NONFINITE_KEY in item:
                return True
            stack.extend(item.values())
        elif isinstance(item, list):
            stack.extend(item)
    return False


def backstop_seconds(run_ms: int, settings: Settings) -> float:
    """When a harness exits on its own: a little after the service would have killed the run."""
    return (run_ms + settings.startup_grace_ms) / 1000 + BACKSTOP_EXTRA_S


def run_in_sandbox(sandbox: Sandbox, code: str, function_name: str,
                   cases: list[tuple[str, dict[str, Any]]], limits: RunLimits, backstop_s: float) -> RunOutcome:
    nonce, key = secrets.token_hex(16), secrets.token_hex(32)
    payload = build_sandbox_payload(code, function_name, cases, limits.time_ms, nonce, key, backstop_s)
    result = sandbox.run(payload, limits)
    if result.infra_error:
        return RunOutcome("infra", result, detail=result.infra_error)
    try:
        doc = parse_result_document(result.stdout, nonce, [case_id for case_id, _ in cases], mac_key=key)
    except MalformedOutput as exc:
        return RunOutcome("malformed", result, detail=str(exc))
    if doc is None:
        return RunOutcome("exited", result, detail=f"exit code {result.exit_code}")
    if doc["status"] == "harness_error":
        return _harness_error(result, doc)
    for case in doc["cases"]:
        _bound_case(case, limits)
    return RunOutcome("completed", result, doc)


def _harness_error(result: SandboxResult, doc: dict[str, Any]) -> RunOutcome:
    if doc["error_type"] == program_harness.SANDBOX_INIT_ERROR:
        # Authenticated by the MAC and written before any user code ran: a host misconfiguration.
        return RunOutcome("infra", result, detail=doc["error"])
    return RunOutcome("malformed", result, detail=f"harness error: {doc['error']}")


def _bound_case(case: dict[str, Any], limits: RunLimits) -> None:
    """Re-apply the caps the harness should have applied.

    A case's runtime is the harness's measurement, which only the sandbox makes trustworthy
    (local-unsafe isolates nothing), so it is capped at the time limit; the run's total is
    capped at the measured wall time in _grade.
    """
    case["runtime_ms"] = min(case["runtime_ms"], limits.time_ms)
    case["stdout"] = _truncate(case["stdout"], TEXT_LIMIT)
    if case["error"] is not None:
        case["error"] = _truncate(case["error"], TEXT_LIMIT)
    if case["actual"] is not None and len(json.dumps(case["actual"])) > ACTUAL_LIMIT_BYTES:
        case.update(status="error", actual=None, error_type=harness.OUTPUT_LIMIT_ERROR,
                    error=f"{harness.OUTPUT_LIMIT_ERROR}: return value larger than {ACTUAL_LIMIT_BYTES} bytes")


def execute(request: ExecuteRequest, sandbox: Sandbox, settings: Settings) -> ExecuteResponse:
    """Judge one request. Never raises: an unexpected failure is a logged internal_error."""
    try:
        if isinstance(request, ProgramExecuteRequest):
            return _execute_program(request, sandbox, settings)
        return _execute(request, sandbox, settings)
    except Exception:  # noqa: BLE001 - the caller must always get a verdict
        log.exception("execute failed unexpectedly")
        if isinstance(request, ProgramExecuteRequest):
            return _program_response(request, "internal_error", None, INTERNAL_ERROR, 0)
        given = {c.id: c.expected for c in request.cases if c.has_expected}
        return _response(request, given, "internal_error", None, INTERNAL_ERROR, 0)


def _execute(request: FunctionExecuteRequest, sandbox: Sandbox, settings: Settings) -> ExecuteResponse:
    limits = clamp_limits(request, settings)
    backstop_s = backstop_seconds(limits.time_ms, settings)
    expected: dict[str, Any] = {c.id: c.expected for c in request.cases if c.has_expected}

    missing = [(c.id, c.inputs) for c in request.cases if not c.has_expected]
    if missing:
        assert request.reference_code is not None  # guaranteed by request validation
        reference = run_in_sandbox(sandbox, request.reference_code, request.function_name, missing, limits,
                                   backstop_s)
        problem = _reference_problem(reference)
        if problem:
            # Details stay in the log: they can quote the hidden reference source.
            log.error("reference solution failed: %s; stderr: %s", problem, reference.stderr)
            return _response(request, expected, "internal_error", None, REFERENCE_FAILED, reference.result.wall_ms)
        for case in reference.doc["cases"]:  # type: ignore[index]
            expected[case["id"]] = case["actual"]

    user_cases = [(c.id, c.inputs) for c in request.cases]
    outcome = run_in_sandbox(sandbox, request.code, request.function_name, user_cases, limits, backstop_s)
    response = _grade(request, expected, outcome, limits)
    log.info("execute verdict=%s passed=%d total=%d runtime_ms=%d",
             response.verdict, response.passed, response.total, response.runtime_ms)
    return response


def _reference_problem(outcome: RunOutcome) -> str | None:
    if outcome.kind != "completed":
        return f"{outcome.kind}: {outcome.detail or _kill_reason(outcome.result)}"
    doc = outcome.doc or {}
    if doc["status"] != "ok":
        return f"{doc['status']}: {doc['error']}"
    for case in doc["cases"]:
        if case["status"] != "ok":
            return f"case {case['id']}: {case['error'] or case['status']}"
        if _has_nonfinite(case["actual"]):
            return f"case {case['id']}: non-finite output"
    return None


def _kill_reason(result: SandboxResult) -> str:
    if result.timed_out:
        return "time limit exceeded"
    if result.oom_killed:
        return "memory limit exceeded"
    return "no result"


def _grade(request: FunctionExecuteRequest, expected: dict[str, Any], outcome: RunOutcome,
           limits: RunLimits) -> ExecuteResponse:
    result, doc = outcome.result, outcome.doc
    if outcome.kind == "infra":
        log.error("sandbox failure: %s; stderr: %s", outcome.detail, outcome.stderr)
        return _response(request, expected, "internal_error", None, INTERNAL_ERROR, result.wall_ms)

    killed = result.timed_out or result.oom_killed
    notes = []
    if outcome.kind == "exited" and not killed:
        notes.append(f"the program exited ({outcome.detail}) before reporting results")
    elif outcome.kind == "malformed" and not killed:
        # Expected when user code tampers with the harness; a harness bug would
        # look the same, so leave operators a trace.
        log.warning("user run produced a malformed result document: %s", outcome.detail)
        notes.append("the program corrupted its result report")
    if doc and doc["status"] != "ok":
        notes.append(doc["error"] or "")
    stderr = "\n".join(filter(None, [*notes, _user_visible_stderr(doc, outcome.stderr)]))

    harness_cases = doc["cases"] if doc and doc["status"] == "ok" else None
    # Per-case runtimes are the harness's word; their sum never exceeds what the service measured.
    runtime_ms = min(sum(c["runtime_ms"] for c in harness_cases), result.wall_ms) if harness_cases else result.wall_ms
    verdict = _verdict(outcome, harness_cases, limits.time_ms)
    return _response(request, expected, verdict, harness_cases, stderr, runtime_ms)


def _user_visible_stderr(doc: dict[str, Any] | None, raw: str) -> str:
    """The process's own stderr, only when the run stopped before any case was called.

    Once a case has run, code can copy its inputs to the real stderr (sys.__stderr__,
    os.write to fd 1 or 2, output before os._exit). Without a document we cannot tell
    whether a case ran, so that is withheld too.

    Best effort only: user code can read every input of its sandbox even at import time and
    can forge the document this decision rests on. A caller hiding some inputs must never show
    any text from a run that held them.
    """
    if doc is not None and doc["status"] in ("compile_error", "load_error"):
        return raw
    if raw:
        log.info("user run stderr withheld from the response: %s", _truncate(raw, TEXT_LIMIT))
    return ""


def _verdict(outcome: RunOutcome, harness_cases: list[dict[str, Any]] | None, time_limit_ms: int) -> Verdict | None:
    """The verdict decided by how the run ended, or None to decide from the comparisons.

    time_limit_exceeded needs the service to have killed the run, or a harness time-limit
    report backed by a measured wall time of at least the limit: user code can raise the
    harness's TimeLimit or forge the error type, but cannot fake the clock the service reads.
    """
    doc, result = outcome.doc, outcome.result
    error_types = {c["error_type"] for c in harness_cases or []}
    if doc and doc["status"] == "load_error":
        error_types.add(doc["error_type"])
    if doc and doc["status"] == "compile_error":
        return "compile_error"
    time_spent = result.wall_ms >= time_limit_ms
    if result.timed_out or (harness.TIME_LIMIT_ERROR in error_types and time_spent):
        return "time_limit_exceeded"
    if result.oom_killed or "MemoryError" in error_types:
        return "memory_limit_exceeded"
    if outcome.kind != "completed" or doc["status"] == "load_error":  # type: ignore[index]
        return "runtime_error"
    if any(c["status"] != "ok" for c in harness_cases or []):
        return "runtime_error"
    return None


def _response(request: FunctionExecuteRequest, expected: dict[str, Any], verdict: Verdict | None,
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
            actual=ran["actual"] if ran else None,
            expected=expected.get(case.id),
            stdout=ran["stdout"] if ran else "",
            error=ran["error"] if ran else None,
            runtime_ms=ran["runtime_ms"] if ran else 0,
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
        stderr=_truncate(stderr, TEXT_LIMIT),
    )


def _truncate(text: str, limit: int) -> str:
    data = text.encode("utf-8", "replace")
    if len(data) <= limit:
        return data.decode("utf-8", "ignore")  # unencodable characters (lone surrogates) replaced
    return data[:limit].decode("utf-8", "ignore") + TRUNCATION_NOTE


# --- Program problems ------------------------------------------------------------------------


@dataclass(frozen=True)
class ProgramPlan:
    """A program request's limits after clamping: per case, for the whole run, and the sandbox's."""
    case_time_ms: int
    case_memory_mb: int
    total_time_ms: int
    run: RunLimits


def plan_program(request: ProgramExecuteRequest, settings: Settings) -> ProgramPlan:
    """Clamp the per-case limits to the service maximums and size the run around them.

    The cases share one time budget, capped at JUDGE_MAX_TIME_MS and PROGRAM_MAX_TOTAL_MS, so a request with many
    cases cannot hold a sandbox slot for long. The sandbox's own deadline adds process
    start-up per case and, for C++, the compile step; its memory adds room for the harness
    and, for C++, the compiler. The program itself is held to the per-case memory limit.
    """
    native = request.language == "cpp"
    case_time_ms = min(request.limits.time_ms, settings.max_time_ms)
    case_memory_mb = max(MIN_MEMORY_MB, min(request.limits.memory_mb, settings.max_memory_mb))
    total_time_ms = min(case_time_ms * len(request.cases), settings.max_time_ms, PROGRAM_MAX_TOTAL_MS)
    run_ms = total_time_ms + PROGRAM_CASE_OVERHEAD_MS * len(request.cases) + (COMPILE_BUDGET_MS if native else 0)
    memory_mb = max(case_memory_mb + HARNESS_MEMORY_MB, COMPILE_MEMORY_MB if native else 0)
    return ProgramPlan(case_time_ms, case_memory_mb, total_time_ms,
                       RunLimits(time_ms=run_ms, memory_mb=memory_mb, harness="program", native=native))


def build_program_payload(request: ProgramExecuteRequest, plan: ProgramPlan, nonce: str, key: str,
                          backstop_s: float) -> bytes:
    """The only bytes that enter a program sandbox: code, language, case ids and stdin, limits,
    the nonce, and the report's MAC key (which only the harness reads)."""
    return json.dumps({
        "nonce": nonce,
        "key": key,
        "backstop_s": backstop_s,
        "language": request.language,
        "code": request.code,
        "cases": [{"id": case.id, "stdin": case.stdin} for case in request.cases],
        "case_time_ms": plan.case_time_ms,
        "case_memory_mb": plan.case_memory_mb,
        "total_time_ms": plan.total_time_ms,
    }).encode()


def _execute_program(request: ProgramExecuteRequest, sandbox: Sandbox, settings: Settings) -> ExecuteResponse:
    plan = plan_program(request, settings)
    nonce, key = secrets.token_hex(16), secrets.token_hex(32)
    backstop_s = backstop_seconds(plan.run.time_ms, settings)
    result = sandbox.run(build_program_payload(request, plan, nonce, key, backstop_s), plan.run)
    outcome = _program_outcome(result, nonce, key, [case.id for case in request.cases], plan)
    response = _grade_program(request, outcome, plan)
    log.info("execute kind=program language=%s verdict=%s passed=%d total=%d runtime_ms=%d", request.language,
             response.verdict, response.passed, response.total, response.runtime_ms)
    return response


def _program_outcome(result: SandboxResult, nonce: str, key: str, case_ids: list[str],
                     plan: ProgramPlan) -> RunOutcome:
    if result.infra_error:
        return RunOutcome("infra", result, detail=result.infra_error)
    try:
        doc = parse_result_document(result.stdout, nonce, case_ids, program=True, mac_key=key)
    except MalformedOutput as exc:
        return RunOutcome("malformed", result, detail=str(exc))
    if doc is None:
        return RunOutcome("exited", result, detail=f"exit code {result.exit_code}")
    if doc["status"] == "harness_error":
        return _harness_error(result, doc)
    for case in doc["cases"]:
        _bound_program_case(case, plan.case_time_ms)
    return RunOutcome("completed", result, doc)


def _bound_program_case(case: dict[str, Any], case_time_ms: int) -> None:
    """Re-apply the caps the harness should have applied (the document is untrusted)."""
    case["runtime_ms"] = min(case["runtime_ms"], case_time_ms)
    case["stdout"] = _truncate(case["stdout"], TEXT_LIMIT)
    if case["error"] is not None:
        case["error"] = _truncate(case["error"], TEXT_LIMIT)
    limit = program_harness.CASE_OUTPUT_LIMIT
    if case["actual"] is not None and len(case["actual"].encode("utf-8")) > limit:
        case.update(status="error", actual=None, error_type=program_harness.OUTPUT_LIMIT_ERROR,
                    error=f"{program_harness.OUTPUT_LIMIT_ERROR}: output is larger than {limit} bytes")


def _grade_program(request: ProgramExecuteRequest, outcome: RunOutcome, plan: ProgramPlan) -> ExecuteResponse:
    result, doc = outcome.result, outcome.doc
    if outcome.kind == "infra":
        log.error("sandbox failure: %s; stderr: %s", outcome.detail, outcome.stderr)
        return _program_response(request, "internal_error", None, INTERNAL_ERROR, result.wall_ms)
    if outcome.stderr:
        # The harness's own stderr; the program's stderr travels per case in the document.
        log.info("program run stderr withheld from the response: %s", _truncate(outcome.stderr, TEXT_LIMIT))

    killed = result.timed_out or result.oom_killed
    notes = []
    if outcome.kind == "exited" and not killed:
        notes.append(f"the program run ended ({outcome.detail}) before reporting results")
    elif outcome.kind == "malformed" and not killed:
        log.warning("program run produced a malformed result document: %s", outcome.detail)
        notes.append("the program run produced a corrupt result report")
    if doc and doc["status"] == "compile_error":
        notes.append(doc["error"] or "")

    harness_cases = doc["cases"] if doc and doc["status"] == "ok" else None
    runtime_ms = min(sum(c["runtime_ms"] for c in harness_cases), result.wall_ms) if harness_cases else result.wall_ms
    verdict = _verdict(outcome, harness_cases, plan.case_time_ms)
    return _program_response(request, verdict, harness_cases, "\n".join(filter(None, notes)), runtime_ms)


def _program_response(request: ProgramExecuteRequest, verdict: Verdict | None,
                      harness_cases: list[dict[str, Any]] | None, stderr: str, runtime_ms: int) -> ExecuteResponse:
    by_id = {c["id"]: c for c in harness_cases or []}
    cases = []
    for case in request.cases:
        ran = by_id.get(case.id)
        status = "not_run"
        if ran and ran["status"] == "ok":
            matched = outputs_match(ran["actual"], case.expected_stdout, request.checker,
                                    request.tolerance.rtol, request.tolerance.atol)
            status = "passed" if matched else "failed"
        elif ran and ran["status"] == "error":
            status = "error"
        cases.append(CaseResult(
            id=case.id,
            status=status,
            actual=ran["actual"] if ran else None,
            expected=case.expected_stdout,
            stdout=ran["stdout"] if ran else "",
            error=ran["error"] if ran else None,
            runtime_ms=ran["runtime_ms"] if ran else 0,
        ))
    passed = sum(c.status == "passed" for c in cases)
    if verdict is None:
        verdict = "accepted" if passed == len(cases) else "wrong_answer"
    return ExecuteResponse(verdict=verdict, passed=passed, total=len(cases), runtime_ms=runtime_ms, cases=cases,
                           stderr=_truncate(stderr, TEXT_LIMIT))
