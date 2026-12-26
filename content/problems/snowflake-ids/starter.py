import numpy as np


def snowflake_ids(
    clock_ms: list[int],
    datacenter_id: int,
    worker_id: int,
    sequence_bits: int,
) -> list[str]:
    """Return the ID each request gets, or "rejected" when the clock went backwards."""
    # Write code here
    pass
