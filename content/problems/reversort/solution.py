import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        n = int(next(lines))
        values = list(map(int, next(lines).split()))
        cost = 0
        for i in range(n - 1):
            # The permutation's first i entries are already 1 through i.
            end = values.index(i + 1, i) + 1
            cost += end - i
            values[i:end] = reversed(values[i:end])
        print(f"Case #{case}: {cost}")


main()
