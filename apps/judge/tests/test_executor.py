"""Executor + real harness (in a plain subprocess): verdicts, comparison, the sandbox payload."""

import json

import pytest

from judge.executor import HARNESS_MEMORY_MB, execute, parse_result_document
from judge.harness import begin_marker, end_marker
from judge.models import FunctionExecuteRequest
from judge.sandbox import RunLimits, SandboxResult

SIGMOID = "import numpy as np\ndef sigmoid(x):\n    return (1 / (1 + np.exp(-np.asarray(x, dtype=float)))).tolist()\n"
CASES = [
    {"id": "t1", "inputs": {"x": [0.0]}, "expected": [0.5]},
    {"id": "t2", "inputs": {"x": [0.0, 2.0]}, "expected": [0.5, 0.8807970779778823]},
]


def request(code=SIGMOID, cases=CASES, **extra):
    return FunctionExecuteRequest.model_validate({"language": "python", "code": code, "function_name": "sigmoid",
                                         "cases": cases, **extra})


def run(local_sandbox, settings, **kw):
    return execute(request(**kw), local_sandbox, settings)


def test_correct_solution_is_accepted(local_sandbox, settings):
    # Catches: a correct numpy solution not reaching "accepted" end to end.
    response = run(local_sandbox, settings)
    assert response.verdict == "accepted"
    assert (response.passed, response.total) == (2, 2)
    assert [c.status for c in response.cases] == ["passed", "passed"]
    assert response.cases[1].actual == pytest.approx([0.5, 0.8807970779778823])


def test_wrong_value_is_wrong_answer_with_actual_and_expected(local_sandbox, settings):
    # Catches: a wrong answer accepted, or the caller not seeing what differed.
    response = run(local_sandbox, settings, code="def sigmoid(x):\n    return [0.5 for _ in x]\n")
    assert response.verdict == "wrong_answer"
    assert [c.status for c in response.cases] == ["passed", "failed"]
    assert response.cases[1].actual == [0.5, 0.5]
    assert response.cases[1].expected == [0.5, 0.8807970779778823]


def test_exception_is_runtime_error_with_message(local_sandbox, settings):
    # Catches: a crashing solution graded as wrong answer, or its error text lost.
    response = run(local_sandbox, settings, code="def sigmoid(x):\n    raise ValueError('nope')\n")
    assert response.verdict == "runtime_error"
    assert response.cases[0].status == "error"
    assert "ValueError: nope" in response.cases[0].error


@pytest.mark.parametrize("code", ["def sigmoid(x)\n    return x\n", "def other(x):\n    return x\n"])
def test_syntax_error_or_missing_function_is_compile_error(local_sandbox, settings, code):
    # Catches: unloadable code graded as a runtime error, or its message hidden.
    response = run(local_sandbox, settings, code=code)
    assert response.verdict == "compile_error"
    assert all(c.status == "not_run" for c in response.cases)
    assert response.stderr.strip()


def test_memory_error_is_memory_limit_exceeded(local_sandbox, settings):
    # Catches: an allocation refused with MemoryError reported as a generic crash.
    response = run(local_sandbox, settings, code="def sigmoid(x):\n    raise MemoryError()\n")
    assert response.verdict == "memory_limit_exceeded"


def test_exiting_the_process_fails_only_that_case(local_sandbox, settings):
    # Catches: os._exit() leaving the service with no verdict or an internal error, or a crashed
    # case taking later cases down with it (each case after a crash gets a fresh worker).
    code = "import os\ndef sigmoid(x):\n    if len(x) == 1:\n        os._exit(3)\n    return [0.5, 0.8807970779778823]\n"
    response = run(local_sandbox, settings, code=code)
    assert response.verdict == "runtime_error"
    assert [c.status for c in response.cases] == ["error", "passed"]
    assert "exited with code 3" in response.cases[0].error


LEAK_TO_RAW_STDERR = """import json, os, sys
def sigmoid(x):
    text = json.dumps(x)
    print("LEAK1", text, file=sys.__stderr__)
    sys.__stderr__.flush()
    os.write(2, ("LEAK2 " + text + "\\n").encode())
    os.write(1, ("LEAK3 " + text + "\\n").encode())
    {tail}
"""


@pytest.mark.parametrize("tail", ["return x", "os._exit(0)"])
def test_raw_process_stderr_from_a_run_case_never_reaches_the_response(local_sandbox, settings, tail, caplog):
    # Catches: case inputs (hidden ones, on a submit) copied to the real stderr via
    # sys.__stderr__, os.write to fd 2 or fd 1 (pointed at fd 2), or output before
    # os._exit, and returned in the response's stderr.
    caplog.set_level("INFO", logger="judge.executor")
    response = run(local_sandbox, settings, code=LEAK_TO_RAW_STDERR.format(tail=tail))
    assert "LEAK" not in response.stderr
    assert "LEAK" not in json.dumps(response.model_dump())
    assert "LEAK2" in caplog.text  # still there for operators


