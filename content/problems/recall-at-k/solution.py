def recall_at_k(
    exact: list[int],
    approximate: list[int],
    k: int,
) -> float:
    """Measure the fraction of the exact top k recovered by the approximate top k."""
    target = set(exact[:k])
    if not target:
        return 0.0
    hits = target.intersection(approximate[:k])
    return len(hits) / len(target)
