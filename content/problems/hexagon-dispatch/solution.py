import math


def hexagon_dispatch(
    riders: list[list[float]],
    driver: list[float],
) -> dict[str, list[list[int]] | list[int]]:
    """Return each rider's hexagon cell and its distance from the driver's cell."""
    def cell(point: list[float]) -> list[int]:
        x, y = point
        j = 2 * y / math.sqrt(3)
        i = x + j / 2
        # The differences i - j, j - k and k - i always sum to 0. Round all three, then
        # rebuild the one that moved furthest from the other two.
        exact = [i - j, j, -i]
        near = [round(value) for value in exact]
        worst = max(range(3), key=lambda axis: abs(near[axis] - exact[axis]))
        near[worst] -= sum(near)
        return normalise([-near[2], near[1], 0])

    def normalise(ijk: list[int]) -> list[int]:
        smallest = min(ijk)
        return [value - smallest for value in ijk]

    home = cell(driver)
    cells = [cell(rider) for rider in riders]
    steps = [max(normalise([a - b for a, b in zip(c, home)])) for c in cells]
    return {"cells": cells, "steps": steps}
