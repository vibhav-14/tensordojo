import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        n = int(next(lines))
        matrix = [list(map(int, next(lines).split())) for _ in range(n)]
        trace = sum(matrix[i][i] for i in range(n))
        rows = sum(len(set(row)) < n for row in matrix)
        columns = sum(len(set(column)) < n for column in zip(*matrix))
        print(f"Case #{case}: {trace} {rows} {columns}")


main()
