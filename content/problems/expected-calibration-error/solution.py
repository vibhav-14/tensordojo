def expected_calibration_error(
    labels: list[int],
    probabilities: list[float],
    bins: int,
) -> float:
    """Measure calibration of positive-class probabilities."""
    if not labels:
        return 0.0
    gaps = [0.0] * bins
    for y, p in zip(labels, probabilities):
        index = min(int(p * bins), bins - 1)
        gaps[index] += p - y
    return sum(abs(gap) for gap in gaps) / len(labels)
