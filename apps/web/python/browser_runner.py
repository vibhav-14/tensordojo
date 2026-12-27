"""Runs a function problem's code in the learner's browser, inside Pyodide.

The judge's own files do the work: harness.py compiles, loads, captures output and reports
errors, compare.py decides what matches. So a practice run ends like a run on the judge. What the
judge gets from separate processes (a clock the code cannot stop, a clean start, isolation) comes
from the page instead: it runs each attempt in a Web Worker of its own and ends that when time is
up (components/workspace/runner). Nothing here defends against the code it runs: the learner's
code can only spoil the learner's own result, which is stored as not verified.
"""

from __future__ import annotations

import io
import json
import sys
from typing import Any

import compare
import harness
import numpy as np

# The judge refuses larger return values too (apps/judge/judge/executor.py).
ACTUAL_LIMIT_BYTES = 256 * 1024


class _Solution:
    """One loaded solution, answering cases as the judge's worker does."""

    def __init__(self) -> None:
        self.function: Any = None
        self.output = harness.CappedWriter()  # what loading prints is shown with the first case

    def load(self, code: str, function_name: str) -> dict[str, Any]:
        compiled, problem = harness._compile(code)
        if problem is not None:
            return {"status": "compile_error", "error": problem["error"], "error_type": problem["error_type"]}
        try:
            namespace = self._captured(lambda: harness._load(compiled, code))
        except BaseException as exc:  # noqa: BLE001 - user code may raise anything
            return {"status": "load_error", **harness._error_fields(exc)}
        function = namespace.get(function_name)
        if not callable(function):
            state = "is not defined" if function is None else "is not callable"
            return {"status": "compile_error", "error_type": "NameError",
                    "error": f"NameError: function '{function_name}' {state}"}
        self.function = function
        return {"status": "ok", "error": None, "error_type": None}

    def call(self, inputs: dict[str, Any]) -> dict[str, Any]:
        """The case result the judge's harness would report, `status` "ok" or "error"."""
        try:
            actual = self._captured(lambda: harness.to_jsonable(self.function(**inputs)))
            size = len(harness.encode(actual))  # e.g. ints past the digit limit fail here
            reply = {"status": "ok", "actual": actual}
            if size > ACTUAL_LIMIT_BYTES and len(json.dumps(actual)) > ACTUAL_LIMIT_BYTES:
                reply = {"status": "error", "error_type": harness.OUTPUT_LIMIT_ERROR,
                         "error": f"{harness.OUTPUT_LIMIT_ERROR}: return value larger than {ACTUAL_LIMIT_BYTES} bytes"}
        except BaseException as exc:  # noqa: BLE001 - user code may raise anything
            reply = {"status": "error", **harness._error_fields(exc)}
        reply.update(kind="result", stdout=self.output.getvalue())
        self.output = harness.CappedWriter()
        result = harness._checked_result("", reply, 0)
        assert result is not None  # this file wrote the reply
        return result

    def _captured(self, action: Any) -> Any:
        """Run `action` with its prints going to `self.output` and nothing to read on stdin."""
        kept = sys.stdin, sys.stdout, sys.stderr
        sys.stdin, sys.stdout, sys.stderr = io.StringIO(""), self.output, self.output
        try:
            return action()
        finally:
            sys.stdin, sys.stdout, sys.stderr = kept


_solution = _Solution()


def reference(code: str, function_name: str, inputs_json: str) -> str:
    """The reference solution's answers for the learner's own inputs, or `null` if it fails on
    one of them (the inputs do not fit the problem). Each answer is JSON text for run_case, since
    JavaScript would round its large integers."""
    solution = _Solution()
    if solution.load(code, function_name)["status"] != "ok":
        return "null"
    answers = []
    for inputs in json.loads(inputs_json):
        result = solution.call(inputs)
        if result["status"] != "ok" or _has_nonfinite(result["actual"]):
            return "null"
        answers.append(harness.encode(result["actual"]))
    return harness.encode(answers)


def _has_nonfinite(value: Any) -> bool:
    if isinstance(value, dict):
        return compare.NONFINITE_KEY in value or any(map(_has_nonfinite, value.values()))
    return isinstance(value, list) and any(map(_has_nonfinite, value))


def load(code: str, function_name: str) -> str:
    global _solution
    _solution = _Solution()
    return harness.encode(_solution.load(code, function_name))


def run_case(inputs_json: str, expected_json: str, rtol: float, atol: float) -> str:
    result = _solution.call(json.loads(inputs_json))
    if result["status"] == "ok":
        with np.errstate(all="ignore"):  # the code may have asked NumPy to raise
            matched = compare.values_match(result["actual"], json.loads(expected_json), rtol, atol)
        result["status"] = "passed" if matched else "failed"
    return harness.encode(result)
