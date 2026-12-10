import numpy as np


def kv_cache_append(cached_keys: list[list[float]], cached_values: list[list[float]],
                    query: list[float], new_key: list[float], new_value: list[float]) -> list[float]:
    """Return one token's attention output over its cache and its own key and value."""
    keys = np.asarray([*cached_keys, new_key], dtype=float)
    values = np.asarray([*cached_values, new_value], dtype=float)
    query_array = np.asarray(query, dtype=float)

    scores = (keys @ query_array) / np.sqrt(query_array.size)
    weights = np.exp(scores - scores.max())
    probabilities = weights / weights.sum()
    return (probabilities @ values).tolist()
