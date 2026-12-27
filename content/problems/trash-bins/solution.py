import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        houses = int(next(lines))
        street = next(lines).strip()
        bins = [i for i, mark in enumerate(street) if mark == "1"]
        total = 0
        nearest = 0
        for house in range(houses):
            while nearest + 1 < len(bins) and bins[nearest + 1] - house <= abs(house - bins[nearest]):
                nearest += 1
            total += abs(house - bins[nearest])
        print(f"Case #{case}: {total}")


main()
