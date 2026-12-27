def vegas_limit(
    rtts_ms: list[int],
    in_flight: list[int],
    dropped: list[bool],
    initial_limit: int,
    max_limit: int,
) -> list[int]:
    """Return the concurrency limit after each finished request."""
    limit = initial_limit
    best = None
    limits = []
    for rtt, load, drop in zip(rtts_ms, in_flight, dropped):
        if best is None or rtt < best:
            best = rtt
        else:
            step = max(1, len(str(limit)) - 1)  # floor(log10(limit)), at least 1
            queue = -(-limit * (rtt - best) // rtt)  # exact ceiling
            if drop:
                limit -= step
            elif 2 * load >= limit:
                if queue <= step:
                    limit += 6 * step
                elif queue < 3 * step:
                    limit += step
                elif queue > 6 * step:
                    limit -= step
            limit = max(1, min(max_limit, limit))
        limits.append(limit)
    return limits
