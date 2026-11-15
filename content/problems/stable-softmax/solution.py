import numpy as np


def stable_softmax(logits: list) -> list:
    """Return the softmax of logits along the last axis without overflow."""
    z = np.asarray(logits, dtype=float)
    # Softmax is unchanged by subtracting a constant per vector; subtracting the
    # maximum makes every exponent <= 0, so exp cannot overflow.
    shifted = z - np.max(z, axis=-1, keepdims=True)
    e = np.exp(shifted)
    return e / np.sum(e, axis=-1, keepdims=True)
