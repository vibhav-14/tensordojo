import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        stones = [tuple(map(int, next(lines).split())) for _ in range(int(next(lines)))]
        # Print the answer for this case here.


main()
