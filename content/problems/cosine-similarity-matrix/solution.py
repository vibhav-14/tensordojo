import numpy as np


def cosine_similarity_matrix(A: list[list[float]], B: list[list[float]]) -> list[list[float]]:
    """Return the cosine similarity between every row of A and every row of B."""
    A = np.asarray(A, dtype=float)
    B = np.asarray(B, dtype=float)
    norm_a = np.linalg.norm(A, axis=1)
    norm_b = np.linalg.norm(B, axis=1)
    # Normalize rows first (zero rows stay zero) so no denominator is ever 0
    # and no epsilon distorts tiny vectors.
    unit_a = A / np.where(norm_a == 0, 1.0, norm_a)[:, None]
    unit_b = B / np.where(norm_b == 0, 1.0, norm_b)[:, None]
    return unit_a @ unit_b.T
