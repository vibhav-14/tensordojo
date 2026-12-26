import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        next(lines)  # the number of papers
        citations = list(map(int, next(lines).split()))
        # Print the answer for this case here.


main()
