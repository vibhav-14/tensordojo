import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        fabrics = []
        for _ in range(int(next(lines))):
            color, durability, identifier = next(lines).split()
            fabrics.append((color, int(durability), int(identifier)))
        ada = sorted(fabrics, key=lambda fabric: (fabric[0], fabric[2]))
        charles = sorted(fabrics, key=lambda fabric: (fabric[1], fabric[2]))
        same = sum(a == c for a, c in zip(ada, charles))
        print(f"Case #{case}: {same}")


main()
