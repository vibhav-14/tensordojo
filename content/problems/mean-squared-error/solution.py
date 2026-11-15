import numpy as np


def mean_squared_error(y_true: list, y_pred: list) -> float:
    """Return the mean of the squared differences between targets and predictions."""
    diff = np.asarray(y_true, dtype=float) - np.asarray(y_pred, dtype=float)
    return float(np.mean(diff * diff))
