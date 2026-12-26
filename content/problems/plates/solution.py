import sys

import numpy as np


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        stacks, height, wanted = map(int, next(lines).split())
        plates = [list(map(int, next(lines).split())) for _ in range(stacks)]
        # best[p] is the largest beauty of exactly p plates from the stacks seen so far.
        best = np.zeros(1, dtype=int)
        for stack in plates:
            limit = min(wanted, len(best) - 1 + height)
            extended = np.zeros(limit + 1, dtype=int)
            beauty = 0
            for taken, value in enumerate([0, *stack]):
                beauty += value
                usable = min(len(best), limit + 1 - taken)
                if usable > 0:
                    part = extended[taken : taken + usable]
                    np.maximum(part, best[:usable] + beauty, out=part)
            best = extended
        print(f"Case #{case}: {best[wanted]}")


main()
