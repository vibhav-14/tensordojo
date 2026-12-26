import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        rooms, count = map(int, next(lines).split())
        doors = list(map(int, next(lines).split()))
        queries = [tuple(map(int, next(lines).split())) for _ in range(count)]
        # Print the answer for this case here.


main()
