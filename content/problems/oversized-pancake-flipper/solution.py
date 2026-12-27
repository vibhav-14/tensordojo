import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        row, width = next(lines).split()
        k = int(width)
        ends = [False] * (len(row) + 1)
        inverted = False
        flips = 0
        for i, face in enumerate(row):
            inverted ^= ends[i]
            if (face == "-") ^ inverted:
                # Later flips cannot touch this pancake, so a flip here is forced.
                if i + k > len(row):
                    print(f"Case #{case}: IMPOSSIBLE")
                    break
                inverted = not inverted
                ends[i + k] = True
                flips += 1
        else:
            print(f"Case #{case}: {flips}")


main()
