import numpy as np


def early_stopping(
    phi_train: list[list[float]],
    y_train: list[float],
    phi_val: list[list[float]],
    y_val: list[float],
    learning_rate: float,
    num_steps: int,
) -> dict:
    """Return the weights, loss and step count when the validation loss stops falling."""
    phi_train, phi_val = np.asarray(phi_train, dtype=float), np.asarray(phi_val, dtype=float)
    y_train, y_val = np.asarray(y_train, dtype=float), np.asarray(y_val, dtype=float)

    def validation_loss(w):
        return np.mean((phi_val @ w - y_val) ** 2)

    w = np.zeros(phi_train.shape[1])
    loss = validation_loss(w)
    steps = 0
    while steps < num_steps:
        gradient = 2 * phi_train.T @ (phi_train @ w - y_train) / len(y_train)
        next_w = w - learning_rate * gradient
        next_loss = validation_loss(next_w)
        if next_loss > loss:
            break
        w, loss = next_w, next_loss
        steps += 1
    return {"weights": w, "val_loss": loss, "steps": steps}
