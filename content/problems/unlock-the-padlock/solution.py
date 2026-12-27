import sys

import numpy as np


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        count, size = map(int, next(lines).split())
        dials = list(map(int, next(lines).split()))
        values = np.array(dials)

        def turns(start: np.ndarray, end: np.ndarray | int) -> np.ndarray:
            apart = np.abs(start - end)
            return np.minimum(apart, size - apart)

        # A range grows by one dial at a time, and its dials are first turned together to
        # match the new one. as_left[l] is the fewest turns after which dials l to
        # l + length - 1 all show the starting value of dial l; as_right[l] is the same for
        # the last dial of the range.
        as_left = as_right = np.zeros(count, dtype=np.int64)
        for length in range(2, count + 1):
            starts = count - length + 1
            first, last = values[:starts], values[length - 1 :]
            second, before_last = values[1 : starts + 1], values[length - 2 : count - 1]
            grow_left = np.minimum(
                as_left[1:] + turns(second, first), as_right[1:] + turns(last, first)
            )
            grow_right = np.minimum(
                as_left[:-1] + turns(first, last), as_right[:-1] + turns(before_last, last)
            )
            as_left, as_right = grow_left, grow_right
        fewest = min(as_left[0] + turns(values[0], 0), as_right[0] + turns(values[-1], 0))
        print(f"Case #{case}: {fewest}")


main()
