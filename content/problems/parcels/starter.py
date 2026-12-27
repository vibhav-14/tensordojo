import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        rows, columns = map(int, next(lines).split())
        grid = [next(lines).strip() for _ in range(rows)]
        # Print the answer for this case here.


main()
