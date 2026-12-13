"""User code must not be able to make the service fail to send its response.

A lone surrogate ("\\ud800") survives Python's JSON round trip but cannot be encoded as UTF-8,
and very deep nesting trips pydantic's recursion guard; either one in a result would turn the
user's own run into a 500 or an internal_error, which the API reports as a judge outage.
"""

from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient

from judge.app import create_app
from judge.executor import _truncate, execute
from judge.harness import begin_marker, end_marker
from judge.models import FunctionExecuteRequest
from judge.sandbox import RunLimits, SandboxResult

from conftest import TEST_SECRET

AUTH = {"X-Judge-Secret": TEST_SECRET}


def body(code: str) -> dict:
    return {"language": "python", "code": code, "function_name": "f",
            "cases": [{"id": "a", "inputs": {"x": 1}, "expected": 1}]}


@pytest.fixture
def client(settings, local_sandbox):
    # Server errors come back as a 500 response instead of being raised into the test.
    return TestClient(create_app(settings, local_sandbox), raise_server_exceptions=False)


@pytest.mark.parametrize(
    "code",
    [
        'def f(x):\n    return "\\ud800"\n',  # a returned string
        'def f(x):\n    return {"\\udfff": 1}\n',  # a dict key
        'def f(x):\n    v = 1\n    for _ in range(300):\n        v = [v]\n    return v\n',  # deep nesting
    ],
)
def test_an_unsendable_return_value_is_the_users_runtime_error(client, code):
    # Catches: a return value the response cannot encode or pydantic cannot walk producing a
    # 500 or internal_error, which the API turns into a judge outage the user chose.
    response = client.post("/execute", json=body(code), headers=AUTH)

    assert response.status_code == 200
    assert response.json()["verdict"] == "runtime_error"


@pytest.mark.parametrize(
    "code",
    [
        'def f(x):\n    raise ValueError("bad \\ud800 input")\n',
        'def f(x):\n    print("out \\ud800")\n    return 1\n',
    ],
)
def test_unencodable_error_or_output_text_is_cleaned_and_shown(client, code):
    # Catches: an exception message or printed text with a lone surrogate failing the response,
    # or the user losing the message instead of seeing it with the bad character replaced.
    response = client.post("/execute", json=body(code), headers=AUTH)

    assert response.status_code == 200
    case = response.json()["cases"][0]
    assert "\ud800" not in json.dumps(case, ensure_ascii=False)
    assert "bad" in (case["error"] or "") or "out" in case["stdout"]


class ForgedTextSandbox:
    """Answers with a framed document holding a lone surrogate in a text field."""

    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult:
        nonce = json.loads(payload)["nonce"]
        doc = {"status": "ok", "error": None, "error_type": "\ud800", "cases": [
            {"id": "a", "status": "ok", "actual": 1, "stdout": "", "error": None, "error_type": None,
             "runtime_ms": 0}]}
        out = f"\n{begin_marker(nonce)}\n{json.dumps(doc)}\n{end_marker(nonce)}\n".encode()
        return SandboxResult(stdout=out, exit_code=0, wall_ms=10)

    def health(self) -> tuple[bool, bool]:
        return True, True


def test_a_forged_document_with_unencodable_text_is_a_corrupt_report(settings):
    # Catches: text fields the harness would have cleaned, forged straight into the document.
    response = execute(FunctionExecuteRequest.model_validate(body("def f(x):\n    return 1\n")), ForgedTextSandbox(),
                       settings)

    assert response.verdict == "runtime_error"
    response.model_dump_json()  # encodes without error


def test_truncate_always_returns_encodable_text():
    # Catches: short text skipping the cleanup that only the truncating branch applied.
    assert _truncate("short \ud800 text", 1_000).encode("utf-8")
    assert _truncate("x" * 50 + "\ud800", 10).encode("utf-8")
