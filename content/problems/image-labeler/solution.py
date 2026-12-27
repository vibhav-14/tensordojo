import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        regions, categories = map(int, next(lines).split())
        people = sorted(map(int, next(lines).split()))
        # The largest regions each get a category of their own.
        alone = regions - categories + 1
        total = sum(people[alone:])
        middle = (people[(alone - 1) // 2] + people[alone // 2]) / 2
        print(f"Case #{case}: {total + middle}")


main()
