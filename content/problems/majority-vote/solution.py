from collections import Counter


def majority_vote(
    predictions: list[list[int]],
) -> list[int]:
    """Return the most frequent label per column, breaking ties by smallest label."""
    result = []
    for votes in zip(*predictions):
        counts = Counter(votes)
        result.append(min(counts, key=lambda label: (-counts[label], label)))
    return result
