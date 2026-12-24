from fractions import Fraction


def reciprocal_rank_fusion(
    rankings: list[list[int]],
    k: int,
) -> list[int]:
    """Fuse ranked lists and return unique document IDs in decreasing score order."""
    scores = {}
    for ranking in rankings:
        seen = set()
        for rank, doc in enumerate(ranking, start=1):
            if doc in seen:
                continue
            seen.add(doc)
            scores[doc] = scores.get(doc, 0) + Fraction(1, k + rank)
    return sorted(scores, key=lambda doc: (-scores[doc], doc))
