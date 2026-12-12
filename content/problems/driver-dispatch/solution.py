def driver_dispatch(
    drivers: list[list[int]], requests: list[list[int]], tick: int
) -> list[int]:
    # A driver's next position is usable only once their current trip ends.
    fleet = [(0, x, y) for x, y in drivers]
    waits = [0] * len(requests)
    pending = set(range(len(requests)))
    now = 0
    while pending:
        earliest = max(min(requests[i][0] for i in pending), min(t for t, _, _ in fleet))
        now = max(now, (earliest + tick - 1) // tick * tick)
        waiting = [i for i in pending if requests[i][0] <= now]
        idle = [j for j, (free, _, _) in enumerate(fleet) if free <= now]
        while waiting and idle:
            distance, arrival, i, j = min(
                (
                    abs(fleet[j][1] - requests[i][1]) + abs(fleet[j][2] - requests[i][2]),
                    requests[i][0],
                    i,
                    j,
                )
                for i in waiting
                for j in idle
            )
            _, x, y, end_x, end_y = requests[i]
            pickup = now + distance
            waits[i] = pickup - arrival
            fleet[j] = (pickup + abs(end_x - x) + abs(end_y - y), end_x, end_y)
            idle.remove(j)
            waiting.remove(i)
            pending.remove(i)
        now += tick
    return waits
