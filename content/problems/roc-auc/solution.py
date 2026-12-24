def roc_auc(
    labels: list[int],
    scores: list[float],
) -> float:
    """Compute the positive win fraction with half credit for ties."""
    positives = sum(labels)
    negatives = len(labels) - positives
    if not positives or not negatives:
        return 0.0

    rows = sorted(zip(scores, labels))
    start = 0
    rank_sum = 0.0
    while start < len(rows):
        end = start
        hits = 0
        while end < len(rows) and rows[end][0] == rows[start][0]:
            hits += rows[end][1]
            end += 1
        rank_sum += hits * (start + 1 + end) / 2
        start = end
    return (rank_sum - positives * (positives + 1) / 2) / (positives * negatives)
