def capacity_estimate(
    daily_users: int,
    requests_per_user: int,
    payload_bytes: int,
    peak_factor: int,
    server_rps: int,
) -> dict[str, float | int]:
    """Estimate upload rates, annual storage and peak server count."""
    daily = daily_users * requests_per_user
    peak_daily_equivalent = daily * peak_factor
    capacity = server_rps * 86400
    return {
        "average_rps": daily / 86400,
        "peak_rps": peak_daily_equivalent / 86400,
        "yearly_bytes": daily * payload_bytes * 365,
        "servers": (peak_daily_equivalent + capacity - 1) // capacity,
    }
