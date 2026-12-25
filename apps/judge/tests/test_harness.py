"""The harness run in-process: result shape, conversion and error reporting."""

import json
import sys

import numpy as np
import pytest

from judge.executor import MalformedOutput, parse_result_document
from judge.harness import (
    CASE_OUTPUT_LIMIT,
    OUTPUT_LIMIT_ERROR,
    begin_marker,
    end_marker,
    frame,
    run_payload,
    to_jsonable,
)


KEY = "k" * 64


def payload(code, cases, function_name="f", time_limit_ms=10_000):
    return {"nonce": "n", "code": code, "function_name": function_name,
            "cases": cases, "time_limit_ms": time_limit_ms, "deadline_ms": 30_000}


def one(code, inputs=None, **kw):
    doc = run_payload(payload(code, [{"id": "c1", "inputs": inputs or {}}], **kw))
    return doc, doc["cases"][0]


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (np.array([[1, 2], [3, 4]]), [[1, 2], [3, 4]]),
        (np.float32(0.5), 0.5),
        (np.int64(7), 7),
        (np.bool_(True), True),
        ((1, (2, 3)), [1, [2, 3]]),
        ({"a": np.array([1.5])}, {"a": [1.5]}),
        (float("nan"), {"$float": "nan"}),
        (float("-inf"), {"$float": "-inf"}),
        (np.array([np.inf, 1.0]), [{"$float": "inf"}, 1.0]),
        (None, None),
        ("s", "s"),
    ],
)
def test_to_jsonable_converts_numpy_and_python_values(value, expected):
    # Catches: a correct numpy answer failing to serialize, or NaN producing invalid JSON.
    converted = to_jsonable(value)
    assert converted == expected
    json.dumps(converted, allow_nan=False)


@pytest.mark.parametrize("value", [{1: "a"}, object(), {1, 2}, np.array(["a"]), 1j])
def test_to_jsonable_rejects_values_without_a_json_form(value):
    # Catches: unserializable returns silently coerced into something comparable.
    with pytest.raises(TypeError):
        to_jsonable(value)


def test_runs_each_case_with_keyword_inputs_and_captures_its_output():
    # Catches: inputs passed positionally or prints leaking between cases.
    code = "def f(a, b):\n    print('a is', a)\n    return a - b\n"
    doc = run_payload(payload(code, [{"id": "x", "inputs": {"b": 1, "a": 5}},
                                     {"id": "y", "inputs": {"a": 2, "b": 3}}]))
    assert doc["status"] == "ok"
    assert [(c["id"], c["status"], c["actual"], c["stdout"]) for c in doc["cases"]] == [
        ("x", "ok", 4, "a is 5\n"), ("y", "ok", -1, "a is 2\n")]


def test_stderr_is_captured_with_the_case():
    # Catches: user stderr writes escaping into the harness result stream.
    _, case = one("import sys\ndef f():\n    print('warn', file=sys.stderr)\n    return 1\n")
    assert case["stdout"] == "warn\n"


def test_exception_reports_type_message_and_only_user_frames():
    # Catches: harness internals or container paths leaking into user-visible errors.
    _, case = one("def f():\n    return helper()\ndef helper():\n    raise ValueError('bad shape')\n")
    assert case["status"] == "error"
    assert case["error_type"] == "ValueError"
    assert case["error"].endswith("ValueError: bad shape\n")
    assert 'File "<solution>", line 2, in f' in case["error"]
    assert "raise ValueError('bad shape')" in case["error"]
    assert "harness" not in case["error"]


def test_later_cases_still_run_after_one_raises():
    # Catches: one bad case hiding results for the rest.
    doc = run_payload(payload("def f(x):\n    return 1 / x\n",
                              [{"id": "a", "inputs": {"x": 0}}, {"id": "b", "inputs": {"x": 2}}]))
    assert [c["status"] for c in doc["cases"]] == ["error", "ok"]
    assert doc["cases"][1]["actual"] == 0.5


@pytest.mark.parametrize(
    ("code", "error_start"),
    [
        ("def f(:\n  pass\n", "  File"),
        ("x = 1\n", "NameError: function 'f' is not defined"),
        ("f = 3\n", "NameError: function 'f' is not callable"),
    ],
)
def test_compile_errors(code, error_start):
    # Catches: syntax errors or a missing function reported as runtime errors.
    doc, case = one(code)
    assert doc["status"] == "compile_error"
    assert doc["error"].startswith(error_start)
    assert case["status"] == "not_run"


def test_top_level_exception_is_a_load_error():
    # Catches: an import-time failure crashing the harness instead of being reported.
    doc, case = one("import torch\ndef f():\n    return 1\n")
    assert doc["status"] == "load_error"
    assert doc["error_type"] == "ModuleNotFoundError"
    assert case["status"] == "not_run"


