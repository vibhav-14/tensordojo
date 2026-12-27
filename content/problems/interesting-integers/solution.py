import sys
from functools import cache

import numpy as np

# endings[k] groups the k-digit strings without a zero by the sum and product of their
# digits: a row holds the sum, the product and how many strings share them.
endings = [np.array([[0, 1, 1]])]
for _ in range(12):
    rows = [endings[-1] * (1, digit, 1) + (digit, 0, 0) for digit in range(1, 10)]
    sums, products, counts = np.concatenate(rows).T
    keys, group = np.unique(products * 128 + sums, return_inverse=True)
    totals = np.zeros(len(keys), dtype=np.int64)
    np.add.at(totals, group, counts)
    endings.append(np.stack([keys % 128, keys // 128, totals], axis=1))


@cache
def without_zero(free: int, digit_sum: int, product: int) -> int:
    """Count the ways to add `free` digits, none of them zero, that end up interesting."""
    sums, products, counts = endings[free].T
    return int(counts[products * product % (sums + digit_sum) == 0].sum())


def below(limit: int) -> int:
    """Count the interesting integers from 1 to `limit` - 1."""
    digits = str(limit)
    total = 0
    # Shorter numbers. A zero makes the product 0, which every sum divides.
    for length in range(1, len(digits)):
        with_zero = 9 * 10 ** (length - 1) - 9**length
        total += with_zero + without_zero(length, 0, 1)
    # Numbers of the same length: share a prefix with `limit`, then have a smaller digit.
    digit_sum, product = 0, 1
    for i, character in enumerate(digits):
        free = len(digits) - i - 1
        for digit in range(1 if i == 0 else 0, int(character)):
            if product * digit == 0:
                total += 10**free
            else:
                total += 10**free - 9**free
                total += without_zero(free, digit_sum + digit, product * digit)
        digit_sum += int(character)
        product *= int(character)
    return total


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        a, b = map(int, next(lines).split())
        print(f"Case #{case}: {below(b + 1) - below(a)}")


main()
