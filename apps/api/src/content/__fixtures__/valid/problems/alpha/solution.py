import numpy as np


def add_one(x: float | list) -> float | list:
    """Add one to every element."""
    return np.asarray(x, dtype=float) + 1.0
