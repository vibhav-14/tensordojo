def percentile_latency(samples_ms: list[float]) -> dict[str, float]:
    """Return the nearest-rank p50, p95, and p99 in milliseconds."""
    ranks = (("p50", 50), ("p95", 95), ("p99", 99))
    if not samples_ms:
        return {}

    ordered = sorted(samples_ms)
    count = len(ordered)
    # Ceiling division gives the one-based rank before converting to a list index.
    return {name: ordered[(count * percent + 99) // 100 - 1] for name, percent in ranks}
