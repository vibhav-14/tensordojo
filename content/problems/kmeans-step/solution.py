import numpy as np


def kmeans_step(
    points: list[list[int]],
    centres: list[list[int]],
) -> dict:
    """Assign to the original centres, then average each group once."""
    if not points:
        return {"labels": [], "centres": centres}
    x = np.asarray(points, dtype=float)
    old = np.asarray(centres, dtype=float)
    distances = ((x[:, None, :] - old[None, :, :]) ** 2).sum(axis=2)
    labels = distances.argmin(axis=1)
    updated = old.copy()
    for k in range(len(old)):
        members = x[labels == k]
        if len(members):
            updated[k] = members.mean(axis=0)
    return {"labels": labels.tolist(), "centres": updated.tolist()}
