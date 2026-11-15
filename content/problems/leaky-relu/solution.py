import numpy as np


def leaky_relu(x: float | list, alpha: float) -> float | list:
    """Apply Leaky ReLU with negative slope alpha element-wise."""
    x = np.asarray(x, dtype=float)
    # A branch on the sign, not max(x, alpha * x), which is wrong when alpha > 1.
    out = np.where(x > 0, x, alpha * x)
    return float(out) if out.ndim == 0 else out
