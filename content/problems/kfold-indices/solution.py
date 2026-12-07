def kfold_indices(labels: list[int] | list[str], k: int) -> list[list[int]]:
    """Return sorted validation indices for each stratified fold."""
    indices_by_label = {}
    for index, label in enumerate(labels):
        indices_by_label.setdefault(label, []).append(index)

    folds = [[] for _ in range(k)]
    next_fold = 0
    for indices in indices_by_label.values():
        for index in indices:
            folds[next_fold].append(index)
            next_fold = (next_fold + 1) % k

    for fold in folds:
        fold.sort()
    return folds
