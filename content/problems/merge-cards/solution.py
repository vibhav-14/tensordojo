import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        count = int(next(lines))
        cards = list(map(int, next(lines).split()))
        # A card is part of the merge that closes the gap d places away with probability 1 / d.
        harmonic = [0.0]
        for d in range(1, count):
            harmonic.append(harmonic[-1] + 1 / d)
        total = sum(
            card * (harmonic[i] + harmonic[count - 1 - i]) for i, card in enumerate(cards)
        )
        print(f"Case #{case}: {total}")


main()
