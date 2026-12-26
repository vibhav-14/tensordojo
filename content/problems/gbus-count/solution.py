import sys


def main() -> None:
    numbers = map(int, sys.stdin.buffer.read().split())
    for case in range(1, next(numbers) + 1):
        # Leave room to remove a bus just beyond city 5000.
        counts = [0] * 5002
        for _ in range(next(numbers)):
            first, last = next(numbers), next(numbers)
            counts[first] += 1
            counts[last + 1] -= 1

        for city in range(1, 5001):
            counts[city] += counts[city - 1]

        queries = next(numbers)
        answers = [counts[next(numbers)] for _ in range(queries)]
        print(f"Case #{case}:", *answers)


main()
