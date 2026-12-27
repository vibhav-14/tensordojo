EPOCH_MS = 1288834974657


def snowflake_ids(
    clock_ms: list[int],
    datacenter_id: int,
    worker_id: int,
    sequence_bits: int,
) -> list[str]:
    """Return the ID each request gets, or "rejected" when the clock went backwards."""
    machine = datacenter_id << 5 | worker_id
    last, sequence = -1, 0
    ids = []
    for now in clock_ms:
        if now < last:
            ids.append("rejected")
            continue
        if now == last:
            sequence = (sequence + 1) % 2**sequence_bits
            if sequence == 0:
                now += 1  # the counter is full: wait for the next millisecond
        else:
            sequence = 0
        last = now
        ids.append(str(((now - EPOCH_MS) << 10 | machine) << sequence_bits | sequence))
    return ids
