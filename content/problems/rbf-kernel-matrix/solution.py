import numpy as np


def rbf_kernel_matrix(
    left: list[list[float]],
    right: list[list[float]],
    gamma: float,
) -> list[list[float]]:
    """Compute all pairwise Gaussian kernel values in input order."""
    if not right:
        return [[] for _ in left]
    points = np.asarray(right, dtype=float)
    result = []
    for row in left:
        difference = points - row
        squared = np.sum(difference * difference, axis=1)
        result.append(np.exp(-gamma * squared).tolist())
    return result
