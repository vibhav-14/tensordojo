import sys

SIZE = 10**9
MOVES = {"N": (0, -1), "S": (0, 1), "E": (1, 0), "W": (-1, 0)}


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        program = next(lines).strip()
        east = south = 0
        outer = []  # the position before each open bracket, with its repeat count
        repeat = 1
        for symbol in program:
            if symbol.isdigit():
                repeat = int(symbol)
            elif symbol == "(":
                outer.append((east, south, repeat))
                east = south = 0
            elif symbol == ")":
                before_east, before_south, times = outer.pop()
                east = (before_east + times * east) % SIZE
                south = (before_south + times * south) % SIZE
            else:
                east += MOVES[symbol][0]
                south += MOVES[symbol][1]
        print(f"Case #{case}: {east % SIZE + 1} {south % SIZE + 1}")


main()
