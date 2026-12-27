import numpy as np


def min_diff_loss(
    labels: list[int],
    predictions: list[float],
    sensitive: list[bool],
    loss_weight: float,
    kernel_length: float,
) -> dict:
    """Return the cross-entropy, the MinDiff penalty and the total loss."""
    y, p = np.asarray(labels, dtype=float), np.asarray(predictions, dtype=float)
    sensitive = np.asarray(sensitive, dtype=bool)
    cross_entropy = -np.mean(y * np.log(p) + (1 - y) * np.log(1 - p))

    # The penalty compares only the positively labeled examples of both groups.
    a, b = p[(y == 1) & sensitive], p[(y == 1) & ~sensitive]

    def mean_kernel(left, right):
        return np.mean(np.exp(-(((left[:, None] - right) / kernel_length) ** 2)))

    penalty = mean_kernel(a, a) - 2 * mean_kernel(a, b) + mean_kernel(b, b)
    return {
        "cross_entropy": cross_entropy,
        "min_diff": penalty,
        "total": cross_entropy + loss_weight * penalty,
    }
