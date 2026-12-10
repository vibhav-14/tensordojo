import numpy as np


def polynomial_features(x: list[float], degree: int) -> list[list[float]]:
    """One row of ascending powers per input."""
    return np.vander(np.asarray(x, dtype=float), N=degree + 1, increasing=True).tolist()
