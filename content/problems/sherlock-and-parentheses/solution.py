import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        left, right = map(int, next(lines).split())
        # "()" repeated side by side is best: every run of whole pairs is balanced.
        pairs = min(left, right)
        print(f"Case #{case}: {pairs * (pairs + 1) // 2}")


main()
