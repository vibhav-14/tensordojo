import numpy as np


def schedule_free_sgd(
    weights: list[float],
    gradients: list[list[float]],
    lr: float,
    momentum: float,
    warmup_steps: int,
) -> dict[str, list[float]]:
    """Run Schedule-Free SGD and return the train and eval weights."""
    y = np.asarray(weights, dtype=float)
    z = y.copy()
    total = 0.0
    for t, gradient in enumerate(gradients, start=1):
        g = np.asarray(gradient, dtype=float)
        rate = lr * min(1.0, t / warmup_steps) if warmup_steps else lr
        total += rate**2
        c = rate**2 / total
        y = (1 - c) * y + c * z + rate * (momentum * (1 - c) - 1) * g
        z = z - rate * g
    return {"train": y, "eval": y + (1 - 1 / momentum) * (z - y)}
