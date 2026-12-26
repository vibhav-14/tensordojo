import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        number = next(lines).strip()
        digit = str(-sum(map(int, number)) % 9)
        # Insert before the first larger digit, but never put a 0 in front.
        place = 1 if digit == "0" else 0
        while place < len(number) and number[place] <= digit:
            place += 1
        print(f"Case #{case}: {number[:place]}{digit}{number[place:]}")


main()
