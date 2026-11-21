import numpy as np


def scale(x: list, k: float) -> list:
    """Multiply x by k."""
    return np.asarray(x, dtype=float) * k
