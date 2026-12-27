import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        kingdom = next(lines).strip()
        last = kingdom[-1].lower()
        if last == "y":
            ruler = "nobody"
        elif last in "aeiou":
            ruler = "Alice"
        else:
            ruler = "Bob"
        print(f"Case #{case}: {kingdom} is ruled by {ruler}.")


main()
