import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        stacks, height, wanted = map(int, next(lines).split())
        plates = [list(map(int, next(lines).split())) for _ in range(stacks)]
        # best[p] is the largest beauty of exactly p plates from the stacks seen so far.
        best = [0]
        for stack in plates:
            limit = min(wanted, len(best) - 1 + height)
            extended = [0] * (limit + 1)
            beauty = 0
            for taken, value in enumerate([0, *stack]):
                beauty += value
                for before, earlier in enumerate(best[: max(0, limit + 1 - taken)]):
                    if earlier + beauty > extended[before + taken]:
                        extended[before + taken] = earlier + beauty
            best = extended
        print(f"Case #{case}: {best[wanted]}")


main()
