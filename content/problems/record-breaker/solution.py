import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        days = int(next(lines))
        visitors = list(map(int, next(lines).split()))
        best = -1
        records = 0
        for day, count in enumerate(visitors):
            last = day == days - 1
            if count > best and (last or count > visitors[day + 1]):
                records += 1
            best = max(best, count)
        print(f"Case #{case}: {records}")


main()
