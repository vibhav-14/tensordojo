"""Program problems: stdin in, stdout out, one run of the user's program per case.

Python runs on the local-unsafe backend here, so these tests need no Docker. C++ needs g++
and skips without it; tests/test_docker_integration.py runs both languages in the real
sandbox (in CI, where the runner image has g++).
"""

from __future__ import annotations

import json
import shutil
import time

import pytest
from fastapi.testclient import TestClient

from conftest import TEST_SECRET
from judge import program_harness
from judge.app import create_app
from judge.executor import (PROGRAM_MAX_TOTAL_MS, TEXT_LIMIT, MalformedOutput, execute, parse_result_document,
                            plan_program)
from judge.harness import begin_marker, end_marker
from judge.models import EXECUTE_REQUEST, ProgramExecuteRequest
from judge.sandbox import LocalUnsafeSandbox, RunLimits, SandboxResult

needs_gpp = pytest.mark.skipif(shutil.which("g++") is None, reason="g++ is not installed")

SUM = "a, b = map(int, input().split())\nprint(a + b)\n"
SUM_CASES = [{"id": "t1", "stdin": "1 2\n", "expected_stdout": "3\n"},
             {"id": "t2", "stdin": "40 2\n", "expected_stdout": "42\n"},
             {"id": "t3", "stdin": "-5 5\n", "expected_stdout": "0\n"}]


def program(code, cases=None, language="python", checker="tokens", time_ms=2_000, memory_mb=256,
            **extra) -> ProgramExecuteRequest:
    return EXECUTE_REQUEST.validate_python({
        "kind": "program", "language": language, "code": code, "cases": cases or SUM_CASES,
        "checker": checker, "limits": {"time_ms": time_ms, "memory_mb": memory_mb}, **extra})


def statuses(response):
    return [c.status for c in response.cases]


# --- Verdicts on the real local backend ------------------------------------------------------


def test_a_correct_program_is_accepted_with_its_output(local_sandbox, settings):
    # Catches: stdin not reaching the program, or stdout not reaching the comparison.
    response = execute(program(SUM), local_sandbox, settings)
    assert response.verdict == "accepted"
    assert statuses(response) == ["passed"] * 3
    assert response.cases[1].actual.strip() == "42"
    assert response.cases[1].expected == "42\n"


def test_a_wrong_answer_is_graded_per_case(local_sandbox, settings):
    # Catches: one wrong case failing the whole run as an error, or passing.
    code = "a, b = map(int, input().split())\nprint(a + b if a > 0 else 7)\n"
    response = execute(program(code), local_sandbox, settings)
    assert response.verdict == "wrong_answer"
    assert statuses(response) == ["passed", "passed", "failed"]


def test_a_program_past_its_time_limit_is_killed_and_ends_the_run(local_sandbox, settings):
    # Catches: an infinite loop holding the sandbox, or the cases after it burning more time.
    response = execute(program("while True:\n    pass\n", time_ms=500), local_sandbox, settings)
    assert response.verdict == "time_limit_exceeded"
    assert statuses(response) == ["error", "not_run", "not_run"]
    assert response.cases[0].error.startswith(program_harness.TIME_LIMIT_ERROR)


def test_infinite_output_is_cut_off_at_the_cap(local_sandbox, settings):
    # Catches: a program printing forever filling memory or the response.
    code = "import sys\nwhile True:\n    sys.stdout.write('y' * 65536)\n"
    response = execute(program(code), local_sandbox, settings)
    assert response.verdict == "runtime_error"
    assert response.cases[0].status == "error"
    assert response.cases[0].error.startswith(program_harness.OUTPUT_LIMIT_ERROR)
    assert response.cases[0].actual is None
    assert statuses(response)[1:] == ["not_run", "not_run"]


