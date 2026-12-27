import numpy as np


def mask_run_lengths(mask: list[list[int]]) -> list[int]:
    """Return the run lengths of a mask, read column by column."""
    pixels = np.asarray(mask).T.ravel()
    changes = np.flatnonzero(np.diff(pixels)) + 1
    counts = np.diff([0, *changes, pixels.size]).tolist()
    return [0, *counts] if pixels[0] else counts
