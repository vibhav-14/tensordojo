import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        _, day = map(int, next(lines).split())
        routes = list(map(int, next(lines).split()))
        # Go backwards: take each bus on its last day that is not after the next bus.
        for every in reversed(routes):
            day -= day % every
        print(f"Case #{case}: {day}")


main()
