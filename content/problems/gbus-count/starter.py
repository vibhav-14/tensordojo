import sys


def main() -> None:
    numbers = map(int, sys.stdin.buffer.read().split())
    for case in range(1, next(numbers) + 1):
        routes = [(next(numbers), next(numbers)) for _ in range(next(numbers))]
        cities = [next(numbers) for _ in range(next(numbers))]
        # Print the counts for this case here.


main()
