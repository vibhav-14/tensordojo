def cascade_route(
    confidence: list[float],
    first_correct: list[int],
    second_correct: list[int],
    threshold: float,
    first_cost: int,
    second_cost: int,
) -> dict[str, float]:
    """Evaluate a two-stage cascade on a labelled batch of tickets."""
    correct = extra = 0
    for score, first, second in zip(confidence, first_correct, second_correct):
        if score < threshold:
            extra += 1
            correct += second
        else:
            correct += first
    n = len(confidence)
    return {
        "cost_cents": n * first_cost + extra * second_cost,
        "accuracy": correct / n if n else 0.0,
    }