def test_a_crashing_program_is_a_runtime_error_with_its_stderr(local_sandbox, settings):
    # Catches: a crash graded as a wrong answer, or the traceback lost for public cases.
    response = execute(program("raise ValueError('boom')\n"), local_sandbox, settings)
    assert response.verdict == "runtime_error"
    assert statuses(response) == ["error"] * 3
    assert "exited with code 1" in response.cases[0].error
    assert "ValueError: boom" in response.cases[0].stdout


def test_stderr_and_errors_are_capped(local_sandbox, settings):
    # Catches: a program writing megabytes to stderr growing the response without bound.
    code = "import sys\nsys.stderr.write('e' * 200000)\nprint(3)\n"
    response = execute(program(code, cases=SUM_CASES[:1]), local_sandbox, settings)
    assert response.verdict == "accepted"
    assert len(response.cases[0].stdout.encode()) <= TEXT_LIMIT + len("\n[truncated]")


def test_a_python_syntax_error_is_a_compile_error(local_sandbox, settings):
    # Catches: a syntax error graded per case as a runtime error with no message.
    response = execute(program("def broken(:\n"), local_sandbox, settings)
    assert response.verdict == "compile_error"
    assert statuses(response) == ["not_run"] * 3
    assert "SyntaxError" in response.stderr


@pytest.mark.parametrize("prefix", ["\ufeff", "# -*- coding: utf-8 -*-\n", "\ufeff# coding: utf-8\n"])
def test_the_syntax_check_reads_the_file_as_the_run_does(local_sandbox, settings, prefix):
    # Catches: a program Python runs, such as one saved with a BOM, refused as a compile error.
    response = execute(program(prefix + SUM), local_sandbox, settings)
    assert response.verdict == "accepted", response.stderr


def test_a_program_that_is_slow_to_compile_is_stopped(monkeypatch, tmp_path):
    # Catches: source compiled in the harness itself, where no limit nor the backstop can stop it.
    def compile_here(*args, **kwargs):
        raise AssertionError("the harness compiled user code")

    monkeypatch.setattr(program_harness, "compile", compile_here, raising=False)
    monkeypatch.setattr(program_harness, "SYNTAX_TIMEOUT_S", 1)
    monkeypatch.setattr(program_harness, "COMPILE_ADDRESS_SPACE_MB", 8_192)  # so that time runs out first
    # CPython compiles a `finally` body twice, so each level of nesting doubles the work.
    code = "def f():\n" + "".join(f"{' ' * n}try:\n{' ' * n} pass\n{' ' * n}finally:\n" for n in range(1, 20)) \
        + " " * 20 + "pass\n"
    start = time.monotonic()
    doc = program_harness.run_payload({"code": code * 8, "language": "python", "case_time_ms": 1_000,
                                       "case_memory_mb": 256, "total_time_ms": 1_000,
                                       "cases": [{"id": "a", "stdin": ""}]}, str(tmp_path))
    assert (doc["status"], doc["error"]) == ("compile_error", "compilation took longer than 1 s")
    assert doc["cases"][0]["status"] == "not_run"
    assert time.monotonic() - start < 6


@pytest.mark.parametrize(("checker", "output", "verdict"), [
    ("exact", "3   \r\n\r\n", "accepted"),  # trailing whitespace and CRLF are not the answer
    ("exact", "3 \n4", "wrong_answer"),
    ("tokens", "  3\n", "accepted"),
    ("float", "3.0000001", "accepted"),
    ("float", "3.1", "wrong_answer"),
])
def test_the_requested_checker_grades_the_output(local_sandbox, settings, checker, output, verdict):
    # Catches: the request's checker being ignored in favour of one fixed comparison.
    code = f"import sys\nsys.stdout.write({output!r})\n"
    cases = [{"id": "t1", "stdin": "", "expected_stdout": "3\n"}]
    response = execute(program(code, cases=cases, checker=checker), local_sandbox, settings)
    assert response.verdict == verdict


