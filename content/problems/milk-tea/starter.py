import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        friends, forbidden, options = map(int, next(lines).split())
        preferences = [next(lines).strip() for _ in range(friends)]
        banned = {next(lines).strip() for _ in range(forbidden)}
        # Print the answer for this case here.


main()
