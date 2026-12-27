import sys

MODULUS = 10**9 + 7


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        length, letters = map(int, next(lines).split())
        text = next(lines).strip()
        # The first half, with the middle letter, decides a palindrome. Reading that half as
        # a number in base K counts the halves that are smaller.
        half = text[: (length + 1) // 2]
        smaller = 0
        for letter in half:
            smaller = (smaller * letters + ord(letter) - ord("a")) % MODULUS
        # The palindrome with the same first half may be smaller too.
        smaller += half + half[: length // 2][::-1] < text
        print(f"Case #{case}: {smaller % MODULUS}")


main()
