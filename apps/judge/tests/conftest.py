from __future__ import annotations

import functools
import json
import os
import subprocess

import pytest

from judge.config import Settings
from judge.harness import begin_marker, end_marker
from judge.program_harness import frame_mac
from judge.sandbox import LocalUnsafeSandbox, RunLimits, SandboxResult

TEST_SECRET = "test-secret-0123456789"
# The runner image the Docker tests use: JUDGE_RUNNER_IMAGE, as for scripts/build-runner, so a
# branch can test its own image without replacing the shared default tag.
RUNNER_IMAGE = os.environ.get("JUDGE_RUNNER_IMAGE", Settings.runner_image)
# Host names the in-process test clients send (TestClient and httpx base URLs).
TEST_HOSTS = ("testserver", "judge")


class RecordingSandbox:
    """The real local-unsafe backend, recording every payload it is given."""

    def __init__(self, settings: Settings) -> None:
        self._inner = LocalUnsafeSandbox(settings)
        self.payloads: list[bytes] = []

    def run(self, payload: bytes, limits: RunLimits) -> SandboxResult:
        self.payloads.append(payload)
        return self._inner.run(payload, limits)

    def health(self) -> tuple[bool, bool]:
        return self._inner.health()

    def sweep(self) -> None:
        self._inner.sweep()


def signed_frame(payload: bytes, body: str) -> bytes:
    """A framed report body as a harness would write it for this payload: nonce and MAC included.

    Test sandboxes use it to stand for a document the harness itself got wrong (or one forged
    by code that had the key, which only local-unsafe allows), which the service must still
    bound and check."""
    sent = json.loads(payload)
    return f"\n{begin_marker(sent['nonce'])}\n{body}\n{frame_mac(body, sent['key'])}\n{end_marker(sent['nonce'])}\n".encode()


@pytest.fixture
def settings() -> Settings:
    return Settings(environment="development", secret=TEST_SECRET, sandbox="local-unsafe", startup_grace_ms=1_000,
                    allowed_hosts=TEST_HOSTS)


@pytest.fixture
def local_sandbox(settings) -> RecordingSandbox:
    return RecordingSandbox(settings)


@functools.cache
def docker_unavailable_reason(runner_image: str) -> str | None:
    """Why the Docker backend cannot be exercised here, or None if it can."""
    try:
        info = subprocess.run(["docker", "info", "--format", "{{.ServerVersion}}"],
                              capture_output=True, text=True, timeout=15, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        return f"docker CLI unusable: {exc}"
    if info.returncode != 0:
        return f"docker daemon unavailable (`docker info` failed): {info.stderr.strip() or info.stdout.strip()}"
    image = subprocess.run(["docker", "image", "inspect", runner_image], capture_output=True, timeout=15, check=False)
    if image.returncode != 0:
        return f"runner image {runner_image} missing: run `pnpm --filter @tensordojo/judge build:runner`"
    return None


def require_docker(runner_image: str) -> None:
    """Skip the calling test when Docker cannot be exercised here.

    With JUDGE_REQUIRE_DOCKER=1 (set in CI) the test fails instead, so a
    missing daemon or image cannot turn the sandbox tests into silent skips.
    """
    reason = docker_unavailable_reason(runner_image)
    if reason is None:
        return
    if os.environ.get("JUDGE_REQUIRE_DOCKER") == "1":
        pytest.fail(f"JUDGE_REQUIRE_DOCKER=1 but {reason}", pytrace=False)
    pytest.skip(reason)


def leftover_containers() -> list[str]:
    out = subprocess.run(["docker", "ps", "-a", "--filter", "name=tensordojo-run-", "--format", "{{.Names}}"],
                         capture_output=True, text=True, timeout=30, check=True).stdout
    return out.split()
