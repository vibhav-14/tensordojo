def successive_halving(
    losses: list[list[float]],
    factor: int,
) -> list[list[int]]:
    """List survivors after each checkpoint, using original configuration IDs."""
    if not losses or not losses[0]:
        return []
    active = list(range(len(losses)))
    history = []
    for checkpoint in range(len(losses[0])):
        active.sort(key=lambda i: (losses[i][checkpoint], i))
        keep = (len(active) + factor - 1) // factor
        active = active[:keep]
        history.append(active.copy())
        if keep == 1:
            break
    return history
