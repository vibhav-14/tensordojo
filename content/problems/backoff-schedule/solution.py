def backoff_schedule(base_ms: int, cap_ms: int, draws: list[float]) -> list[float]:
    """Return capped, jittered retry delays in milliseconds."""
    window = min(base_ms, cap_ms)
    delays = []
    for draw in draws:
        delays.append(window * draw)
        window = min(2 * window, cap_ms)
    return delays
