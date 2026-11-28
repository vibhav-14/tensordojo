"""HTTP seam: auth, validation, size caps, health and the busy queue."""

import asyncio
import threading

import httpx
import pytest
from fastapi.testclient import TestClient

from judge.app import create_app
from judge.config import Settings
from judge.models import MAX_BODY_BYTES, MAX_CODE_BYTES
from judge.sandbox import RunLimits, SandboxResult

from conftest import TEST_HOSTS, TEST_SECRET

GOOD = {"language": "python", "code": "def f(x):\n    return x\n", "function_name": "f",
        "cases": [{"id": "a", "inputs": {"x": 1}, "expected": 1}]}
AUTH = {"X-Judge-Secret": TEST_SECRET}


@pytest.fixture
def client(settings, local_sandbox):
    return TestClient(create_app(settings, local_sandbox))


def test_execute_returns_the_graded_response(client):
    # Catches: the route not wiring request -> executor -> JSON response.
    response = client.post("/execute", json=GOOD, headers=AUTH)
    assert response.status_code == 200
    body = response.json()
    assert body["verdict"] == "accepted"
    assert set(body) == {"verdict", "passed", "total", "runtime_ms", "cases", "stderr"}
    assert set(body["cases"][0]) == {"id", "status", "actual", "expected", "stdout", "error", "runtime_ms"}


@pytest.mark.parametrize("headers", [{}, {"X-Judge-Secret": "wrong"}, {"X-Judge-Secret": TEST_SECRET + "x"}])
def test_execute_rejects_a_missing_or_wrong_secret(client, local_sandbox, headers):
    # Catches: anyone who can reach the port running code on the host's Docker.
    response = client.post("/execute", json=GOOD, headers=headers)
    assert response.status_code == 401
    assert local_sandbox.payloads == []


@pytest.mark.parametrize(
    "change",
    [
        {"language": "javascript"},
        {"function_name": "not valid"},
        {"function_name": "class"},
        {"cases": []},
        {"cases": [{"id": "a", "inputs": {"x": 1}}]},  # no expected and no reference_code
        {"cases": [{"id": "a", "inputs": {"x": 1}, "expected": 1}] * 2},  # duplicate ids
        {"cases": [{"id": str(i), "inputs": {}, "expected": 1} for i in range(101)]},
        {"cases": [{"id": "a", "inputs": {"not-an-identifier": 1}, "expected": 1}]},
        {"code": "x" * (MAX_CODE_BYTES + 1)},
        {"reference_code": "x" * (MAX_CODE_BYTES + 1)},
        {"surprise": True},
        {"limits": {"time_ms": 0}},
        {"tolerance": {"rtol": -1}},
    ],
)
def test_execute_rejects_invalid_requests_with_422(client, local_sandbox, change):
    # Catches: malformed or oversized requests reaching a sandbox.
    response = client.post("/execute", json={**GOOD, **change}, headers=AUTH)
    assert response.status_code == 422
    assert response.json()["error"] == "invalid_request"
    assert local_sandbox.payloads == []


def test_execute_rejects_nan_in_expected(client):
    # Catches: a NaN expected value producing a response that is not valid JSON.
    body = '{"language":"python","code":"def f():\\n  return 1\\n","function_name":"f",' \
           '"cases":[{"id":"a","inputs":{},"expected":NaN}]}'
    response = client.post("/execute", content=body, headers={**AUTH, "content-type": "application/json"})
    assert response.status_code == 422


def test_explicit_null_expected_is_a_real_expected_value(client):
    # Catches: `"expected": null` treated as missing, so a None-returning function needs a reference.
    body = {**GOOD, "code": "def f(x):\n    return None\n", "cases": [{"id": "a", "inputs": {"x": 1}, "expected": None}]}
    response = client.post("/execute", json=body, headers=AUTH)
    assert response.status_code == 200
    assert response.json()["verdict"] == "accepted"


def test_execute_rejects_a_body_over_the_cap(client, local_sandbox):
    # Catches: a multi-megabyte body being buffered and parsed.
    big = {**GOOD, "cases": [{"id": "a", "inputs": {"x": "y" * MAX_BODY_BYTES}, "expected": 1}]}
    response = client.post("/execute", json=big, headers=AUTH)
    assert response.status_code == 413
    assert local_sandbox.payloads == []


def test_health_reports_the_backend_and_docker_state(client):
    # Catches: the API unable to tell a Docker-backed judge from an unsafe local one.
    assert client.get("/health").json() == {"ok": True, "docker": False, "runner_image": False,
                                            "sandbox": "local-unsafe"}


class BlockingSandbox:
    def __init__(self) -> None:
        self.release = threading.Event()
        self.started = 0

    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult:
        self.started += 1
        self.release.wait(timeout=10)
        return SandboxResult(stdout=b"", exit_code=0)

    def health(self) -> tuple[bool, bool]:
        return True, True


def test_returns_503_immediately_when_the_queue_is_full():
    # Catches: a burst of requests piling up unbounded instead of being shed.
    settings = Settings(environment="production", secret=TEST_SECRET, max_concurrent=1, max_queue=1,
                        allowed_hosts=TEST_HOSTS)
    sandbox = BlockingSandbox()
    app = create_app(settings, sandbox)

    async def scenario():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://judge") as client:
            running = asyncio.create_task(client.post("/execute", json=GOOD, headers=AUTH))
            await _until(lambda: sandbox.started == 1)
            waiting = asyncio.create_task(client.post("/execute", json=GOOD, headers=AUTH))
            await asyncio.sleep(0.05)  # let the second request reach the queue
            shed = await asyncio.wait_for(client.post("/execute", json=GOOD, headers=AUTH), timeout=5)
            sandbox.release.set()
            return shed, await running, await waiting

    shed, first, second = asyncio.run(scenario())
    assert (shed.status_code, shed.json()) == (503, {"error": "busy"})
    assert first.status_code == 200 and second.status_code == 200
    assert sandbox.started == 2


async def _until(condition, timeout=5.0):
    loop = asyncio.get_running_loop()
    end = loop.time() + timeout
    while not condition():
        if loop.time() > end:
            raise AssertionError("condition not reached")
        await asyncio.sleep(0.01)


@pytest.mark.parametrize(("host", "status"), [("evil.example", 400), ("rebind.attacker.test:4100", 400),
                                              ("127.0.0.1:4100", 200), ("localhost", 200), ("[::1]:4100", 200)])
def test_host_header_must_be_allowed(local_sandbox, host, status):
    # Catches: DNS rebinding, where a browser page under an attacker's name that
    # resolves to 127.0.0.1 calls the judge with the public dev secret.
    settings = Settings(environment="development", secret=TEST_SECRET)
    client = TestClient(create_app(settings, local_sandbox))
    assert client.get("/health", headers={"host": host}).status_code == status
