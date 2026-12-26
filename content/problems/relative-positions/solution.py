import numpy as np


def relative_positions(height: int, width: int) -> list[list[int]]:
    """Return the table position of every pair of cells in a window."""
    rows, columns = np.divmod(np.arange(height * width), width)
    down = rows[:, None] - rows + height - 1
    right = columns[:, None] - columns + width - 1
    return down * (2 * width - 1) + right