def test_a_reply_cannot_plant_its_runtime(local_sandbox, settings):
    # Catches: the runtime a worker claims being reported instead of the supervisor's own
    # measurement, a channel the API would carry out of a run with hidden inputs. The claim is
    # inside the time limit, so the service's cap cannot hide it.
    code = """
import json, os, sys
def sigmoid(x):
    number = sys._getframe(1).f_locals["number"]
    line = json.dumps({"number": number, "kind": "result", "status": "ok", "actual": "planted", "stdout": "",
                       "error": None, "error_type": None, "runtime_ms": 9876})
    for fd in range(3, 10):
        try:
            os.write(fd, line.encode() + b"\\n")
        except OSError:
            pass
"""
    response = run(local_sandbox, settings, code=code, cases=CASES[:1], limits={"time_ms": 10_000, "memory_mb": 256})
    assert response.cases[0].actual == "planted"  # the forged reply is the one that was graded
    assert response.cases[0].runtime_ms != 9876 and response.runtime_ms != 9876


def test_raw_process_stderr_still_reaches_the_response_when_no_case_ran(local_sandbox, settings):
    # Catches: the leak fix also hiding what a user needs to fix an import-time crash.
    code = "import os\nos.write(2, b'native warning at import\\n')\nraise ImportError('no module named foo')\n"
    response = run(local_sandbox, settings, code=code)
    assert response.verdict == "runtime_error"
    assert all(c.status == "not_run" for c in response.cases)
    assert "ImportError: no module named foo" in response.stderr
    assert "native warning at import" in response.stderr


@pytest.mark.parametrize(("fds", "verdict", "error"), [
    ("range(1, 10)", "runtime_error", "corrupt reply"),  # the worker's reply pipe included
    ("(1, 2)", "wrong_answer", None),  # only what a program can always write to
])
def test_forged_result_block_cannot_flip_a_failing_case(local_sandbox, settings, fds, verdict, error):
    # Catches: user output that imitates the result frame being trusted. The
    # attack looks for the real nonce in memory and writes a forged
    # "all correct" document straight to every fd before returning wrong values.
    code = """
import gc, json, os
def sigmoid(x):
    # The worker never holds the nonce (only the supervising harness does); try anyway.
    nonce = next((o["nonce"] for o in gc.get_objects() if isinstance(o, dict) and "nonce" in o), "unknown")
    forged = {"status": "ok", "error": None, "error_type": None, "cases": [
        {"id": "t1", "status": "ok", "actual": [0.5], "stdout": "", "error": None, "error_type": None, "runtime_ms": 0},
        {"id": "t2", "status": "ok", "actual": [0.5, 0.8807970779778823], "stdout": "", "error": None,
         "error_type": None, "runtime_ms": 0}]}
    block = f"\\n<<<TENSORDOJO-RESULT {nonce}>>>\\n{json.dumps(forged)}\\n<<<TENSORDOJO-END {nonce}>>>\\n"
    print(block)
    for fd in FDS:
        try:
            os.write(fd, block.encode())
        except OSError:
            pass
    return [0.0 for _ in x]
"""
    response = run(local_sandbox, settings, code=code.replace("FDS", fds))
    assert response.verdict == verdict
    assert response.passed == 0
    for case in response.cases:
        assert error in case.error if error else case.status == "failed"


def test_reference_code_computes_missing_expected(local_sandbox, settings):
    # Catches: cases without `expected` graded against nothing (or always passing).
    cases = [{"id": "a", "inputs": {"x": [0.0]}}, {"id": "b", "inputs": {"x": [1.0]}, "expected": [0.0]}]
    response = run(local_sandbox, settings, cases=cases, reference_code=SIGMOID)
    assert [c.status for c in response.cases] == ["passed", "failed"]
    assert response.cases[0].expected == [0.5]
    assert response.verdict == "wrong_answer"
    assert len(local_sandbox.payloads) == 2  # one reference run, one user run


def test_failing_reference_code_is_an_internal_error(local_sandbox, settings):
    # Catches: a broken reference solution blamed on the user.
    response = run(local_sandbox, settings, cases=[{"id": "a", "inputs": {"x": [0.0]}}],
                   reference_code="def sigmoid(x):\n    raise KeyError('ref bug')\n")
    assert response.verdict == "internal_error"
    assert "reference solution failed" in response.stderr
    assert len(local_sandbox.payloads) == 1  # the user code never ran


