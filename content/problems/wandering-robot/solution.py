import sys
from math import exp, lgamma, log


def at_least(steps: int, least: int) -> float:
    """Return the chance of at least `least` heads in `steps` fair coin flips."""
    first = lgamma(steps + 1) - steps * log(2)
    return sum(
        exp(first - lgamma(k + 1) - lgamma(steps - k + 1)) for k in range(least, steps + 1)
    )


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
