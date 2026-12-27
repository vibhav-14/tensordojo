import sys
from collections import deque


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        rows, columns = map(int, next(lines).split())
        grid = [next(lines).strip() for _ in range(rows)]
        distance = [[0 if cell == "1" else -1 for cell in row] for row in grid]
        queue = deque((r, c) for r in range(rows) for c in range(columns) if grid[r][c] == "1")
        while queue:
            r, c = queue.popleft()
            for i, j in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if 0 <= i < rows and 0 <= j < columns and distance[i][j] < 0:
                    distance[i][j] = distance[r][c] + 1
                    queue.append((i, j))

        # For each distance, the extreme diagonals of the squares at least that far away.
        far = rows + columns
        edges = [[far, -far, far, -far] for _ in range(far + 1)]
        for r in range(rows):
            for c in range(columns):
                edge = edges[distance[r][c]]
                edge[0] = min(edge[0], r + c)
                edge[1] = max(edge[1], r + c)
                edge[2] = min(edge[2], r - c)
                edge[3] = max(edge[3], r - c)
        for d in range(far - 1, -1, -1):
            low_sum, high_sum, low_difference, high_difference = edges[d + 1]
            edges[d][0] = min(edges[d][0], low_sum)
            edges[d][1] = max(edges[d][1], high_sum)
            edges[d][2] = min(edges[d][2], low_difference)
            edges[d][3] = max(edges[d][3], high_difference)

        def possible(time: int) -> bool:
            low_sum, high_sum, low_difference, high_difference = edges[time + 1]
            if low_sum > high_sum:
                return True  # every square is close enough already
            return any(
                max(high_sum - r - c, r + c - low_sum) <= time
                and max(high_difference - r + c, r - c - low_difference) <= time
                for r in range(rows)
                for c in range(columns)
            )

        low, high = 0, max(map(max, distance))
        while low < high:
            middle = (low + high) // 2
            if possible(middle):
                high = middle
            else:
                low = middle + 1
        print(f"Case #{case}: {low}")


main()
