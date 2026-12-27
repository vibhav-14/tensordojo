import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        days, kinds, per_day = map(int, next(lines).split())
        seeds = [tuple(map(int, next(lines).split())) for _ in range(kinds)]
        # Print the answer for this case here.


main()
