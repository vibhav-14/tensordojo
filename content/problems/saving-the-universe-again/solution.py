import sys


def main() -> None:
    lines = iter(sys.stdin.read().splitlines())
    for case in range(1, int(next(lines)) + 1):
        shield, program = next(lines).split()
        limit = int(shield)
        power = 1
        shots = []
        for command in program:
            if command == "C":
                power *= 2
            else:
                shots.append(power)

        damage = sum(shots)
        swaps = 0
        # Moving the strongest shot past one charge saves the most damage.
        # Among equal shots, only the leftmost can cross that charge first.
        while damage > limit and max(shots) > 1:
            i = shots.index(max(shots))
            shots[i] //= 2
            damage -= shots[i]
            swaps += 1
        answer = swaps if damage <= limit else "IMPOSSIBLE"
        print(f"Case #{case}: {answer}")


main()
