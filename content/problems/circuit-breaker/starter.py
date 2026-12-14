import numpy as np


def circuit_breaker(
    times_ms: list[int],
    successes: list[bool],
    failure_limit: int,
    probe_limit: int,
    cooldown_ms: int,
) -> dict[str, list[bool] | list[str]]:
    """Return each admission decision and the resulting breaker state."""
    # Write code here
    pass
