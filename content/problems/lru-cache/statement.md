A chart service keeps recently requested thumbnails in a cache so it can reuse them. Simulate a **least recently used** (LRU) cache and report how often it finds a requested thumbnail and which keys it evicts.

## Input

- `capacity` is the maximum number of keys the cache can hold.
- `keys` is the list of requested keys in access order.

## Rules

1. Start with an empty cache. Process requests from left to right. Recency depends only on position in the list, so two requests never tie.
2. If the requested key is in the cache, count one hit and mark that key as most recently used.
3. Otherwise, count one miss. With zero capacity, leave the cache empty. With positive capacity, evict the least recently used key if the cache is already full, then insert the requested key as most recently used.
4. Append each evicted key to `"evicted"` at the moment it leaves the cache. A key can appear several times if it is reinserted and evicted again.

## Output

Return a dictionary with `"hits"` and `"misses"` as integer counts and `"evicted"` as a list of keys in eviction order.

## Examples

### A hit changes which key leaves next

```text
capacity = 2
keys = ["red", "teal", "red", "ochre", "teal"]
Output: {"hits": 1, "misses": 4, "evicted": ["teal", "red"]}
```

The third request hits `"red"` and makes it more recent than `"teal"`. The `"ochre"` request evicts `"teal"`. Requesting `"teal"` again misses and evicts `"red"`.

### No room to keep an entry

```text
capacity = 0
keys = ["silver", "silver", "bronze"]
Output: {"hits": 0, "misses": 3, "evicted": []}
```

Every request misses because the cache holds nothing. An uncached request doesn't count as an eviction.

## Constraints

- `capacity` is an integer from 0 through 10,000.
- `keys` contains at most 10,000 strings. Each string has 1 through 64 characters. Compare keys exactly, including their case.
- An empty request list gives zero hits, zero misses, and an empty eviction list.
- Counts and eviction order are compared exactly.
