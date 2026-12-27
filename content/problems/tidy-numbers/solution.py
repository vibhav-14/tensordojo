import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        digits = list(map(int, next(lines)))
        suffix = len(digits)
        # Fix descents right to left so a decrement can propagate through
        # equal digits. Maximise the suffix after the last decrement.
        for i in range(len(digits) - 1, 0, -1):
            if digits[i - 1] > digits[i]:
                digits[i - 1] -= 1
                suffix = i
        digits[suffix:] = [9] * (len(digits) - suffix)
        answer = int("".join(map(str, digits)))
        print(f"Case #{case}: {answer}")


main()
