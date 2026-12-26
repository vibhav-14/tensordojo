import sys

import numpy as np

# log_factorial[n] is the logarithm of n!
log_factorial = np.concatenate(([0.0], np.cumsum(np.log(np.arange(1, 200_001)))))


def at_least(steps: int, least: int) -> float:
    """Return the chance of at least `least` heads in `steps` fair coin flips."""
    k = np.arange(least, steps + 1)
    ways = log_factorial[steps] - log_factorial[k] - log_factorial[steps - k]
    return float(np.exp(ways - steps * np.log(2)).sum())


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        width, height, left, top, right, bottom = map(int, next(lines).split())
        # The robot passes below the hole or to the right of it.
        chance = 0.0
        if bottom < height:
            chance += at_least(left + bottom - 2, bottom)
        if right < width:
            chance += at_least(right + top - 2, right)
        print(f"Case #{case}: {chance}")


main()
