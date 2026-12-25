def self_host_breakeven(
    fleet_cents: int,
    api_rate: int,
    local_rate: int,
) -> int:
    """Find the smallest monthly token count for which the fleet costs strictly less."""
    saving = api_rate - local_rate
    if saving <= 0:
        return -1
    return fleet_cents * 1_000_000 // saving + 1
