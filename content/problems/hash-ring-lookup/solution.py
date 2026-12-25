from bisect import bisect_left


def hash_ring_lookup(
    nodes: list[int],
    copies: int,
    keys: list[int],
    new_node: int,
) -> dict[str, list[int]]:
    """Find cache owners on both rings and report the keys that change hands."""
    def owners(server_ids):
        ring = sorted(
            ((17 * node + 31 * replica) % 101, node)
            for node in server_ids
            for replica in range(copies)
        )
        if not ring:
            return [-1] * len(keys)
        result = []
        for key in keys:
            slot = (37 * key + 11) % 101
            # A one-element tuple sorts before every token at the same slot.
            index = bisect_left(ring, (slot,))
            result.append(ring[index % len(ring)][1])
        return result

    before = owners(nodes)
    after = owners([*nodes, new_node])
    moved = [key for key, a, b in zip(keys, before, after) if a != b]
    return {"before": before, "after": after, "moved": moved}
