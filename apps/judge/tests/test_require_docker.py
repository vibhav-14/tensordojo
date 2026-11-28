import pytest

import conftest


def test_missing_docker_fails_when_required(monkeypatch):
    # Catches: CI silently skipping every sandbox test because the image was not built.
    monkeypatch.setattr(conftest, "docker_unavailable_reason", lambda image: "no daemon")
    monkeypatch.setenv("JUDGE_REQUIRE_DOCKER", "1")
    with pytest.raises(pytest.fail.Exception, match="no daemon"):
        conftest.require_docker("img")


def test_missing_docker_skips_by_default(monkeypatch):
    # Catches: contributors without Docker getting failures instead of a clear skip.
    monkeypatch.setattr(conftest, "docker_unavailable_reason", lambda image: "no daemon")
    monkeypatch.delenv("JUDGE_REQUIRE_DOCKER", raising=False)
    with pytest.raises(pytest.skip.Exception, match="no daemon"):
        conftest.require_docker("img")