def test_sys_exit_in_a_case_is_a_case_error():
    # Catches: sys.exit() ending the harness before it reports.
    _, case = one("import sys\ndef f():\n    sys.exit(0)\n")
    assert (case["status"], case["error_type"]) == ("error", "SystemExit")


def test_unserializable_return_is_a_case_error():
    # Catches: an unserializable value crashing the whole run.
    _, case = one("def f():\n    return object()\n")
    assert (case["status"], case["error_type"]) == ("error", "TypeError")


def test_case_stdout_is_truncated():
    # Catches: a chatty solution producing an unbounded result document.
    _, case = one("def f():\n    print('x' * 1_000_000)\n    return 1\n")
    assert case["status"] == "ok"
    assert len(case["stdout"].encode()) < CASE_OUTPUT_LIMIT + 100
    assert case["stdout"].endswith("[output truncated]")


def test_total_output_cap_stops_the_run():
    # Catches: huge return values producing a result document the service cannot hold.
    cases = [{"id": f"c{i}", "inputs": {}} for i in range(5)]
    doc = run_payload(payload("def f():\n    return [0.5] * 200_000\n", cases))
    statuses = [c["status"] for c in doc["cases"]]
    assert "error" in statuses and statuses[-1] == "not_run"
    assert any(c["error_type"] == OUTPUT_LIMIT_ERROR for c in doc["cases"])
    assert len(json.dumps(doc)) < 2 * 1024 * 1024


def test_streams_are_restored_after_the_run():
    # Catches: user code leaving sys.stdout replaced for the rest of the process.
    before = sys.stdout, sys.stderr
    one("import sys\ndef f():\n    sys.stdout = None\n    return 1\n")
    assert (sys.stdout, sys.stderr) == before


def test_time_budget_marks_the_running_case_and_skips_the_rest():
    # Catches: an infinite loop in one case hanging the harness. The supervisor's own clock
    # keeps the budget, so this holds on Windows too (it used to rely on SIGALRM).
    cases = [{"id": "a", "inputs": {"n": 0}}, {"id": "b", "inputs": {"n": 1}}, {"id": "c", "inputs": {"n": 0}}]
    code = "def f(n):\n    while n:\n        pass\n    return n\n"
    doc = run_payload(payload(code, cases, time_limit_ms=300))
    assert [c["status"] for c in doc["cases"]] == ["ok", "error", "not_run"]
    assert doc["cases"][1]["error_type"] == "TimeLimitExceeded"


OK_DOC = {"status": "ok", "error": None, "error_type": None, "cases": [
    {"id": "c1", "status": "ok", "actual": 1, "stdout": "", "error": None, "error_type": None, "runtime_ms": 0}]}


def test_frame_is_read_back_by_the_service_only_with_its_key():
    # Catches: a framing change the service parser does not expect, or a report the service
    # accepts without the run's MAC key (so a stolen nonce would be enough to forge one).
    data = frame(OK_DOC, "abc", KEY)
    assert parse_result_document(data, "abc", ["c1"], mac_key=KEY) == OK_DOC
    with pytest.raises(MalformedOutput):
        parse_result_document(data, "abc", ["c1"], mac_key="another key")


def test_frame_body_never_contains_marker_text():
    # Catches: user stdout that echoes the marker being embedded verbatim in the
    # real document, so the service parser splits it in the wrong place.
    doc = {**OK_DOC, "cases": [{**OK_DOC["cases"][0], "stdout": begin_marker("abc") + end_marker("abc")}]}
    data = frame(doc, "abc", KEY).decode()
    assert data.count(begin_marker("abc")) == 1 and data.count(end_marker("abc")) == 1
    assert parse_result_document(data.encode(), "abc", ["c1"], mac_key=KEY) == doc


def test_output_budget_counts_the_escaped_size():
    # Catches: "<"-heavy results (6 bytes each once escaped) passing a raw-size
    # budget, so the framed document blows past the 1 MB cap.
    doc = run_payload(payload("def f():\n    return '<' * 300_000\n", [{"id": "c1", "inputs": {}}]))
    assert doc["cases"][0]["error_type"] == OUTPUT_LIMIT_ERROR


def test_unencodable_return_is_that_cases_error():
    # Catches: an int with too many digits for JSON crashing the whole harness.
    doc = run_payload(payload("def f(n):\n    return 10**n\n",
                              [{"id": "big", "inputs": {"n": 5000}}, {"id": "ok", "inputs": {"n": 2}}]))
    assert [c["status"] for c in doc["cases"]] == ["error", "ok"]
    assert doc["cases"][1]["actual"] == 100
