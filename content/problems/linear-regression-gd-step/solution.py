import numpy as np


def linear_regression_gd_step(X: list, y: list, w: list, b: float, lr: float) -> list:
    """Take one gradient descent step on the mean squared error and return [new_w, new_b]."""
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float)
    w = np.asarray(w, dtype=float)
    n = X.shape[0]
    residual = X @ w + b - y
    # Both gradients use the current w and b; neither update sees the other.
    grad_w = (2.0 / n) * (X.T @ residual)
    grad_b = (2.0 / n) * np.sum(residual)
    return [w - lr * grad_w, float(b - lr * grad_b)]
