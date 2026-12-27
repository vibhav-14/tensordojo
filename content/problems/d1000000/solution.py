import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        next(lines)  # Number of dice on the following line.
        dice = sorted(map(int, next(lines).split()))
        length = 0
        # A straight can always be shifted down to start at 1. Take the
        # smallest remaining die that can show the next required number.
        for sides in dice:
            if sides >= length + 1:
                length += 1
        print(f"Case #{case}: {length}")


main()