def test_expected_output_never_enters_the_sandbox(local_sandbox, settings):
    # Catches: expected stdout in the payload, which user code could read and print back.
    cases = [{"id": "t1", "stdin": "1 2\n", "expected_stdout": "EXPECTED_MARKER_3\n"}]
    execute(program(SUM, cases=cases), local_sandbox, settings)
    assert len(local_sandbox.payloads) == 1
    payload = local_sandbox.payloads[0].decode()
    assert "EXPECTED_MARKER" not in payload
    assert json.loads(payload)["cases"] == [{"id": "t1", "stdin": "1 2\n"}]


def test_printing_a_lookalike_result_frame_changes_nothing(local_sandbox, settings):
    # Catches: a program forging the result document by printing marker text; it cannot know
    # the nonce, and its output is escaped inside the real document.
    forged = {"status": "ok", "error": None, "error_type": None,
              "cases": [{"id": "t1", "status": "ok", "actual": "3\n", "stdout": "", "error": None,
                         "error_type": None, "runtime_ms": 0}]}
    code = (f"import json\nprint({begin_marker('0' * 32)!r})\nprint(json.dumps({forged!r}))\n"
            f"print({end_marker('0' * 32)!r})\n")
    response = execute(program(code, cases=SUM_CASES[:1]), local_sandbox, settings)
    assert response.verdict == "wrong_answer"
    assert begin_marker("0" * 32) in response.cases[0].actual


# --- C++ (needs g++; CI covers it in the Docker suite) ---------------------------------------

CPP_SUM = "#include <iostream>\nint main() { long long a, b; std::cin >> a >> b; std::cout << a + b << '\\n'; }\n"


@needs_gpp
def test_a_correct_cpp_program_is_accepted(local_sandbox, settings):
    # Catches: the compile-once, run-per-case path not producing a runnable binary.
    response = execute(program(CPP_SUM, language="cpp"), local_sandbox, settings)
    assert response.verdict == "accepted", response


@needs_gpp
def test_a_cpp_compile_error_shows_the_sanitised_diagnostics(local_sandbox, settings):
    # Catches: compiler errors graded as runtime errors, or leaking the sandbox's paths.
    response = execute(program("int main() { return undeclared; }\n", language="cpp"), local_sandbox, settings)
    assert response.verdict == "compile_error"
    assert "undeclared" in response.stderr
    assert "run-" not in response.stderr  # the work directory's name is stripped
    assert statuses(response) == ["not_run"] * 3


@needs_gpp
def test_a_crashing_cpp_program_is_a_runtime_error(local_sandbox, settings):
    # Catches: a segfault (negative exit status) mistaken for success or for a wrong answer.
    code = "int main() { volatile int *p = nullptr; return *p; }\n"
    response = execute(program(code, language="cpp"), local_sandbox, settings)
    assert response.verdict == "runtime_error"


def test_compiler_output_loses_paths_and_control_characters():
    # Catches: diagnostics carrying the sandbox's work directory or terminal escape codes.
    workdir = "/work/run-abc123"
    raw = f"{workdir}/main.cpp:1:5: error: \x1b[31mboom\x1b[0m\n"
    assert program_harness.sanitise_compiler_output(raw, workdir) == "main.cpp:1:5: error: [31mboom[0m\n"


def test_compiler_output_is_capped():
    # Catches: a template error explosion sending megabytes of diagnostics back.
    text = program_harness.sanitise_compiler_output("x" * 50_000, "/w")
    assert len(text.encode()) <= program_harness.COMPILE_OUTPUT_LIMIT + len("\n[output truncated]")


# --- Limits ----------------------------------------------------------------------------------


def test_limits_are_clamped_and_sized_for_the_run(settings):
    # Catches: a request asking for more time or memory per case than the service allows, or
    # many cases multiplying the time a sandbox slot is held without bound.
    request = program(SUM, cases=[{**SUM_CASES[0], "id": f"c{i}"} for i in range(50)],
                      time_ms=10 * settings.max_time_ms, memory_mb=10 * settings.max_memory_mb)
    plan = plan_program(request, settings)
    assert plan.case_time_ms == settings.max_time_ms
    assert plan.case_memory_mb == settings.max_memory_mb
    assert plan.total_time_ms == min(settings.max_time_ms, PROGRAM_MAX_TOTAL_MS)
    assert plan.run.harness == "program" and not plan.run.native


