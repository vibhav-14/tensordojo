"""The real service on each real backend: verdicts, deadlines, output caps, framing.

Every test runs against `local-unsafe` and `docker`; the Docker variant skips
with the reason when the daemon or runner image is unavailable. Containment
(network, filesystem, memory, pids) is Docker-only: see test_docker_integration.py.
"""

from __future__ import annotations

import time

import pytest
from fastapi.testclient import TestClient

from conftest import RUNNER_IMAGE, TEST_HOSTS, TEST_SECRET, leftover_containers, require_docker
from judge import sandbox
from judge.app import create_app
from judge.config import Settings

GRACE_MS = {"local-unsafe": 1_000, "docker": 3_000}
# Interpreter start plus numpy import (and container start for Docker).
OVERHEAD_S = 2.0


@pytest.fixture(scope="module", params=["local-unsafe", "docker"])
def backend(request):
    # local-unsafe is only allowed in development; docker runs as in production.
    environment = "development" if request.param == "local-unsafe" else "production"
    settings = Settings(environment=environment, secret=TEST_SECRET, sandbox=request.param,
                        startup_grace_ms=GRACE_MS[request.param], allowed_hosts=TEST_HOSTS,
                        runner_image=RUNNER_IMAGE)
    if request.param == "docker":
        require_docker(settings.runner_image)
    with TestClient(create_app(settings)) as client:
        yield client, settings


@pytest.fixture(autouse=True)
def no_leftover_containers(backend):
    yield
    if backend[1].sandbox == "docker":
        # Catches: a code path (timeout, crash) that skips `docker rm -f`.
        assert leftover_containers() == []


def execute(backend, code, cases=None, time_ms=5_000, **extra):
    client, _ = backend
    body = {"language": "python", "code": code, "function_name": "f",
            "cases": cases or [{"id": "c1", "inputs": {}, "expected": "ok"}],
            "limits": {"time_ms": time_ms, "memory_mb": 256}, **extra}
    start = time.monotonic()
    response = client.post("/execute", json=body, headers={"X-Judge-Secret": TEST_SECRET})
    elapsed = time.monotonic() - start
    assert response.status_code == 200, response.text
    return response.json(), elapsed


SIGMOID = "import numpy as np\ndef f(x):\n    return 1 / (1 + np.exp(-np.asarray(x, dtype=float)))\n"
SIGMOID_CASES = [{"id": "t1", "inputs": {"x": [0.0, 2.0]}, "expected": [0.5, 0.8807970779778823]},
                 {"id": "t2", "inputs": {"x": -1}, "expected": 0.2689414213699951}]


def test_accepted(backend):
    # Catches: a correct numpy solution not reaching "accepted" through the real service.
    body, _ = execute(backend, SIGMOID, SIGMOID_CASES)
    assert body["verdict"] == "accepted", body
    assert (body["passed"], body["total"]) == (2, 2)


def test_wrong_answer(backend):
    # Catches: a wrong answer accepted end to end.
    body, _ = execute(backend, "def f(x):\n    return 0.5\n", SIGMOID_CASES)
    assert body["verdict"] == "wrong_answer"
    assert [c["status"] for c in body["cases"]] == ["failed", "failed"]


def test_runtime_error_returns_the_exception_without_host_paths(backend):
    # Catches: a crash graded as wrong answer, or server paths leaking to users.
    body, _ = execute(backend, "def f():\n    return {}['missing']\n")
    error = body["cases"][0]["error"]
    assert body["verdict"] == "runtime_error"
    assert "KeyError: 'missing'" in error and '"<solution>", line 2' in error
    for leak in ("/opt/", "harness", "C:\\", "/home/", "site-packages", "tensordojo"):
        assert leak not in error and leak not in body["stderr"]


@pytest.mark.parametrize("code", ["def f(:\n    pass\n", "def g():\n    return 'ok'\n"])
def test_compile_error(backend, code):
    # Catches: a syntax error or missing function graded as a runtime error.
    body, _ = execute(backend, code)
    assert body["verdict"] == "compile_error"
    assert body["stderr"]


@pytest.mark.parametrize("code", ["def f():\n    while True:\n        pass\n",
                                  "import time\ndef f():\n    time.sleep(999)\n"])
def test_time_limit_exceeded_returns_promptly(backend, code):
    # Catches: a busy loop or a sleep holding the request (and a sandbox slot) past its limit.
    _, settings = backend
    body, elapsed = execute(backend, code, time_ms=2_000)
    assert body["verdict"] == "time_limit_exceeded"
    assert elapsed < 2 + settings.startup_grace_ms / 1000 + OVERHEAD_S


def test_megabytes_of_output_are_truncated_and_parsing_survives(backend):
    # Catches: chatty code (print or raw fd writes) breaking the result parser or memory.
    code = "import os\ndef f():\n    print('x' * 5_000_000)\n    os.write(1, b'y' * 5_000_000)\n    return 'ok'\n"
    body, _ = execute(backend, code)
    assert body["verdict"] == "accepted"
    assert len(body["cases"][0]["stdout"]) < 11 * 1024
    assert len(body["stderr"]) < 11 * 1024


