import numpy as np


def relative_positions(
    table: list[float],
    height: int,
    width: int,
) -> list[list[float]]:
    """Return the learned number of every pair of cells in a window."""
    rows, columns = np.divmod(np.arange(height * width), width)
    down = rows[:, None] - rows + height - 1
    right = columns[:, None] - columns + width - 1
    return np.asarray(table, dtype=float)[down * (2 * width - 1) + right]
