import numpy as np


def location_feature_cross(
    train_locations: list[list[float]],
    train_labels: list[float],
    test_locations: list[list[float]],
    resolution: float,
) -> list[float]:
    """Predict a label for each test location from the cell it falls in."""
    train = np.asarray(train_locations, dtype=float)
    test = np.asarray(test_locations, dtype=float)
    labels = np.asarray(train_labels, dtype=float)

    train_buckets, test_buckets = [], []
    for axis in range(2):
        start, stop = int(train[:, axis].min()), int(train[:, axis].max())
        boundaries = np.arange(start, stop, resolution)
        train_buckets.append(np.digitize(train[:, axis], boundaries))
        test_buckets.append(np.digitize(test[:, axis], boundaries))

    cells: dict[tuple[int, int], list[float]] = {}
    for cell, label in zip(zip(*train_buckets), labels):
        cells.setdefault(cell, []).append(label)
    # The weight that minimises the squared loss of a cell is its mean label.
    weights = {cell: np.mean(values) for cell, values in cells.items()}
    fallback = labels.mean()
    return [float(weights.get(cell, fallback)) for cell in zip(*test_buckets)]