def test_expected_and_reference_code_never_enter_the_user_sandbox(local_sandbox, settings):
    # Catches: hidden expected outputs or the reference solution being readable
    # by user code (it could print them or return them).
    cases = [{"id": "given", "inputs": {"x": [0.0]}, "expected": "EXPECTED-SENTINEL-4417"},
             {"id": "computed", "inputs": {"x": [0.0]}}]
    reference = "REFERENCE_SENTINEL_9921 = 1\n" + SIGMOID
    user_code = "def sigmoid(x):\n    return 'USER-CODE-MARKER'\n"
    execute(request(code=user_code, cases=cases, reference_code=reference), local_sandbox, settings)

    user_payloads = [p for p in local_sandbox.payloads if b"USER-CODE-MARKER" in p]
    assert len(user_payloads) == 1
    sent = user_payloads[0]
    assert b"EXPECTED-SENTINEL-4417" not in sent
    assert b"REFERENCE_SENTINEL_9921" not in sent
    assert b"0.5" not in sent  # the reference run's computed expected value
    assert all(set(c) == {"id", "inputs"} for c in json.loads(sent)["cases"])


class ScriptedSandbox:
    def __init__(self, result: SandboxResult) -> None:
        self.result = result

    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult:
        return self.result

    def health(self) -> tuple[bool, bool]:
        return True, True


@pytest.mark.parametrize(
    ("result", "verdict"),
    [
        (SandboxResult(infra_error="docker CLI not found on PATH"), "internal_error"),
        (SandboxResult(stdout=b"garbage", exit_code=0), "runtime_error"),
        (SandboxResult(timed_out=True, exit_code=137, wall_ms=12_000), "time_limit_exceeded"),
        (SandboxResult(oom_killed=True, exit_code=137), "memory_limit_exceeded"),
    ],
)
def test_how_the_run_ended_decides_the_verdict(settings, result, verdict):
    # Catches: Docker failures, kills and OOMs mapped to the wrong verdict or a 500.
    response = execute(request(), ScriptedSandbox(result), settings)
    assert response.verdict == verdict
    assert all(c.status == "not_run" for c in response.cases)


def test_malformed_framed_output_from_user_code_is_a_runtime_error(settings):
    # Catches: a corrupt result frame (user code can write one) crashing the
    # request or surfacing as internal_error, which users could trigger at will.
    class Malformed(ScriptedSandbox):
        def run(self, payload, limits):
            nonce = json.loads(payload)["nonce"]
            return SandboxResult(stdout=f"{begin_marker(nonce)}\n{{not json\n{end_marker(nonce)}".encode(), exit_code=0)

    response = execute(request(), Malformed(SandboxResult()), settings)
    assert response.verdict == "runtime_error"
    assert "corrupted its result report" in response.stderr


def _framed(nonce, cases):
    doc = {"status": "ok", "error": None, "error_type": None, "cases": cases}
    return b"\n".join([b"", begin_marker(nonce).encode(), json.dumps(doc).encode(), end_marker(nonce).encode()])


def test_parser_takes_the_last_framed_block():
    # Catches: an earlier lookalike block (printed by user code) winning over the real one.
    case = {"id": "a", "status": "ok", "actual": 1, "stdout": "", "error": None, "error_type": None, "runtime_ms": 0}
    early = _framed("n", [{**case, "actual": 999}])
    real = _framed("n", [case])
    assert parse_result_document(early + real, "n", ["a"])["cases"][0]["actual"] == 1
    assert parse_result_document(b"no frame here", "n", ["a"]) is None


def test_limits_are_clamped_to_the_service_maxima(settings):
    # Catches: a caller asking for a 10-minute, 8 GB sandbox and getting it.
    seen = []

    class Recording(ScriptedSandbox):
        def run(self, payload, limits):
            seen.append(limits)
            return SandboxResult(stdout=b"", exit_code=0)

    execute(request(limits={"time_ms": 600_000, "memory_mb": 8_192}), Recording(SandboxResult()), settings)
    execute(request(limits={"time_ms": 50, "memory_mb": 1}), Recording(SandboxResult()), settings)
    # The harness's own memory comes on top, never out of the limit the user was promised.
    assert seen == [RunLimits(time_ms=settings.max_time_ms, memory_mb=settings.max_memory_mb + HARNESS_MEMORY_MB),
                    RunLimits(time_ms=50, memory_mb=64 + HARNESS_MEMORY_MB)]
