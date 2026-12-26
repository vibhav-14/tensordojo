import sys


def minimum_hours(skills: list[int], size: int) -> int:
    skills.sort()
    # For a fixed strongest student, take the closest ratings below or equal
    # to theirs. These form a window ending at that student in sorted order.
    total = sum(skills[:size])
    best = size * skills[size - 1] - total
    for right in range(size, len(skills)):
        total += skills[right] - skills[right - size]
        best = min(best, size * skills[right] - total)
    return best


def main() -> None:
    read = sys.stdin.readline
    cases = int(read())
    for case in range(1, cases + 1):
        _, size = map(int, read().split())
        skills = list(map(int, read().split()))
        print(f"Case #{case}: {minimum_hours(skills, size)}")


if __name__ == "__main__":
    main()
