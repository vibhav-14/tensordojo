import numpy as np


def accuracy_score(y_true: list, y_pred: list) -> float:
    """Return the fraction of predictions that match the true labels."""
    matches = np.asarray(y_true) == np.asarray(y_pred)
    return float(np.mean(matches))
