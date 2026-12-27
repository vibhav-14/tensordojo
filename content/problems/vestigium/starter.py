import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        n = int(next(lines))
        matrix = [list(map(int, next(lines).split())) for _ in range(n)]
        # Print the answer for this case here.


main()
