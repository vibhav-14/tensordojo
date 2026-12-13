import sys


def main() -> None:
    data = sys.stdin.read().split()
    n = int(data[0])
    sums = [int(data[1 + 2 * i]) + int(data[2 + 2 * i]) for i in range(n)]
    print("\n".join(map(str, sums)))


main()
