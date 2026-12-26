import sys
from heapq import heappop, heappush


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        next(lines)  # the number of papers
        citations = list(map(int, next(lines).split()))
        useful: list[int] = []  # citations of the papers that count, smallest first
        scores = []
        for count in citations:
            heappush(useful, count)
            while useful[0] < len(useful):
                heappop(useful)
            scores.append(len(useful))
        print(f"Case #{case}:", *scores)


main()
