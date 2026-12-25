import numpy as np


def product_quantize(
    vectors: list[list[float]],
    codebooks: list[list[list[float]]],
) -> dict[str, list]:
    """Encode each block by its nearest centroid and reconstruct the vectors."""
    if not vectors:
        return {"codes": [], "decoded": []}
    books = np.asarray(codebooks, dtype=float)
    blocks = np.asarray(vectors, dtype=float).reshape(len(vectors), len(books), -1)
    deltas = blocks[:, :, None, :] - books[None, :, :, :]
    codes = np.argmin(np.sum(deltas**2, axis=-1), axis=-1)
    selected = books[np.arange(len(books)), codes]
    return {
        "codes": codes.tolist(),
        "decoded": selected.reshape(len(vectors), -1).tolist(),
    }
