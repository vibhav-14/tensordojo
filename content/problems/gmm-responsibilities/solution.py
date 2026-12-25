import numpy as np


def gmm_responsibilities(
    values: list[float],
    weights: list[float],
    means: list[float],
    variances: list[float],
) -> list[list[float]]:
    """Compute a stable one-dimensional Gaussian mixture E-step."""
    if not values:
        return []
    x = np.asarray(values, dtype=float)[:, None]
    mu = np.asarray(means, dtype=float)
    var = np.asarray(variances, dtype=float)
    scores = np.log(weights) - 0.5 * (np.log(var) + (x - mu) ** 2 / var)
    scores -= scores.max(axis=1, keepdims=True)
    scaled = np.exp(scores)
    return (scaled / scaled.sum(axis=1, keepdims=True)).tolist()
