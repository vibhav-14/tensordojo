def fit_context(
    scores: list[float],
    lengths: list[int],
    budget: int,
) -> list[int]:
    """Select complete snippets in priority order without exceeding the token budget."""
    order = sorted(range(len(scores)), key=lambda i: (-scores[i], lengths[i], i))
    chosen = []
    for i in order:
        if lengths[i] <= budget:
            chosen.append(i)
            budget -= lengths[i]
    return chosen
