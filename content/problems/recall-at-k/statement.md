An image search team compares a fast index with an exhaustive search on a single query. Implement `recall_at_k` to measure how many true neighbours survive the speedup.

## Formula

1. Take up to the first `k` entries from each ranked list. Let $E$ be the set of IDs in the exact prefix and $A$ the set in the approximate prefix. Use the order given, including any distance ties.
2. An approximate result may repeat. Each occurrence consumes a rank, but an ID contributes at most one hit. Never scan beyond the cutoff to replace duplicates or missing results.
3. For $|E|>0$, recall is $\frac{|E\cap A|}{|E|}$. Position within a prefix does not affect the score. When the exact list is shorter than `k`, its actual size is the denominator.
4. Return `0.0` if `k` is zero or either list is empty.

## Input

- `exact` — True neighbours in increasing distance order.
- `approximate` — IDs returned by an approximate index, best result first.
- `k` — Maximum number of ranks to inspect in each list.

## Output

Return one floating-point recall value between 0 and 1, inclusive.

## Examples

### Example 1

**Input**

```json
{"exact": [8, 4, 7, 2], "approximate": [7, 9, 8, 4], "k": 3}
```

**Output**

```json
0.6666666666666666
```

The exact prefix contains 8, 4 and 7. The approximate prefix recovers 7 and 8, giving two hits out of three.

### Example 2

**Input**

```json
{"exact": [12, 13, 14], "approximate": [12, 12, 13], "k": 2}
```

**Output**

```json
0.5
```

The repeated 12 uses both available ranks. The later 13 cannot add a second hit.

## Constraints

- Each list contains 0 to 512 integer IDs in `[0, 10000]`. The exact IDs are distinct. The lists may have different lengths.
- `k` is an integer from 0 to 512. Keep the result unrounded. The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
