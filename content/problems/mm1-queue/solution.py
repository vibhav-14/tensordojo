def mm1_queue(
    interarrival_ms: list[int],
    service_ms: list[int],
) -> dict[str, list[int] | float]:
    """Return request waits and the time-averaged waiting queue length."""
    arrival = 0
    finish = 0
    waits = []
    for gap, duration in zip(interarrival_ms, service_ms):
        arrival += gap
        start = max(arrival, finish)
        waits.append(start - arrival)
        finish = start + duration

    # Each request contributes its entire wait to the area under the curve.
    mean = sum(waits) / finish if waits else 0.0
    return {"waits_ms": waits, "mean_queue_length": mean}
