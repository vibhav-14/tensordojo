from collections import Counter

import numpy as np


def knn_predict(
    train_points: list[list[float]],
    train_labels: list[int],
    queries: list[list[float]],
    k: int,
) -> list[int]:
    """Predict one class per query by voting among its k nearest training rows."""
    points = np.asarray(train_points, dtype=np.float64)
    predictions = []

    for query in queries:
        deltas = points - query
        distances = np.sum(deltas * deltas, axis=1)
        nearest = np.argsort(distances, kind="stable")[:k]
        votes = Counter(train_labels[index] for index in nearest)
        predictions.append(min(votes, key=lambda label: (-votes[label], label)))

    return predictions
