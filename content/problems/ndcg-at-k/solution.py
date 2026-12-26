import math


def ndcg_at_k(
    grades: list[int],
    k: int,
) -> float:
    """Compare the gain of the displayed prefix with the best possible prefix."""
    def gain(order: list[int]) -> float:
        return sum(
            (2**grade - 1) / math.log2(rank + 1)
            for rank, grade in enumerate(order[:k], start=1)
        )

    ideal = gain(sorted(grades, reverse=True))
    return gain(grades) / ideal if ideal else 0.0
