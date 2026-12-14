from collections import Counter
from fractions import Fraction


def best_split(
    values: list[int],
    labels: list[int],
) -> dict[str, float]:
    """Find the smallest midpoint maximising Gini impurity reduction."""
    n = len(values)
    counts = Counter(labels)
    left = Counter()
    right = counts.copy()
    left_squares = 0
    right_squares = sum(count ** 2 for count in counts.values())
    parent_purity = Fraction(right_squares, n * n)
    best_gain = None
    threshold = None
    rows = sorted(zip(values, labels))
    for size, (value, label) in enumerate(rows[:-1], start=1):
        # Changing one count by one also updates its square in constant time.
        left_squares += 2 * left[label] + 1
        right_squares -= 2 * right[label] - 1
        left[label] += 1
        right[label] -= 1
        next_value = rows[size][0]
        if value == next_value:
            continue
        child_purity = Fraction(left_squares, size) + Fraction(right_squares, n - size)
        gain = child_purity / n - parent_purity
        if best_gain is None or gain > best_gain:
            best_gain = gain
            threshold = (value + next_value) / 2
    if best_gain is None:
        return {}
    return {"threshold": threshold, "gain": float(best_gain)}
