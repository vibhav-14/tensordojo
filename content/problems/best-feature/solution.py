import numpy as np


def best_feature(rows: list[list[float]], labels: list[float]) -> dict:
    """Return each feature's correlation with the label, and the best feature."""
    data, labels = np.asarray(rows, dtype=float), np.asarray(labels, dtype=float)
    x, y = data - data.mean(axis=0), labels - labels.mean()
    # Compare the raw values: rounding can leave a constant column slightly off zero.
    varies = data.min(axis=0) < data.max(axis=0)
    norms = np.where(varies, np.linalg.norm(x, axis=0) * np.linalg.norm(y), 1.0)
    correlations = np.where(varies, x.T @ y / norms, 0.0)
    return {"correlations": correlations, "best": int(np.argmax(np.abs(correlations)))}
