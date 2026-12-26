import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        rooms, count = map(int, next(lines).split())
        doors = list(map(int, next(lines).split()))
        queries = [tuple(map(int, next(lines).split())) for _ in range(count)]
        # Walls at both ends are harder than every door.
        doors = [10**6, *doors, 10**6]
        waiting: dict[int, list[tuple[int, int]]] = {}
        for index, (start, k) in enumerate(queries):
            waiting.setdefault(start, []).append((k, index))

        answers = [0] * count
        for start, asked in waiting.items():
            order = [start]
            left = right = start
            while len(order) < rooms:
                if doors[left - 1] < doors[right]:
                    left -= 1
                    order.append(left)
                else:
                    right += 1
                    order.append(right)
            for k, index in asked:
                answers[index] = order[k - 1]
        print(f"Case #{case}:", *answers)


main()
