import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        stalls, person = map(int, next(lines).split())
        # A complete level starts with equally balanced gaps. Its first
        # person has a power-of-two number, and the larger gaps go first.
        level = 1 << (person.bit_length() - 1)
        size, larger = divmod(stalls - (level - 1), level)
        if person - level < larger:
            size += 1
        print(f"Case #{case}: {size // 2} {(size - 1) // 2}")


main()