def test_cpp_runs_get_compile_time_memory_and_an_executable_scratch_dir(settings):
    # Catches: g++ killed by a container sized only for the program, or a binary that cannot
    # execute from the noexec /tmp.
    python = plan_program(program(SUM, memory_mb=64), settings)
    cpp = plan_program(program(CPP_SUM, language="cpp", memory_mb=64), settings)
    assert cpp.run.native
    assert cpp.run.memory_mb >= 512 > python.run.memory_mb
    assert cpp.run.time_ms > python.run.time_ms


def test_the_run_has_time_for_the_syntax_check(settings):
    # Catches: a slow check ending as a time limit, because the run's deadline did not count it.
    plan = plan_program(program(SUM), settings)
    assert plan.run.time_ms >= plan.total_time_ms + program_harness.SYNTAX_TIMEOUT_S * 1000


# --- Forged documents: the program harness's report is still untrusted ------------------------


class DocSandbox:
    """Answers a run with one framed document and a chosen measured wall time.

    By default the frame carries a valid MAC, as if the forger had the key, so the tests below
    check what the service validates beyond authentication; `mac` overrides it.
    """

    def __init__(self, doc: dict, wall_ms: int = 50, mac: str | None = None) -> None:
        self._doc, self._wall_ms, self._mac = doc, wall_ms, mac

    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult:
        sent = json.loads(payload)
        body = json.dumps(self._doc)
        mac = self._mac if self._mac is not None else program_harness.frame_mac(body, sent["key"])
        nonce = sent["nonce"]
        out = f"\n{begin_marker(nonce)}\n{body}\n{mac}\n{end_marker(nonce)}\n".encode()
        return SandboxResult(stdout=out, exit_code=0, wall_ms=self._wall_ms)

    def health(self) -> tuple[bool, bool]:
        return True, True


def case(i, status="ok", **changes):
    base = {"id": f"t{i}", "status": status, "actual": "3\n" if status == "ok" else None, "stdout": "",
            "error": None if status != "error" else "RuntimeError: x",
            "error_type": None if status != "error" else "RuntimeError", "runtime_ms": 0}
    return {**base, **changes}


def ok_doc(cases):
    return {"status": "ok", "error": None, "error_type": None, "cases": cases}


ONE_CASE = [{"id": "t1", "stdin": "1 2\n", "expected_stdout": "3\n"}]


@pytest.mark.parametrize("doc", [
    ok_doc([case(1, actual=3)]),  # stdout must be text
    ok_doc([case(1, actual=None)]),  # a case that ran has output
    ok_doc([case(1, "error", actual="3\n")]),  # a case that failed carries none
    {"status": "load_error", "error": "x", "error_type": "x", "cases": [case(1, "not_run")]},
    ok_doc([case(2)]),  # results for a case that was not asked for
])
def test_documents_the_program_harness_cannot_write_are_a_corrupt_report(settings, doc):
    # Catches: a forged or broken document being graded as if the harness wrote it.
    response = execute(program(SUM, cases=ONE_CASE), DocSandbox(doc), settings)
    assert response.verdict == "runtime_error"
    assert statuses(response) == ["not_run"]
    assert "corrupt result report" in response.stderr


@pytest.mark.parametrize(("wall_ms", "verdict"), [(40, "runtime_error"), (2_500, "time_limit_exceeded")])
def test_a_time_limit_claim_needs_the_time_to_have_been_spent(settings, wall_ms, verdict):
    # Catches: a forged time-limit report, a verdict the API passes on for hidden cases.
    doc = ok_doc([case(1, "error", error_type=program_harness.TIME_LIMIT_ERROR,
                       error=f"{program_harness.TIME_LIMIT_ERROR}: time limit exceeded")])
    response = execute(program(SUM, cases=ONE_CASE), DocSandbox(doc, wall_ms), settings)
    assert response.verdict == verdict


