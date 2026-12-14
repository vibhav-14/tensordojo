import numpy as np


def multinomial_naive_bayes(
    train_counts: list[list[int]],
    train_labels: list[int],
    queries: list[list[int]],
    alpha: float,
) -> list[list[float]]:
    """Return one row of normalised log class posteriors per query."""
    if len(queries) == 0:
        return []

    counts = np.asarray(train_counts, dtype=np.float64)
    _, class_indices, documents_per_class = np.unique(
        train_labels, return_inverse=True, return_counts=True
    )
    word_counts = np.zeros((len(documents_per_class), counts.shape[1]))
    np.add.at(word_counts, class_indices, counts)

    smoothed_counts = word_counts + alpha
    log_likelihoods = np.log(smoothed_counts) - np.log(
        smoothed_counts.sum(axis=1, keepdims=True)
    )
    log_priors = np.log(documents_per_class / len(train_labels))

    scores = np.asarray(queries, dtype=np.float64) @ log_likelihoods.T + log_priors
    shifted = scores - scores.max(axis=1, keepdims=True)
    log_mass = np.log(np.exp(shifted).sum(axis=1, keepdims=True))
    return (shifted - log_mass).tolist()
