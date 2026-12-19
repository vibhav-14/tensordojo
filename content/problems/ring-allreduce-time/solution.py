def ring_allreduce_time(
    message_bytes: int,
    devices: int,
    bandwidth_bytes_per_second: int,
    latency_us: float,
) -> float:
    """Estimate the elapsed time of a ring all-reduce in microseconds."""
    steps = 2 * (devices - 1)
    chunk_bytes = message_bytes / devices
    transfer_us = chunk_bytes / bandwidth_bytes_per_second * 1_000_000
    return steps * (latency_us + transfer_us)
