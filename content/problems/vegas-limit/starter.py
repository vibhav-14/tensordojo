import numpy as np


def vegas_limit(
    rtts_ms: list[int],
    in_flight: list[int],
    dropped: list[bool],
    initial_limit: int,
    max_limit: int,
) -> list[int]:
    """Return the concurrency limit after each finished request."""
    # Write code here
    pass
