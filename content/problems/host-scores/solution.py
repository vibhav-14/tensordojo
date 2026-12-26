import math

PENALTY = {"start": 0, "ok": 0, "client_error": 0.1, "server_error": 10}


def host_scores(
    times_s: list[int],
    events: list[str],
    hosts: list[int],
    host_count: int,
) -> list[list[int]]:
    """Return the score of every server after each event."""
    in_flight = [0] * host_count
    failures = [0.0] * host_count
    ticks = 0
    scores = []
    for now, event, host in zip(times_s, events, hosts):
        decay = 0.5 ** ((now // 3 - ticks) / 10)
        ticks = now // 3
        failures = [value * decay for value in failures]
        in_flight[host] += 1 if event == "start" else -1
        failures[host] += PENALTY[event]
        scores.append([n + math.floor(f + 0.5) for n, f in zip(in_flight, failures)])
    return scores
