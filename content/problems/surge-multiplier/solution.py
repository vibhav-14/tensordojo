def surge_multiplier(
    zones: list[dict[str, int | float]], cap: float, alpha: float
) -> list[float]:
    """Update each zone's price multiplier independently."""
    multipliers = []
    for zone in zones:
        requests = zone["open_requests"]
        drivers = zone["idle_drivers"]
        previous = zone["previous"]
        if requests == 0:
            target = 1.0
        elif drivers == 0:
            target = cap
        else:
            target = min(cap, max(1.0, requests / drivers))
        smoothed = (1 - alpha) * previous + alpha * target
        multipliers.append(min(cap, max(1.0, smoothed)))
    return multipliers
