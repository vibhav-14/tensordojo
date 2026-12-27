import numpy as np


def sigmoid(x):
    """Return 1 / (1 + exp(-x)) without overflow."""
    return np.exp(-np.logaddexp(0, -x))


def autoencoder_backprop(
    x: list[float],
    w_e: list[list[float]],
    b_e: list[float],
    w_d: list[list[float]],
    b_d: list[float],
) -> dict:
    """Return the square loss of one sample and its gradient for every parameter."""
    x, w_e, b_e, w_d, b_d = (np.asarray(a, dtype=float) for a in (x, w_e, b_e, w_d, b_d))
    z_lin = w_e @ x + b_e
    z = sigmoid(z_lin)
    y_lin = w_d @ z + b_d
    y = sigmoid(y_lin)

    # The derivative of sigmoid(a) is sigmoid(a) * sigmoid(-a).
    dy_lin = (y - x) * y * sigmoid(-y_lin)
    dz_lin = w_d.T @ dy_lin * z * sigmoid(-z_lin)
    return {
        "loss": np.sum((y - x) ** 2) / 2,
        "w_e": np.outer(dz_lin, x),
        "b_e": dz_lin,
        "w_d": np.outer(dy_lin, z),
        "b_d": dy_lin,
    }
