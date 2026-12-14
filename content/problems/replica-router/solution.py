def replica_router(
    requests: list[list[int]], replica_count: int, tokens_per_ms: int
) -> dict[str, list[int]]:
    # Measure finish positions in units of one token processed per replica.
    finish_at_work = [0] * replica_count
    assignments = [0] * len(requests)
    peak_loads = [0] * replica_count
    order = sorted(range(len(requests)), key=lambda index: requests[index][0])

    for index in order:
        time_ms, tokens = requests[index]
        elapsed_work = time_ms * tokens_per_ms

        def outstanding(replica: int) -> int:
            return max(0, finish_at_work[replica] - elapsed_work)

        chosen = min(range(replica_count), key=outstanding)
        new_load = outstanding(chosen) + tokens
        finish_at_work[chosen] = elapsed_work + new_load
        assignments[index] = chosen
        peak_loads[chosen] = max(peak_loads[chosen], new_load)

    return {"assignments": assignments, "peak_loads": peak_loads}