def test_forged_numbers_and_oversized_output_are_bounded(settings):
    # Catches: a document planting huge runtimes or outputs past the cap in the response.
    huge = "z" * (program_harness.CASE_OUTPUT_LIMIT + 1)
    doc = ok_doc([case(1, runtime_ms=987_654_321, actual=huge)])
    response = execute(program(SUM, cases=ONE_CASE, time_ms=1_000), DocSandbox(doc, wall_ms=70), settings)
    assert response.cases[0].runtime_ms == 1_000
    assert response.runtime_ms == 70
    assert response.cases[0].status == "error" and response.cases[0].actual is None


def test_a_passing_status_is_never_taken_from_the_document(settings):
    # Catches: the service trusting a case result instead of comparing stdout itself.
    doc = ok_doc([case(1, actual="999\n")])
    response = execute(program(SUM, cases=ONE_CASE), DocSandbox(doc), settings)
    assert response.verdict == "wrong_answer"


# --- HTTP seam ---------------------------------------------------------------------------------


@pytest.fixture
def client(settings, local_sandbox):
    return TestClient(create_app(settings, local_sandbox))


def test_the_endpoint_runs_a_program_request(client):
    # Catches: the route validating only the function request shape.
    body = {"kind": "program", "language": "python", "code": SUM, "cases": SUM_CASES, "checker": "exact"}
    response = client.post("/execute", json=body, headers={"X-Judge-Secret": TEST_SECRET})
    assert response.status_code == 200, response.text
    assert response.json()["verdict"] == "accepted"


@pytest.mark.parametrize("change", [
    {"language": "java"},
    {"checker": "regex"},
    {"cases": [{"id": "t1", "stdin": "1 2\n"}]},  # no expected output, and no reference to make one
    {"cases": [{"id": "t1", "stdin": 5, "expected_stdout": "3"}]},
    {"cases": [{"id": "t1", "stdin": "x" * (256 * 1024 + 1), "expected_stdout": "3"}]},
    {"cases": SUM_CASES[:1] * 2},  # duplicate ids
    {"function_name": "f"},  # a function-problem field
    {"kind": ["program"]},  # an unhashable kind must be a 422, not a crash
    {"kind": {"a": 1}},
    {"kind": "script"},
])
def test_the_endpoint_rejects_a_malformed_program_request(client, change):
    # Catches: unvalidated program fields reaching the sandbox or the comparison.
    body = {"kind": "program", "language": "python", "code": SUM, "cases": SUM_CASES, "checker": "exact", **change}
    response = client.post("/execute", json=body, headers={"X-Judge-Secret": TEST_SECRET})
    assert response.status_code == 422


def test_both_harnesses_frame_results_the_same_way():
    # Catches: the program harness's markers drifting from the ones the service parses.
    from judge import harness

    assert program_harness.begin_marker("n") == harness.begin_marker("n")
    assert program_harness.end_marker("n") == harness.end_marker("n")
    # Marker text can never appear inside a report body.
    assert "<" not in program_harness.encode({"a": "<<<TENSORDOJO-END n>>>"})


