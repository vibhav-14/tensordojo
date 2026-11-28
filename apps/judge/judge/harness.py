"""Sandbox harness: runs inside the runner container, never in the service.

Reads one JSON payload from stdin, loads the user's code, calls the named
function once per case with keyword arguments, and writes a single result
document to the real stdout between nonce-framed markers.

The payload holds only the user code, the function name, case ids and inputs,
the time budget and the nonce. Expected values never reach this process and
comparison happens in the service, so tampering cannot make a wrong value pass.
Everything else in the document is the user's word: code can read the payload
(every case's inputs, the nonce) from this process's memory, patch these
functions or forge the whole document, choosing the return values, per-case
runtimes, statuses and error types and the document status. The service bounds
or checks each of those, and callers must treat them as untrusted.

Standard library plus numpy only: the runner image installs nothing else.
"""

from __future__ import annotations

import builtins
import io
import linecache
import math
import os
import signal
import sys
import time
import traceback
from json import dumps as _json_dumps
from json import loads as _json_loads
from typing import Any

SOLUTION_FILENAME = "<solution>"
CASE_OUTPUT_LIMIT = 10 * 1024
TOTAL_OUTPUT_LIMIT = 1024 * 1024
ERROR_TEXT_LIMIT = 10 * 1024
TRUNCATION_NOTE = "\n[output truncated]"
TIME_LIMIT_ERROR = "TimeLimitExceeded"
OUTPUT_LIMIT_ERROR = "OutputLimitExceeded"
# Re-fire interval after the budget runs out, so code that swallows one
# TimeLimit with `except BaseException` is interrupted again.
TIMER_REPEAT_S = 0.05

_HARNESS_PID = os.getpid()


def begin_marker(nonce: str) -> str:
    return f"<<<TENSORDOJO-RESULT {nonce}>>>"


def end_marker(nonce: str) -> str:
    return f"<<<TENSORDOJO-END {nonce}>>>"


class TimeLimit(BaseException):
    """Raised inside user code when the run's time budget is spent."""


class CappedWriter(io.TextIOBase):
    """A text stream that keeps the first `limit` characters and counts the rest."""

    def __init__(self, limit: int = CASE_OUTPUT_LIMIT) -> None:
        super().__init__()
        self._parts: list[str] = []
        self._size = 0
        self._limit = limit
        self.truncated = False

    def writable(self) -> bool:
        return True

    def write(self, text: str) -> int:
        if not isinstance(text, str):
            raise TypeError(f"write() argument must be str, not {type(text).__name__}")
        room = self._limit - self._size
        if room > 0:
            kept = text[:room]
            self._parts.append(kept)
            self._size += len(kept)
        if len(text) > max(room, 0):
            self.truncated = True
        return len(text)

    def getvalue(self) -> str:
        text = "".join(self._parts)
        text = text.encode("utf-8", "replace")[: self._limit].decode("utf-8", "ignore")
        return text + TRUNCATION_NOTE if self.truncated else text


def to_jsonable(value: Any) -> Any:
    """Convert a return value to plain JSON; raise TypeError if it has no JSON form.

    Non-finite floats become {"$float": "nan" | "inf" | "-inf"} so the document
    stays valid JSON and the service can treat them as never matching.
    """
    if value is None or isinstance(value, (bool, str)):
        return value
    if isinstance(value, int):
        return int(value)
    if isinstance(value, float):
        if math.isfinite(value):
            return float(value)
        return {"$float": "nan" if math.isnan(value) else ("inf" if value > 0 else "-inf")}
    if isinstance(value, (list, tuple)):
        return [to_jsonable(item) for item in value]
    if isinstance(value, dict):
        out = {}
        for key, item in value.items():
            if not isinstance(key, str):
                raise TypeError(f"dict keys must be strings, got {type(key).__name__}")
            out[key] = to_jsonable(item)
        return out
    numpy = sys.modules.get("numpy")
    if numpy is not None:
        if isinstance(value, numpy.ndarray):
            if value.dtype.kind not in "biuf":
                raise TypeError(f"numpy arrays of dtype {value.dtype} are not supported")
            return to_jsonable(value.tolist())
        if isinstance(value, numpy.generic) and value.dtype.kind in "biuf":
            return to_jsonable(value.item())
    raise TypeError(f"return value of type {type(value).__name__} is not JSON-serializable")


