import numpy as np


def exploding_loss(features: list[list[float]], learning_rates: list[float]) -> dict:
    """Return the learning rate limit, and which learning rates exceed it."""
    x = np.asarray(features, dtype=float)
    # The bias acts like the weight of a feature that is always 1.
    x = np.hstack([x, np.ones((len(x), 1))])
    curvature = 2 * x.T @ x / len(x)
    limit = 2 / np.linalg.eigvalsh(curvature)[-1]
    return {"limit": limit, "explodes": [bool(rate > limit) for rate in learning_rates]}
