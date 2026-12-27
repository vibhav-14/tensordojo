import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        stacks, height, wanted = map(int, next(lines).split())
        plates = [list(map(int, next(lines).split())) for _ in range(stacks)]
        # Print the answer for this case here.


main()