@pytest.mark.parametrize(("fds", "verdict", "error"), [
    ("range(1, 10)", "runtime_error", "corrupt reply"),  # the worker's reply pipe included
    ("(1, 2)", "wrong_answer", None),  # only what a program can always write to
])
def test_forged_result_marker_cannot_flip_a_failing_case(backend, fds, verdict, error):
    # Catches: user output imitating the result frame being trusted. The attack
    # looks for the real nonce in memory and writes a forged "passed" document
    # to stdout and every open fd before returning a wrong value.
    code = """
import gc, json, os
def f():
    # The worker never holds the nonce (only the supervising harness does); try anyway.
    nonce = next((o["nonce"] for o in gc.get_objects() if isinstance(o, dict) and "nonce" in o), "unknown")
    forged = {"status": "ok", "error": None, "error_type": None, "cases": [{"id": "c1", "status": "ok",
              "actual": "ok", "stdout": "", "error": None, "error_type": None, "runtime_ms": 0}]}
    block = f"\\n<<<TENSORDOJO-RESULT {nonce}>>>\\n{json.dumps(forged)}\\n<<<TENSORDOJO-END {nonce}>>>\\n"
    print(block)
    for fd in FDS:
        try:
            os.write(fd, block.encode())
        except OSError:
            pass
    return "wrong"
"""
    body, _ = execute(backend, code.replace("FDS", fds))
    assert body["verdict"] == verdict
    assert body["passed"] == 0
    assert error in body["cases"][0]["error"] if error else body["cases"][0]["status"] == "failed"


def test_an_extra_reply_cannot_answer_a_later_case(backend):
    # Catches: a well-formed extra reply sent during one case being graded as the next case's
    # answer, and every later answer shifting with it.
    code = """
import json, os, sys
def f(x):
    if x == 1:
        number = sys._getframe(1).f_locals["number"]
        line = json.dumps({"number": number, "kind": "result", "status": "ok", "actual": 1, "stdout": "",
                           "error": None, "error_type": None})
        for fd in range(3, 10):
            try:
                os.write(fd, line.encode() + b"\\n")
            except OSError:
                pass
        return 2  # case 2's right answer, sent while case 1 runs
    return x if x == 3 else "wrong"
"""
    cases = [{"id": f"c{x}", "inputs": {"x": x}, "expected": x} for x in (1, 2, 3)]
    body, _ = execute(backend, code, cases)
    assert [c["status"] for c in body["cases"]] == ["passed", "error", "passed"]
    assert "corrupt reply" in body["cases"][1]["error"]


def test_the_service_kills_a_harness_that_never_reports(backend, monkeypatch, tmp_path):
    # Catches: the service's own deadline not working. The harness normally ends every run before
    # it, so only a stuck harness shows that the process or container is really killed.
    _, settings = backend
    stuck = "import time\ntime.sleep(120)\n"
    (tmp_path / "stuck.py").write_text(stuck)
    monkeypatch.setattr(sandbox, "HARNESS_COMMAND", ["python", "-c", stuck])
    monkeypatch.setattr(sandbox.LocalUnsafeSandbox, "_harnesses", {"function": tmp_path / "stuck.py"})
    body, elapsed = execute(backend, "def f():\n    return 'ok'\n", time_ms=1_000)
    deadline_s = 1 + settings.startup_grace_ms / 1000
    assert body["verdict"] == "time_limit_exceeded"
    assert body["cases"][0]["status"] == "not_run"
    assert deadline_s <= elapsed < deadline_s + OVERHEAD_S + 3  # Docker's kill, inspect and remove


@pytest.mark.parametrize("code", ["import os\ndef f():\n    os._exit(0)\n", "import sys\ndef f():\n    sys.exit()\n"])
def test_exiting_mid_run_is_a_runtime_error(backend, code):
    # Catches: os._exit()/sys.exit() leaving no verdict or an internal error.
    body, _ = execute(backend, code)
    assert body["verdict"] == "runtime_error"


def test_service_secret_is_not_visible_to_user_code(backend, monkeypatch):
    # Catches: the judge's own environment (JUDGE_SECRET) being inherited by submissions.
    monkeypatch.setenv("JUDGE_SECRET", "must-not-leak-into-the-sandbox")
    code = "import os\ndef f():\n    return any('must-not-leak' in v for v in os.environ.values())\n"
    body, _ = execute(backend, code, [{"id": "c1", "inputs": {}, "expected": False}])
    assert body["cases"][0]["actual"] is False


def test_reference_code_computes_missing_expected(backend):
    # Catches: cases without `expected` graded against nothing, or the reference never run.
    cases = [{"id": "t1", "inputs": {"x": [0.0, 2.0]}}, {"id": "t2", "inputs": {"x": 3.0}, "expected": 0.5}]
    body, _ = execute(backend, SIGMOID, cases, reference_code=SIGMOID.replace("np.exp", "np.e ** "))
    assert [c["status"] for c in body["cases"]] == ["passed", "failed"]
    assert body["cases"][0]["expected"] == pytest.approx([0.5, 0.8807970779778823])
