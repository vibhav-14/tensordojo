import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        stack, width = next(lines).split()
        width = int(width)
        # Print the answer for this case here.


main()
