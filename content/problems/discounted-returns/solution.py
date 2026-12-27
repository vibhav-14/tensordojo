import numpy as np


def discounted_returns(episodes: list[list[float]], discount: float) -> list[float]:
    """Return the discounted return of each episode."""
    returns = []
    for rewards in episodes:
        powers = float(discount) ** np.arange(1, len(rewards) + 1)
        returns.append(float(np.dot(powers, rewards)))
    return returns
