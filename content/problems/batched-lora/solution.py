import numpy as np


def batched_lora(
    x: list[list[float]],
    weights: list[list[float]],
    a: list[list[list[float]]],
    b: list[list[list[float]]],
    scales: list[float],
) -> list[list[float]]:
    """Project each row with shared weights and its own scaled low-rank update."""
    inputs = np.asarray(x, dtype=float)
    result = inputs @ np.asarray(weights, dtype=float)
    for i, row in enumerate(inputs):
        down = np.asarray(a[i], dtype=float)
        up = np.asarray(b[i], dtype=float)
        result[i] += scales[i] * ((row @ down) @ up)
    return result.tolist()
