def token_bucket(times_ms: list[int], capacity: int, refill_per_second: int) -> list[bool]:
    """One admission decision per request, in input order."""
    credit = capacity * 1000
    bucket_limit = credit
    last_time = 0
    decisions = []
    for time in times_ms:
        credit = min(bucket_limit, credit + (time - last_time) * refill_per_second)
        last_time = time
        allowed = credit >= 1000
        if allowed:
            credit -= 1000
        decisions.append(allowed)
    return decisions
