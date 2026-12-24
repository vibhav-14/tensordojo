def chunk_text(
    tokens: list[int],
    sentence_ends: list[int],
    max_tokens: int,
    overlap: int,
) -> list[list[int]]:
    """Split a document into overlapping token lists, preferring sentence boundaries."""
    ends = set(sentence_ends)
    start = 0
    chunks = []
    while start < len(tokens):
        limit = min(start + max_tokens, len(tokens))
        if limit == len(tokens):
            chunks.append(tokens[start:])
            break
        candidates = range(limit, start + overlap, -1)
        stop = next((i for i in candidates if i in ends), limit)
        chunks.append(tokens[start:stop])
        start = stop - overlap
    return chunks
