def partition_skew(
    partitions: int,
    frequencies: list[list[int]],
) -> dict[str, list[int] | float]:
    """Accumulate sensor events and compare the busiest partition with the mean."""
    loads = [0] * partitions
    for key, count in frequencies:
        loads[key % partitions] += count
    total = sum(loads)
    skew = max(loads) * partitions / total if total else 0.0
    return {"loads": loads, "skew": skew}
