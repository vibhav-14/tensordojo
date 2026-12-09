def kv_cache_memory(
    layers: int,
    kv_heads: int,
    head_size: int,
    dtype_bytes: int,
    context_length: int,
) -> dict[str, int]:
    """Byte counts keyed by bytes_per_token and bytes_per_request."""
    bytes_per_token = 2 * layers * kv_heads * head_size * dtype_bytes
    return {
        "bytes_per_token": bytes_per_token,
        "bytes_per_request": bytes_per_token * context_length,
    }