def format_error(exc: BaseException) -> str:
    """Exception type and message plus only the traceback frames from user code."""
    frames = [f for f in traceback.extract_tb(exc.__traceback__) if f.filename == SOLUTION_FILENAME]
    head = "Traceback (most recent call last):\n" + "".join(traceback.format_list(frames)) if frames else ""
    text = head + "".join(traceback.format_exception_only(type(exc), exc))
    # A message can hold lone surrogates, which the service refuses; replace them, keep the rest.
    return text.encode("utf-8", "replace").decode("utf-8")[:ERROR_TEXT_LIMIT]


class _Timer:
    """Raises TimeLimit in the main thread once the budget is spent (POSIX only)."""

    def __init__(self, budget_s: float) -> None:
        self._budget_s = budget_s
        self._armed = False
        self._supported = hasattr(signal, "setitimer") and hasattr(signal, "SIGALRM")

    def _on_alarm(self, _signum: int, _frame: Any) -> None:
        if self._armed:
            raise TimeLimit()

    def arm(self) -> None:
        if not self._supported:
            return
        self._armed = True
        signal.signal(signal.SIGALRM, self._on_alarm)
        signal.setitimer(signal.ITIMER_REAL, max(self._budget_s, 1e-3), TIMER_REPEAT_S)

    def disarm(self) -> None:
        self._armed = False
        if self._supported:
            signal.setitimer(signal.ITIMER_REAL, 0, 0)


def _case_result(case_id: str, status: str, **fields: Any) -> dict[str, Any]:
    result = {"id": case_id, "status": status, "actual": None, "stdout": "",
              "error": None, "error_type": None, "runtime_ms": 0}
    result.update(fields)
    return result


def _error_fields(exc: BaseException) -> dict[str, Any]:
    error_type = TIME_LIMIT_ERROR if isinstance(exc, TimeLimit) else type(exc).__name__
    error = f"{TIME_LIMIT_ERROR}: time limit exceeded" if isinstance(exc, TimeLimit) else format_error(exc)
    return {"error": error, "error_type": error_type}


def _load(compiled: Any, code: str) -> dict[str, Any]:
    """Execute the compiled user module and return its namespace."""
    linecache.cache[SOLUTION_FILENAME] = (len(code), None, code.splitlines(True), SOLUTION_FILENAME)
    namespace: dict[str, Any] = {"__name__": "solution", "__builtins__": builtins}
    exec(compiled, namespace)
    return namespace


