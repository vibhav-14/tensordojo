def jump_hash(keys: list[int], buckets: int) -> list[int]:
    """Return the bucket that jump consistent hashing gives each key."""
    result = []
    for state in keys:
        bucket, target = 0, 0
        while target < buckets:
            bucket = target
            state = (2862933555777941757 * state + 1) % 2**64
            target = (bucket + 1) * 2**31 // (state // 2**33 + 1)
        result.append(bucket)
    return result
