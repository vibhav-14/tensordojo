def exp_golomb_decode(
    bits: str,
    kinds: list[str],
) -> dict[str, list[int] | int]:
    """Decode Exp-Golomb numbers from a bit string."""
    values = []
    position = 0
    for kind in kinds:
        one = bits.find("1", position)
        end = 2 * one - position + 1  # as many bits after the first 1 as zeros before it
        if one == -1 or end > len(bits):
            break
        number = int(bits[one:end], 2) - 1
        if kind == "s":
            number = (number + 1) // 2 if number % 2 else -(number // 2)
        values.append(number)
        position = end
    return {"values": values, "bits_read": position}
