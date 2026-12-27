import sys
from math import isqrt

# Every composite number up to about 10**9 has a prime factor below 31,700.
small_primes: list[int] = []
for number in range(2, 31_700):
    root = isqrt(number)
    for prime in small_primes:
        if prime > root:
            small_primes.append(number)
            break
        if number % prime == 0:
            break
    else:
        small_primes.append(number)


def is_prime(number: int) -> bool:
    for prime in small_primes:
        if prime * prime > number:
            return True
        if number % prime == 0:
            return False
    return True


def next_prime(number: int, step: int) -> int:
    """Return the nearest prime after `number`, going up or down by `step`."""
    number += step
    while not is_prime(number):
        number += step
    return number


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        z = int(next(lines))
        # Either both primes are at or below the square root of z, or one is on each side.
        below = next_prime(isqrt(z) + 1, -1)
        secret = below * next_prime(below, 1)
        if secret > z:
            secret = next_prime(below, -1) * below
        print(f"Case #{case}: {secret}")


main()
