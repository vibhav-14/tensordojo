"""Service settings, read once from environment variables at startup.

Every rule is checked when a Settings is built, however it is built, so an
unsafe combination can never reach the running service.
"""

from __future__ import annotations

import ipaddress
import re
from collections.abc import Mapping
from dataclasses import dataclass

DEV_DEFAULT_SECRET = "dev-only-judge-secret"
MIN_SECRET_LENGTH = 16
ENVIRONMENTS = ("development", "production")
SANDBOXES = ("docker", "local-unsafe")
DEFAULT_ALLOWED_HOSTS = ("localhost", "127.0.0.1", "[::1]")
INSTANCE_ID_PATTERN = re.compile(r"[a-z0-9]{1,32}")


class ConfigError(ValueError):
    """The environment does not describe a configuration the service can run with."""


@dataclass(frozen=True)
class Settings:
    environment: str = "production"
    secret: str = ""
    host: str = "127.0.0.1"
    port: int = 4100
    allowed_hosts: tuple[str, ...] = DEFAULT_ALLOWED_HOSTS
    max_time_ms: int = 30_000
    max_memory_mb: int = 512
    max_concurrent: int = 4
    max_queue: int = 16
    runner_image: str = "tensordojo-runner:py312"
    docker_runtime: str | None = None
    startup_grace_ms: int = 3_000
    sandbox: str = "docker"
    instance_id: str | None = None

    def __post_init__(self) -> None:
        if self.environment not in ENVIRONMENTS:
            raise ConfigError(f"JUDGE_ENV must be one of {', '.join(ENVIRONMENTS)}, got {self.environment!r}")
        if self.sandbox not in SANDBOXES:
            raise ConfigError(f"JUDGE_SANDBOX must be one of {', '.join(SANDBOXES)}, got {self.sandbox!r}")
        if len(self.secret) < MIN_SECRET_LENGTH:
            raise ConfigError(f"JUDGE_SECRET must be at least {MIN_SECRET_LENGTH} characters")
        if self.environment == "production" and self.using_dev_secret:
            raise ConfigError("JUDGE_SECRET must not be the development default when JUDGE_ENV=production")
        if self.sandbox == "local-unsafe" and self.environment != "development":
            raise ConfigError("JUDGE_SANDBOX=local-unsafe is only allowed with JUDGE_ENV=development")
        if (self.using_dev_secret or self.sandbox == "local-unsafe") and not _is_loopback(self.host):
            raise ConfigError(f"JUDGE_HOST={self.host} is not a loopback address; the development secret "
                              "and the local-unsafe sandbox may only listen on loopback")
        if self.instance_id is not None and not INSTANCE_ID_PATTERN.fullmatch(self.instance_id):
            raise ConfigError("JUDGE_INSTANCE_ID must be 1-32 lowercase letters or digits")
        if not self.allowed_hosts:
            raise ConfigError("JUDGE_ALLOWED_HOSTS must name at least one host")

    @property
    def using_dev_secret(self) -> bool:
        return self.secret == DEV_DEFAULT_SECRET

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> Settings:
        environment = env.get("JUDGE_ENV", cls.environment)
        secret = env.get("JUDGE_SECRET", "")
        if environment == "production" and not secret:
            raise ConfigError("JUDGE_SECRET must be set when JUDGE_ENV=production")
        if environment == "development" and not secret:
            secret = DEV_DEFAULT_SECRET
        sandbox = env.get("JUDGE_SANDBOX", cls.sandbox)
        if sandbox == "local-unsafe" and env.get("JUDGE_ALLOW_UNSAFE_LOCAL") != "1":
            raise ConfigError("JUDGE_SANDBOX=local-unsafe runs submissions with NO isolation; "
                              "set JUDGE_ALLOW_UNSAFE_LOCAL=1 to confirm this is a trusted dev machine")
        return cls(
            environment=environment,
            secret=secret,
            host=env.get("JUDGE_HOST", cls.host),
            port=_int(env, "JUDGE_PORT", cls.port),
            allowed_hosts=_hosts(env.get("JUDGE_ALLOWED_HOSTS")),
            max_time_ms=_int(env, "JUDGE_MAX_TIME_MS", cls.max_time_ms),
            max_memory_mb=_int(env, "JUDGE_MAX_MEMORY_MB", cls.max_memory_mb),
            max_concurrent=_int(env, "JUDGE_MAX_CONCURRENT", cls.max_concurrent),
            max_queue=_int(env, "JUDGE_MAX_QUEUE", cls.max_queue, minimum=0),
            runner_image=env.get("JUDGE_RUNNER_IMAGE", cls.runner_image),
            docker_runtime=env.get("JUDGE_DOCKER_RUNTIME") or None,
            startup_grace_ms=_int(env, "JUDGE_STARTUP_GRACE_MS", cls.startup_grace_ms, minimum=0),
            sandbox=sandbox,
            instance_id=env.get("JUDGE_INSTANCE_ID") or None,
        )


def _is_loopback(host: str) -> bool:
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def _hosts(raw: str | None) -> tuple[str, ...]:
    """Parse JUDGE_ALLOWED_HOSTS; bare IPv6 literals get the brackets a Host header carries."""
    if raw is None:
        return DEFAULT_ALLOWED_HOSTS
    hosts = [h.strip().lower() for h in raw.split(",") if h.strip()]
    return tuple(f"[{h}]" if ":" in h and not h.startswith("[") else h for h in hosts)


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
