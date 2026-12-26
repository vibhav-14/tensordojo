import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        length = int(next(lines))
        text = next(lines).strip()
        lengths = [1] * length
        for i in range(1, length):
            if text[i - 1] < text[i]:
                lengths[i] = lengths[i - 1] + 1
        print(f"Case #{case}:", *lengths)


main()
