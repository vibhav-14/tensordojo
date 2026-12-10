import numpy as np


def ridge_closed_form(
    X: list[list[float]],
    y: list[float],
    alpha: float,
) -> dict[str, list[float] | float]:
    """Slope coefficients in weights and an unpenalised intercept."""
    features = np.asarray(X, dtype=float)
    targets = np.asarray(y, dtype=float)
    feature_mean = features.mean(axis=0)
    target_mean = targets.mean()
    centered = features - feature_mean
    gram = centered.T @ centered + alpha * np.eye(features.shape[1])
    weights = np.linalg.solve(gram, centered.T @ (targets - target_mean))
    return {"weights": weights.tolist(), "intercept": float(target_mean - feature_mean @ weights)}
