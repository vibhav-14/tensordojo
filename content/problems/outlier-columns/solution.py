import numpy as np


def outlier_columns(
    rows: list[list[float]], spread_ratio: float, tail_ratio: float
) -> list[bool]:
    """Say for each column whether its statistics suggest outliers."""
    data = np.asarray(rows, dtype=float)
    low, q25, q75, high = np.percentile(data, [0, 25, 75, 100], axis=0)
    wide = data.std(axis=0, ddof=1) >= spread_ratio * np.abs(data.mean(axis=0))
    long_tail = high - q75 > tail_ratio * (q25 - low)
    return (wide & long_tail).tolist()
