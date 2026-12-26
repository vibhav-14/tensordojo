from collections import Counter


def cohens_kappa(
    left: list[int],
    right: list[int],
) -> float:
    """Measure agreement beyond chance for two lists of category labels."""
    n = len(left)
    if not n:
        return 0.0
    a, b = Counter(left), Counter(right)
    matches = sum(x == y for x, y in zip(left, right))
    chance_pairs = sum(count * b[label] for label, count in a.items())
    if chance_pairs == n * n:
        return 1.0
    return (n * matches - chance_pairs) / (n * n - chance_pairs)
