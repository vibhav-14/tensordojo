import math


def cautious_limiter(
    events: list[list[str]],
    initial_limit: int,
) -> dict[str, list[bool] | list[float]]:
    """Replay request events and return admissions and limits."""
    limit = float(initial_limit)
    busy_at_start = {}  # running request -> requests in flight when it was admitted
    admitted = []
    limits = []
    for action, request in events:
        if action == "start":
            admitted.append(len(busy_at_start) < math.floor(limit))
            if admitted[-1]:
                busy_at_start[request] = len(busy_at_start) + 1
        elif request in busy_at_start:
            busy = busy_at_start.pop(request)
            backed_off = math.floor(limit * 0.9)
            if action == "drop":
                limit = max(1.0, float(backed_off))
            elif action == "success" and busy >= backed_off:
                limit += 1 / limit
        limits.append(limit)
    return {"admitted": admitted, "limits": limits}
