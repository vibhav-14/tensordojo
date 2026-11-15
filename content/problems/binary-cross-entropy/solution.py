import numpy as np


def binary_cross_entropy(y_true: list, y_pred: list, eps: float) -> float:
    """Return the mean binary cross-entropy with predictions clipped to [eps, 1 - eps]."""
    y = np.asarray(y_true, dtype=float)
    # Clipping keeps both logarithms finite when a prediction is exactly 0 or 1.
    p = np.clip(np.asarray(y_pred, dtype=float), eps, 1.0 - eps)
    losses = -(y * np.log(p) + (1.0 - y) * np.log(1.0 - p))
    return float(np.mean(losses))
