import numpy as np


def matrix_transpose(matrix: list[list[float]]) -> list[list[float]]:
    """Return the transpose of a 2-D matrix."""
    a = np.asarray(matrix, dtype=float)
    rows, cols = a.shape
    out = np.empty((cols, rows), dtype=float)
    for i in range(rows):
        out[:, i] = a[i, :]
    return out
