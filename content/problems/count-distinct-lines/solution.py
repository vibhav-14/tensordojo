import sys


def main() -> None:
    lines = sys.stdin.read().split("\n")
    n = int(lines[0])
    print(len(set(lines[1 : n + 1])))


main()
