def bpe_encode(text: str, merges: list[str]) -> list[int]:
    """Return the token IDs of the text under byte pair encoding."""
    ids = {bytes([b]): b for b in range(256)}
    ids.update({merge.encode(): 256 + i for i, merge in enumerate(merges)})
    parts = [bytes([b]) for b in text.encode()]
    while len(parts) > 1:
        pairs = [ids.get(a + b, len(ids)) for a, b in zip(parts, parts[1:])]
        best = min(pairs)
        if best == len(ids):
            break
        i = pairs.index(best)
        parts[i : i + 2] = [parts[i] + parts[i + 1]]
    return [ids[part] for part in parts]
