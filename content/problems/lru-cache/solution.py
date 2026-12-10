from collections import OrderedDict


def lru_cache(capacity: int, keys: list[str]) -> dict[str, int | list[str]]:
    """Simulate an LRU cache and report its hits, misses, and evictions."""
    cache: OrderedDict[str, None] = OrderedDict()
    hits = 0
    misses = 0
    evicted: list[str] = []

    for key in keys:
        if key in cache:
            hits += 1
            cache.move_to_end(key)
            continue

        misses += 1
        if capacity == 0:
            continue
        if len(cache) == capacity:
            oldest, _ = cache.popitem(last=False)
            evicted.append(oldest)
        cache[key] = None

    return {"hits": hits, "misses": misses, "evicted": evicted}
