def delta_of_delta(timestamps: list[int]) -> str:
    """Return the timestamps compressed to a string of bits."""
    if not timestamps:
        return ""
    bits = [f"{timestamps[0]:031b}"]
    last_delta = 60
    for before, now in zip(timestamps, timestamps[1:]):
        delta = now - before
        change = delta - last_delta
        last_delta = delta
        if change == 0:
            bits.append("0")
            continue
        value = change - 1 if change > 0 else change
        for prefix, size in ("10", 7), ("110", 9), ("1110", 12), ("1111", 32):
            half = 2 ** (size - 1)
            if abs(value) < half:
                bits.append(f"{prefix}{value + half:0{size}b}")
                break
    return "".join(bits)
