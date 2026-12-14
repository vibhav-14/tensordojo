def longest_cached_prefix(
    cached: list[list[int]],
    queries: list[list[int]],
) -> list[int]:
    """Look up the longest reusable opening sequence for each query."""
    root = {}
    for sequence in cached:
        node = root
        for token in sequence:
            node = node.setdefault(token, {})

    lengths = []
    for query in queries:
        node = root
        length = 0
        for token in query:
            if token not in node:
                break
            node = node[token]
            length += 1
        lengths.append(length)
    return lengths