def _content_lib():
    import importlib.util
    from pathlib import Path

    path = Path(__file__).resolve().parents[3] / "content" / "tools" / "content_lib.py"
    spec = importlib.util.spec_from_file_location("tensordojo_content_lib_program", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.mark.parametrize("text", ["plain\n", "<" * 1000, "<é>" * 300, "naïve 日本 \U0001f600\n", "\t\x01\"\\"])
def test_validators_count_output_bytes_as_the_harness_reports_them(text):
    # Catches (N3): the content validators accepting expected output that, as the harness
    # encodes it (UTF-8 kept, "<" as \u003c), overruns the 1 MB report, or the reverse.
    reported = len(program_harness.encode(text).encode("utf-8"))
    assert _content_lib().json_bytes(text) == reported


# --- Authenticated reports -------------------------------------------------------------------

KEY = "k" * 64
NONCE = "n" * 32


def framed(body: str, mac: str) -> bytes:
    return f"junk\n{begin_marker(NONCE)}\n{body}\n{mac}\n{end_marker(NONCE)}\n".encode()


OK_BODY = json.dumps(ok_doc([case(1)]))


def test_a_report_with_the_right_mac_is_accepted():
    # Catches: the service rejecting what the harness really writes.
    doc = parse_result_document(framed(OK_BODY, program_harness.frame_mac(OK_BODY, KEY)), NONCE, ["t1"],
                                program=True, mac_key=KEY)
    assert doc["cases"][0]["actual"] == "3\n"
    assert parse_result_document(program_harness.frame(json.loads(OK_BODY), NONCE, KEY), NONCE, ["t1"],
                                 program=True, mac_key=KEY) is not None


@pytest.mark.parametrize("mac", [
    "",  # a frame written by someone who has only the nonce
    "0" * 64,
    program_harness.frame_mac(OK_BODY, "another key"),
    program_harness.frame_mac(OK_BODY + " ", KEY),  # a MAC of a different body
])
def test_a_report_without_the_right_mac_is_rejected(mac):
    # Catches: a process that stole the nonce (by reading the container's stdout) forging the
    # report, for example to turn a time limit into an accepted hidden run.
    with pytest.raises(MalformedOutput, match="not authenticated"):
        parse_result_document(framed(OK_BODY, mac), NONCE, ["t1"], program=True, mac_key=KEY)


def test_a_forged_frame_without_the_key_grades_as_a_corrupt_report(settings):
    # Catches: the executor grading an unauthenticated report instead of refusing it.
    response = execute(program(SUM, cases=ONE_CASE), DocSandbox(ok_doc([case(1)]), mac="0" * 64), settings)
    assert response.verdict == "runtime_error"
    assert statuses(response) == ["not_run"]


def test_the_mac_key_reaches_only_the_harness(local_sandbox, settings):
    # Catches: the key printed into the report or handed to the program (it reads only stdin).
    code = "import sys\nprint(sys.stdin.read())\n"
    response = execute(program(code, cases=ONE_CASE), local_sandbox, settings)
    key = json.loads(local_sandbox.payloads[0])["key"]
    assert len(key) == 64
    assert key not in response.model_dump_json()


def test_the_harness_fails_closed_when_it_is_not_pid_1(settings, monkeypatch):
    # Catches (S1): a daemon default ("init": true) putting tini at PID 1, which silently switched
    # off the sweep and left a dumpable process holding the report; the harness must refuse to
    # run anything and the service must treat it as an infrastructure failure, not a user error.
    monkeypatch.setenv(program_harness.SANDBOX_INIT_ENV, "1")
    sandbox = LocalUnsafeSandbox(settings)
    sandbox._passed_env = (*sandbox._passed_env, program_harness.SANDBOX_INIT_ENV)
    code = "print(3)\nprint(42)\nprint(0)\n"
    response = execute(program(code), sandbox, settings)
    assert response.verdict == "internal_error"
    assert statuses(response) == ["not_run"] * 3


def test_the_pid_1_sweep_never_runs_outside_the_sandbox(monkeypatch):
    # Catches: kill(-1) running on a developer's machine (local-unsafe), where it would kill
    # every process of the user; it needs the flag and to be PID 1.
    calls = []
    monkeypatch.setenv(program_harness.SANDBOX_INIT_ENV, "1")
    monkeypatch.setattr(program_harness.os, "kill", lambda *args: calls.append(args))
    program_harness.sweep()
    assert calls == []
    assert not program_harness.in_sandbox_init()


def test_the_stack_limit_leaves_room_for_threads():
    # Catches (N2): a stack limit equal to the address-space limit, which makes every new
    # thread's default stack as big as all of memory, so std::thread and threading fail.
    mb = program_harness.MB
    assert program_harness.stack_limit_bytes(256) == 64 * mb
    assert program_harness.stack_limit_bytes(2048) == 256 * mb
