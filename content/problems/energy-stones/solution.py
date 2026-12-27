import math
import sys

import numpy as np


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        stones = [tuple(map(int, next(lines).split())) for _ in range(int(next(lines)))]
        # Of two stones that still have energy, eating a before b loses S_a * L_b and the
        # other order loses S_b * L_a, so some best order goes by S / L.
        stones.sort(key=lambda stone: stone[0] / stone[2] if stone[2] else math.inf)
        longest = sum(seconds for seconds, _, _ in stones)
        clock = np.arange(longest + 1)
        # best[t] is the most energy from stones that take exactly t seconds to eat.
        best = np.full(longest + 1, -1)
        best[0] = 0
        for seconds, energy, loss in stones:
            start = clock[:-seconds]
            eaten = np.where(
                best[start] >= 0, best[start] + np.maximum(energy - loss * start, 0), -1
            )
            best[seconds:] = np.maximum(best[seconds:], eaten)
        print(f"Case #{case}: {best.max()}")


main()
