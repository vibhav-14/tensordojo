import numpy as np


def accuracy_threshold(
    labels: list[int], scores: list[float], thresholds: list[float]
) -> dict:
    """Return the threshold with the highest accuracy, and its metrics."""
    labels, scores = np.asarray(labels) == 1, np.asarray(scores, dtype=float)
    best_correct = -1
    # From low to high, so that the lowest threshold wins a tie.
    for threshold in sorted(thresholds):
        predicted = scores > threshold
        correct = np.count_nonzero(predicted == labels)
        if correct > best_correct:
            best_correct, best_threshold = correct, threshold
            hits, flagged = np.count_nonzero(predicted & labels), np.count_nonzero(predicted)
    positives = np.count_nonzero(labels)
    return {
        "threshold": best_threshold,
        "accuracy": best_correct / len(labels),
        "precision": hits / flagged if flagged else 0.0,
        "recall": hits / positives if positives else 0.0,
    }
