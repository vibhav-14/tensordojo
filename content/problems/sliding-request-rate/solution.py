from collections import Counter


def sliding_request_rate(
    times_ms: list[int],
    clients: list[str],
    interval_ms: int,
) -> list[float]:
    """Return each client's estimated request rate right after each request."""
    previous, current = Counter(), Counter()
    start = 0
    rates = []
    for now, client in zip(times_ms, clients):
        passed = now - start
        if passed >= interval_ms:
            previous = current if passed < 2 * interval_ms else Counter()
            current = Counter()
            start = now
        current[client] += 1
        left = 1 - (now - start) / interval_ms
        estimate = previous[client] * left + current[client]
        rates.append(estimate * 1000 / interval_ms)
    return rates
