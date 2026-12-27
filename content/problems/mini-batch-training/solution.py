import numpy as np


def mini_batch_training(
    feature: list[float],
    label: list[float],
    learning_rate: float,
    epochs: int,
    batch_size: int,
) -> dict:
    """Train a line with mini-batch gradient descent and record the loss."""
    x, y = np.asarray(feature, dtype=float), np.asarray(label, dtype=float)
    weight = bias = 0.0
    rmse = []
    for _ in range(epochs):
        for start in range(0, len(x), batch_size):
            batch = slice(start, start + batch_size)
            error = weight * x[batch] + bias - y[batch]
            weight_gradient, bias_gradient = 2 * np.mean(error * x[batch]), 2 * np.mean(error)
            weight -= learning_rate * weight_gradient
            bias -= learning_rate * bias_gradient
        rmse.append(np.sqrt(np.mean((weight * x + bias - y) ** 2)))
    return {"weight": weight, "bias": bias, "rmse": rmse}
