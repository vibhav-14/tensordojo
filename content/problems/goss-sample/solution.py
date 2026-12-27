def goss_sample(
    gradients: list[float],
    hessians: list[float],
    top_k: int,
    other_k: int,
    draws: list[float],
) -> dict[str, list[int] | list[float]]:
    """Choose the rows for one boosting round and their weights."""
    n = len(gradients)
    scores = [abs(g * h) for g, h in zip(gradients, hessians)]
    threshold = sorted(scores, reverse=True)[top_k - 1]
    rows = []
    weights = []
    large = 0
    for row, (score, draw) in enumerate(zip(scores, draws)):
        if score >= threshold:
            large += 1
            weight = 1.0
        else:
            needed = other_k - (len(rows) - large)
            remaining = (n - row) - (top_k - large)
            if draw >= needed / remaining:
                continue
            weight = (n - top_k) / other_k
        rows.append(row)
        weights.append(weight)
    return {"rows": rows, "weights": weights}
