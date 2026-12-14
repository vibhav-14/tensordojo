def circuit_breaker(
    times_ms: list[int],
    successes: list[bool],
    failure_limit: int,
    probe_limit: int,
    cooldown_ms: int,
) -> dict[str, list[bool] | list[str]]:
    """Return each admission decision and the resulting breaker state."""
    state = "closed"
    failures = probes = 0
    probe_at = 0
    allowed = []
    states = []
    for time, success in zip(times_ms, successes):
        if state == "open" and time >= probe_at:
            state = "half-open"
            probes = 0

        allowed.append(state != "open")
        if state == "closed":
            failures = 0 if success else failures + 1
            if failures == failure_limit:
                state = "open"
                probe_at = time + cooldown_ms
        elif state == "half-open":
            if not success:
                state = "open"
                probe_at = time + cooldown_ms
            else:
                probes += 1
                if probes == probe_limit:
                    state = "closed"
                    failures = 0
        states.append(state)

    return {"allowed": allowed, "states": states}
