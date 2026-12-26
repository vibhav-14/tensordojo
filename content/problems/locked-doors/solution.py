import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        rooms, count = map(int, next(lines).split())
        doors = list(map(int, next(lines).split()))
        queries = [tuple(map(int, next(lines).split())) for _ in range(count)]
        # Open the doors from easiest to hardest. Each one joins two groups of rooms into
        # a larger group; groups 0 to rooms - 1 are the single rooms.
        first, last = list(range(rooms)), list(range(rooms))
        parent = [0] * (2 * rooms - 1)
        is_left = [False] * (2 * rooms - 1)
        starting_at, ending_at = list(range(rooms)), list(range(rooms))
        for door in sorted(range(rooms - 1), key=doors.__getitem__):
            left, right, joined = ending_at[door], starting_at[door + 1], len(first)
            parent[left] = parent[right] = joined
            is_left[left] = True
            first.append(first[left])
            last.append(last[right])
            starting_at[first[left]] = ending_at[last[right]] = joined
        parent[-1] = len(first) - 1

        # jumps[j][g] is the group 2**j steps above group g.
        jumps = [parent]
        while 2 ** len(jumps) < rooms:
            jumps.append([jumps[-1][group] for group in jumps[-1]])

        answers = []
        for start, k in queries:
            if k == 1:
                answers.append(start)
                continue
            # Find the largest group she completes before picture k, then walk outwards.
            group = start - 1
            for jump in reversed(jumps):
                above = jump[group]
                if last[above] - first[above] + 1 < k:
                    group = above
            more = k - (last[group] - first[group] + 1)
            room = last[group] + more if is_left[group] else first[group] - more
            answers.append(room + 1)
        print(f"Case #{case}:", *answers)


main()
