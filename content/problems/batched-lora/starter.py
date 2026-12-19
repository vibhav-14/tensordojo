import numpy as np


def batched_lora(
    x: list[list[float]],
    weights: list[list[float]],
    a: list[list[list[float]]],
    b: list[list[list[float]]],
    scales: list[float],
) -> list[list[float]]:
    """Project each row with shared weights and its own scaled low-rank update."""
    # Write code here
    pass
