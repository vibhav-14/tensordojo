from math import log


def population_stability_index(
    reference: list[int],
    current: list[int],
    epsilon: float,
) -> float:
    """Compare two histograms after normalising each by its own total."""
    old_total, new_total = sum(reference), sum(current)
    score = 0.0
    for old, new in zip(reference, current):
        p = old / old_total if old else epsilon
        q = new / new_total if new else epsilon
        score += (q - p) * log(q / p)
    return score
