def group_metrics(
    groups: list[int],
    actual: list[int],
    predicted: list[int],
) -> dict[str, list | float]:
    """Calculate site metrics and the largest gaps in accuracy and recall."""
    counts = {}
    for site, truth, guess in zip(groups, actual, predicted):
        stats = counts.setdefault(site, [0, 0, 0, 0])
        stats[0] += 1
        stats[1] += truth == guess
        stats[2] += truth
        stats[3] += truth * guess

    rows = []
    for site, (total, hits, positives, caught) in sorted(counts.items()):
        rows.append([site, hits / total, caught / positives if positives else -1.0])

    def gap(values):
        return max(values) - min(values) if values else 0.0

    return {
        "rows": rows,
        "accuracy_gap": gap([row[1] for row in rows]),
        "recall_gap": gap([row[2] for row in rows if row[2] >= 0]),
    }
