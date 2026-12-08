def latency_metrics(send_ms: int, token_times_ms: list[int]) -> dict[str, int | float]:
    """TTFT, TPOT and end-to-end latency keyed by ttft_ms, tpot_ms and end_to_end_ms."""
    if not token_times_ms:
        return {}

    first = token_times_ms[0]
    last = token_times_ms[-1]
    intervals = len(token_times_ms) - 1
    metrics: dict[str, int | float] = {
        "ttft_ms": first - send_ms,
        "end_to_end_ms": last - send_ms,
    }
    if intervals:
        metrics["tpot_ms"] = (last - first) / intervals
    return metrics
