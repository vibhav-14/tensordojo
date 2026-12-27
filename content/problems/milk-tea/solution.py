import heapq
import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        friends, forbidden, options = map(int, next(lines).split())
        preferences = [next(lines).strip() for _ in range(friends)]
        banned = {next(lines).strip() for _ in range(forbidden)}
        # The best type follows the majority in every option. Changing the choice for one
        # option adds the difference between the two sides as extra complaints.
        ones = [column.count("1") for column in zip(*preferences)]
        best = ["1" if 2 * count > friends else "0" for count in ones]
        complaints = sum(min(count, friends - count) for count in ones)
        extra = sorted((abs(friends - 2 * count), i) for i, count in enumerate(ones))

        # Visit sets of changed options from cheapest to dearest. Each set comes from exactly
        # one other: either its last option is added, or its last option moves one place on.
        queue = [(complaints, ())]
        while queue:
            cost, changed = heapq.heappop(queue)
            tea = best.copy()
            for position in changed:
                option = extra[position][1]
                tea[option] = "0" if tea[option] == "1" else "1"
            if "".join(tea) not in banned:
                break
            following = changed[-1] + 1 if changed else 0
            if following < options:
                added = cost + extra[following][0]
                heapq.heappush(queue, (added, (*changed, following)))
                if changed:
                    moved = added - extra[changed[-1]][0]
                    heapq.heappush(queue, (moved, (*changed[:-1], following)))
        print(f"Case #{case}: {cost}")


main()
