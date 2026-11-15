import numpy as np


def min_max_normalize(X: list[list[float]]) -> list[list[float]]:
    """Rescale each column of X to the range [0, 1]."""
    X = np.asarray(X, dtype=float)
    col_min = X.min(axis=0)
    col_range = X.max(axis=0) - col_min
    constant = col_range == 0
    # Divide by 1 for constant columns; their numerators are already all zero.
    return (X - col_min) / np.where(constant, 1.0, col_range)
