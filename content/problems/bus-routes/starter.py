import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        _, day = map(int, next(lines).split())
        routes = list(map(int, next(lines).split()))
        # Print the answer for this case here.


main()
