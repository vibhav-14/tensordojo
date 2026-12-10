def decode_time_lower_bound(weight_bytes: int, bandwidth_bytes_per_second: int) -> float:
    """Estimate the weight-read time in milliseconds per output token."""
    return 1000 * weight_bytes / bandwidth_bytes_per_second
