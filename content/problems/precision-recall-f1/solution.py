def precision_recall_f1(
    y_true: list[int],
    y_pred: list[int],
    classes: int,
) -> list[list[float]]:
    """Return the three metrics for every class and their column means."""
    actual = [0] * classes
    predicted = [0] * classes
    hits = [0] * classes
    for truth, guess in zip(y_true, y_pred):
        actual[truth] += 1
        predicted[guess] += 1
        if truth == guess:
            hits[truth] += 1

    rows = []
    for tp, n, m in zip(hits, actual, predicted):
        precision = tp / m if m else 0.0
        recall = tp / n if n else 0.0
        f1 = 2 * tp / (n + m) if n + m else 0.0
        rows.append([precision, recall, f1])
    rows.append([sum(column) / classes for column in zip(*rows)])
    return rows
