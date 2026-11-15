import numpy as np


def sigmoid(x: float | list) -> float | list:
    """Apply the logistic sigmoid to a scalar or element-wise to an array."""
    x = np.asarray(x, dtype=float)
    # exp(-|x|) is always in (0, 1], so neither branch can overflow.
    z = np.exp(-np.abs(x))
    out = np.where(x >= 0, 1.0 / (1.0 + z), z / (1.0 + z))
    return float(out) if out.ndim == 0 else out
