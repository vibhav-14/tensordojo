import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        fabrics = []
        for _ in range(int(next(lines))):
            color, durability, identifier = next(lines).split()
            fabrics.append((color, int(durability), int(identifier)))
        # Print the answer for this case here.


main()
