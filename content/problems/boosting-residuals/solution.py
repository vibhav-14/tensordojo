from fractions import Fraction


def boosting_residuals(
    values: list[int],
    targets: list[int],
    predictions: list[int],
    learning_rate: float,
) -> list[float]:
    """Fit a residual stump and apply one shrunk update."""
    n = len(values)
    if n == 0:
        return []
    residuals = [target - prediction for target, prediction in zip(targets, predictions)]
    total = sum(residuals)
    rows = sorted(zip(values, residuals))
    left_sum = 0
    best_score = None
    cutoff = None
    left_mean = right_mean = total / n
    for size, (value, residual) in enumerate(rows[:-1], start=1):
        left_sum += residual
        if value == rows[size][0]:
            continue
        right_sum = total - left_sum
        # Within-leaf squared error equals a fixed sum of squares minus this score.
        score = Fraction(left_sum ** 2, size) + Fraction(right_sum ** 2, n - size)
        if best_score is None or score > best_score:
            best_score = score
            cutoff = value
            left_mean = left_sum / size
            right_mean = right_sum / (n - size)

    updated = []
    for value, prediction in zip(values, predictions):
        correction = left_mean if cutoff is None or value <= cutoff else right_mean
        updated.append(prediction + learning_rate * correction)
    return updated
