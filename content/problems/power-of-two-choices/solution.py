from heapq import heappop, heappush


def power_of_two_choices(
    servers: int,
    arrivals_ms: list[int],
    durations_ms: list[int],
    choices: list[list[int]],
) -> dict[str, list[int] | int]:
    """Replay both placement policies and compare peak per-server concurrency."""
    balanced = [0] * servers
    random = [0] * servers
    assignments = []
    balanced_peak = random_peak = 0
    finishes = []
    for start, duration, (a, b) in zip(arrivals_ms, durations_ms, choices):
        while finishes and finishes[0][0] <= start:
            _, chosen, first = heappop(finishes)
            balanced[chosen] -= 1
            random[first] -= 1

        node = min((a, b), key=lambda i: (balanced[i], i))
        assignments.append(node)
        balanced[node] += 1
        random[a] += 1
        balanced_peak = max(balanced_peak, balanced[node])
        random_peak = max(random_peak, random[a])
        heappush(finishes, (start + duration, node, a))

    return {
        "assignments": assignments,
        "two_choice_peak": balanced_peak,
        "random_peak": random_peak,
    }