def run_payload(payload: dict[str, Any]) -> dict[str, Any]:
    """Run every case of one payload and return the result document."""
    cases = payload["cases"]
    function_name = payload["function_name"]
    not_run = [_case_result(c["id"], "not_run") for c in cases]
    timer = _Timer(payload["time_limit_ms"] / 1000)
    saved_streams = sys.stdout, sys.stderr, sys.stdin

    try:
        compiled = compile(payload["code"], SOLUTION_FILENAME, "exec")
    except (SyntaxError, ValueError) as exc:
        return {"status": "compile_error", "error": format_error(exc),
                "error_type": type(exc).__name__, "cases": not_run}

    results: list[dict[str, Any]] = []
    load_output = CappedWriter()
    current_id: str | None = None
    current_start = 0.0
    current_output = load_output
    total_size = 0
    try:
        sys.stdin = io.StringIO("")
        sys.stdout = sys.stderr = load_output
        timer.arm()
        try:
            namespace = _load(compiled, payload["code"])
        except TimeLimit:
            raise
        except BaseException as exc:  # noqa: BLE001 - user code may raise anything
            timer.disarm()
            return {"status": "load_error", **_error_fields(exc), "cases": not_run}
        function = namespace.get(function_name)
        if function is None or not callable(function):
            timer.disarm()
            problem = "is not defined" if function is None else "is not callable"
            return {"status": "compile_error", "error": f"NameError: function '{function_name}' {problem}",
                    "error_type": "NameError", "cases": not_run}

        for index, case in enumerate(cases):
            current_id = case["id"]
            current_output = load_output if index == 0 else CappedWriter()
            sys.stdout = sys.stderr = current_output
            current_start = time.perf_counter()
            try:
                value = function(**case["inputs"])
                runtime_ms = _elapsed_ms(current_start)
                actual = to_jsonable(value)
                encode(actual)  # e.g. ints past the digit limit fail here, as this case's error
                result = _case_result(current_id, "ok", actual=actual, runtime_ms=runtime_ms)
            except TimeLimit:
                raise
            except BaseException as exc:  # noqa: BLE001 - user code may raise anything
                result = _case_result(current_id, "error", runtime_ms=_elapsed_ms(current_start),
                                      **_error_fields(exc))
            if os.getpid() != _HARNESS_PID:
                os._exit(0)  # a fork() child of user code must never report
            result["stdout"] = current_output.getvalue()
            total_size += len(encode(result))
            if total_size > TOTAL_OUTPUT_LIMIT:
                result = _case_result(current_id, "error", stdout=result["stdout"][:CASE_OUTPUT_LIMIT],
                                      runtime_ms=result["runtime_ms"], error_type=OUTPUT_LIMIT_ERROR,
                                      error=f"{OUTPUT_LIMIT_ERROR}: results exceed {TOTAL_OUTPUT_LIMIT} bytes")
                results.append(result)
                break
            results.append(result)
            current_id = None
        timer.disarm()
    except TimeLimit as exc:
        timer.disarm()
        if current_id is None:
            return {"status": "load_error", **_error_fields(exc), "cases": not_run}
        results.append(_case_result(current_id, "error", stdout=current_output.getvalue(),
                                    runtime_ms=_elapsed_ms(current_start), **_error_fields(exc)))
    finally:
        timer.disarm()
        sys.stdout, sys.stderr, sys.stdin = saved_streams

    done = {r["id"] for r in results}
    results.extend(r for r in not_run if r["id"] not in done)
    return {"status": "ok", "error": None, "error_type": None, "cases": results}


def _elapsed_ms(start: float) -> int:
    return int((time.perf_counter() - start) * 1000)


def encode(value: Any) -> str:
    """JSON text exactly as framed, so the output budget counts what is sent.

    "<" only occurs inside JSON strings, so escaping it keeps the text valid
    JSON and guarantees no marker text (e.g. echoed user stdout) appears in it.
    Bound json functions are used, so user code replacing json.dumps cannot
    break the report.
    """
    return _json_dumps(value, allow_nan=False).replace("<", "\\u003c")


def frame(doc: dict[str, Any], nonce: str) -> bytes:
    body = encode(doc)
    return f"\n{begin_marker(nonce)}\n{body}\n{end_marker(nonce)}\n".encode()


def _write_all(fd: int, data: bytes) -> None:
    view = memoryview(data)
    while view:
        written = os.write(fd, view)
        view = view[written:]


def main() -> None:
    payload = _json_loads(sys.stdin.buffer.read())
    nonce = payload["nonce"]
    # Keep the real stdout private and point fd 1 at stderr, so writes that
    # bypass sys.stdout (os.write, C extensions) cannot land in the result stream.
    result_fd = os.dup(1)
    os.dup2(2, 1)
    try:
        doc = run_payload(payload)
    except BaseException as exc:  # noqa: BLE001 - report harness faults, never hang
        doc = {"status": "harness_error", "error": repr(exc)[:ERROR_TEXT_LIMIT], "error_type": type(exc).__name__,
               "cases": []}
    if os.getpid() != _HARNESS_PID:
        os._exit(0)
    _write_all(result_fd, frame(doc, nonce))
    # Skip atexit hooks and stop any threads user code left running.
    os._exit(0)


if __name__ == "__main__":
    main()
