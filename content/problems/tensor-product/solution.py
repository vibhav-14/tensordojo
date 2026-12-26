import numpy as np


def tensor_product(a: list[list[float]], b: list[list[float]]) -> list[list[float]]:
    """Return the tensor product of matrices a and b."""
    left = np.asarray(a, dtype=float)
    right = np.asarray(b, dtype=float)
    n, m = left.shape
    k, width = right.shape
    # Keep each block row next to its inner row, likewise for columns.
    blocks = left[:, None, :, None] * right[None, :, None, :]
    return blocks.reshape(n * k, m * width).tolist()
