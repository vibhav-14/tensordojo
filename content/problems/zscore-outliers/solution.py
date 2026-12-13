import numpy as np


def zscore_outliers(
    rows: list[list[int]],
    threshold: float,
) -> list[list[bool]]:
    """Flag absolute sample z-scores strictly above the cutoff."""
    if not rows:
        return []
    x = np.asarray(rows, dtype=float)
    if len(rows) == 1:
        return np.zeros_like(x, dtype=bool).tolist()
    distance = np.abs(x - x.mean(axis=0))
    spread = x.std(axis=0, ddof=1)
    scores = np.divide(distance, spread, out=np.zeros_like(x), where=spread > 0)
    return (scores > threshold).tolist()
