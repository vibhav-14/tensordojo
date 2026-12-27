import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        n = int(next(lines))
        values = list(map(int, next(lines).split()))
        # Each reversal swaps neighbours within one of the two parity groups.
        values[::2] = sorted(values[::2])
        values[1::2] = sorted(values[1::2])
        for i in range(n - 1):
            if values[i] > values[i + 1]:
                print(f"Case #{case}: {i}")
                break
        else:
            print(f"Case #{case}: OK")


main()
