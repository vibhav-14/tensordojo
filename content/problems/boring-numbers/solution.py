import sys


def below(limit: int) -> int:
    """Count the boring numbers from 1 to `limit` - 1."""
    digits = list(map(int, str(limit)))
    # Every position has five digits to choose from.
    total = sum(5**length for length in range(1, len(digits)))
    for position, digit in enumerate(digits, start=1):
        smaller = sum(choice % 2 == position % 2 for choice in range(digit))
        total += smaller * 5 ** (len(digits) - position)
        if digit % 2 != position % 2:
            break
    return total


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        left, right = map(int, next(lines).split())
        print(f"Case #{case}: {below(right + 1) - below(left)}")


main()
