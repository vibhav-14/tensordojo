import numpy as np


def knorm_press(
    keys: list[list[list[float]]],
    values: list[list[list[float]]],
    compression_ratio: float,
) -> dict[str, list]:
    """Keep the cache entries whose keys have the smallest L2 norm."""
    keys = np.asarray(keys, dtype=float)
    values = np.asarray(values, dtype=float)
    n_kept = max(1, int(keys.shape[1] * (1 - compression_ratio)))
    norms = np.sum(keys**2, axis=-1)  # squaring keeps the order
    kept = np.sort(np.argsort(norms, axis=-1, kind="stable")[:, :n_kept], axis=-1)
    return {
        "kept": kept,
        "keys": np.take_along_axis(keys, kept[..., None], axis=1),
        "values": np.take_along_axis(values, kept[..., None], axis=1),
    }
