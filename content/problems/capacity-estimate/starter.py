import numpy as np


def capacity_estimate(
    daily_users: int,
    requests_per_user: int,
    payload_bytes: int,
    peak_factor: int,
    server_rps: int,
) -> dict[str, float | int]:
    """Estimate upload rates, annual storage and peak server count."""
    # Write code here
    pass
