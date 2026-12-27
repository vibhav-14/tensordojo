import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        length = int(next(lines))
        text = next(lines).strip()
        # Print the answer for this case here.


main()
