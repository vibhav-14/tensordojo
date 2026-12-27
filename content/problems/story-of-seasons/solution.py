import heapq
import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        days, kinds, per_day = map(int, next(lines).split())
        seeds = [tuple(map(int, next(lines).split())) for _ in range(kinds)]
        # Seeds that need L days can be planted on days 1 to D - L. Go through the days from
        # last to first: more kinds become possible, and the most valuable go first.
        by_last_day = sorted(((days - need, value, count) for count, need, value in seeds))
        possible: list[tuple[int, int]] = []
        profit = 0
        while by_last_day:
            last_day, value, count = by_last_day.pop()
            heapq.heappush(possible, (-value, count))
            next_day = by_last_day[-1][0] if by_last_day else 0
            room = (last_day - next_day) * per_day
            while room and possible:
                negative, left = heapq.heappop(possible)
                planted = min(room, left)
                profit -= negative * planted
                room -= planted
                if planted < left:
                    heapq.heappush(possible, (negative, left - planted))
        print(f"Case #{case}: {profit}")


main()
