import numpy as np


def goss_sample(
    gradients: list[float],
    hessians: list[float],
    top_k: int,
    other_k: int,
    draws: list[float],
) -> dict[str, list[int] | list[float]]:
    """Choose the rows for one boosting round and their weights."""
    # Write code here
    pass
