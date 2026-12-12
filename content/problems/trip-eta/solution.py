from heapq import heappop, heappush


def trip_eta(
    roads: list[list[int]], start: int, end: int, departure_min: int
) -> int:
    graph = {}
    for source, target, length, base, hour, special in roads:
        graph.setdefault(source, []).append((target, length, base, hour, special))

    best = {start: departure_min}
    queue = [(departure_min, start)]
    while queue:
        time, node = heappop(queue)
        if time != best[node]:
            continue
        if node == end:
            return time - departure_min

        for target, length, base, hour, special in graph.get(node, []):
            # For each speed only its first available departure can be optimal.
            minute_of_day = time % 1440
            if minute_of_day // 60 == hour:
                next_base = time + 60 - time % 60
                next_special = time
            else:
                next_base = time
                next_special = time + (60 * hour - minute_of_day) % 1440
            arrival = min(
                next_base + (length + base - 1) // base,
                next_special + (length + special - 1) // special,
            )
            if target not in best or arrival < best[target]:
                best[target] = arrival
                heappush(queue, (arrival, target))
    return -1
