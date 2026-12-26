import numpy as np


def series_to_tokens(
    values: list[float | None],
    low: float,
    high: float,
    n_tokens: int,
) -> dict:
    """Scale a series and return the token ID of each value."""
    known = [abs(v) for v in values if v is not None]
    scale = sum(known) / len(known) if any(known) else 1.0
    centres = np.linspace(low, high, n_tokens - 3)
    edges = (centres[1:] + centres[:-1]) / 2
    tokens = [
        0 if v is None else 3 + int(np.searchsorted(edges, v / scale, side="right"))
        for v in values
    ]
    return {"tokens": tokens, "scale": scale}
