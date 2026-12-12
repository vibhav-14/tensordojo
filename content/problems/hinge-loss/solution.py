import numpy as np


def hinge_loss(
    features: list[list[int]],
    labels: list[int],
    weights: list[int],
    intercept: int,
) -> dict[str, float | list[float]]:
    """Return mean hinge loss and one subgradient for the linear score."""
    x = np.asarray(features, dtype=float)
    y = np.asarray(labels, dtype=float)
    margins = y * (x @ weights + intercept)
    slopes = np.where(margins < 1, -y, 0.0)
    return {
        "loss": float(np.maximum(0.0, 1.0 - margins).mean()),
        "weight_gradient": (x.T @ slopes / len(labels)).tolist(),
        "intercept_gradient": float(slopes.mean()),
    }
