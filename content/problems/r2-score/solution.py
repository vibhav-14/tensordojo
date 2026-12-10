import numpy as np


def r2_score(y_true: list[float], y_pred: list[float]) -> float:
    """The coefficient of determination with a guard for constant targets."""
    observed = np.asarray(y_true, dtype=float)
    predicted = np.asarray(y_pred, dtype=float)
    if np.all(observed == observed[0]):
        return float(np.array_equal(observed, predicted))

    residual = observed - predicted
    centered = observed - observed.mean()
    return float(1 - np.dot(residual, residual) / np.dot(centered, centered))
