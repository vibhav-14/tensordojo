import math

import numpy as np


def average_depth(n):
    """Estimate the extra splits that would separate n points."""
    if n <= 1:
        return 0.0
    return 2 * (math.log(n - 1) + np.euler_gamma) - 2 * (n - 1) / n


def isolation_scores(
    trees: list[dict],
    points: list[list[float]],
    num_samples: int,
) -> list[float]:
    """Return the outlier score of each point under an isolation forest."""
    scores = []
    for point in points:
        total = 0.0
        for node in trees:
            depth = 0
            while "size" not in node:
                side = "left" if point[node["feature"]] < node["value"] else "right"
                node = node[side]
                depth += 1
            total += depth + average_depth(node["size"])
        scores.append(2 ** (-total / len(trees) / average_depth(num_samples)))
    return scores
