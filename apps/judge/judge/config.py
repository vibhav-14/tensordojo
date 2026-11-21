"""Service settings, read once from environment variables at startup."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass

DEV_DEFAULT_SECRET = "dev-only-judge-secret"
MIN_SECRET_LENGTH = 16
ENVIRONMENTS = ("development", "production")
SANDBOXES = ("docker", "local-unsafe")


class ConfigError(ValueError):
    """The environment does not describe a configuration the service can run with."""


@dataclass(frozen=True)
class Settings:
    environment: str = "production"
    secret: str = ""
    host: str = "127.0.0.1"
    port: int = 4100
    max_time_ms: int = 30_000
    max_memory_mb: int = 512
    max_concurrent: int = 4
    max_queue: int = 16
    runner_image: str = "tensordojo-runner:py312"
    docker_runtime: str | None = None
    startup_grace_ms: int = 3_000
    sandbox: str = "docker"
    using_dev_secret: bool = False

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> Settings:
        environment = env.get("JUDGE_ENV", cls.environment)
        if environment not in ENVIRONMENTS:
            raise ConfigError(f"JUDGE_ENV must be one of {', '.join(ENVIRONMENTS)}, got {environment!r}")
        secret = env.get("JUDGE_SECRET", "")
        using_dev_secret = False
        if environment == "production":
            if not secret:
                raise ConfigError("JUDGE_SECRET must be set when JUDGE_ENV=production")
            if len(secret) < MIN_SECRET_LENGTH or secret == DEV_DEFAULT_SECRET:
                raise ConfigError(f"JUDGE_SECRET must be at least {MIN_SECRET_LENGTH} characters "
                                  "and not the development default")
        elif not secret:
            secret, using_dev_secret = DEV_DEFAULT_SECRET, True
        sandbox = env.get("JUDGE_SANDBOX", cls.sandbox)
        if sandbox not in SANDBOXES:
            raise ConfigError(f"JUDGE_SANDBOX must be one of {', '.join(SANDBOXES)}, got {sandbox!r}")
        if sandbox == "local-unsafe" and env.get("JUDGE_ALLOW_UNSAFE_LOCAL") != "1":
            raise ConfigError("JUDGE_SANDBOX=local-unsafe runs submissions with NO isolation; "
                              "set JUDGE_ALLOW_UNSAFE_LOCAL=1 to confirm this is a trusted dev machine")
        return cls(
            environment=environment,
            secret=secret,
            host=env.get("JUDGE_HOST", cls.host),
            port=_int(env, "JUDGE_PORT", cls.port),
            max_time_ms=_int(env, "JUDGE_MAX_TIME_MS", cls.max_time_ms),
            max_memory_mb=_int(env, "JUDGE_MAX_MEMORY_MB", cls.max_memory_mb),
            max_concurrent=_int(env, "JUDGE_MAX_CONCURRENT", cls.max_concurrent),
            max_queue=_int(env, "JUDGE_MAX_QUEUE", cls.max_queue, minimum=0),
            runner_image=env.get("JUDGE_RUNNER_IMAGE", cls.runner_image),
            docker_runtime=env.get("JUDGE_DOCKER_RUNTIME") or None,
            startup_grace_ms=_int(env, "JUDGE_STARTUP_GRACE_MS", cls.startup_grace_ms, minimum=0),
            sandbox=sandbox,
            using_dev_secret=using_dev_secret,
        )


def _int(env: Mapping[str, str], name: str, default: int, minimum: int = 1) -> int:
    raw = env.get(name)
    if raw is None or raw == "":
        return default
    try:
        value = int(raw)
    except ValueError:
        raise ConfigError(f"{name} must be an integer, got {raw!r}") from None
    if value < minimum:
        raise ConfigError(f"{name} must be at least {minimum}, got {value}")
    return value
