def gradient_limit(
    rtts_ms: list[int],
    in_flight: list[int],
    initial_limit: int,
    min_limit: int,
    max_limit: int,
) -> list[float]:
    """Return the concurrency limit after each finished request."""
    limit = float(initial_limit)
    usual = total = 0.0
    limits = []
    for i, (rtt, load) in enumerate(zip(rtts_ms, in_flight)):
        if i < 10:
            total += rtt
            usual = total / (i + 1)
        else:
            usual += (rtt - usual) * 2 / 601
        gradient = max(0.5, min(1.0, 1.5 * usual / rtt))
        if usual > 2 * rtt:
            usual *= 0.95
        if load >= limit / 2:
            limit = 0.8 * limit + 0.2 * (limit * gradient + 4)
            limit = max(min_limit, min(max_limit, limit))
        limits.append(limit)
    return limits
