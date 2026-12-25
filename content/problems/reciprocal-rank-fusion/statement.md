A library combines keyword and vector searches. Their raw scores use different scales, but both searches supply ordered results. Implement `reciprocal_rank_fusion` to combine the orders without raw scores.

## Formula

1. Ranks start at 1 within each list. Use the first occurrence of each document in that list. Repeated IDs occupy their original positions, so a later document keeps its original rank.
2. Let $k$ be the smoothing constant and $r_i(d)$ the first rank of document $d$ in list $i$. Compute $S(d)=\sum_i 1/(k+r_i(d))$, summing only over lists that contain the document.
3. Return each distinct ID once, in decreasing order of score. Break exact score ties by smaller numeric ID. Compare the sums as exact rational numbers. You can add `Fraction(1, k + rank)` from Python's `fractions` module to avoid floating-point tie errors.
4. An empty list contributes nothing. If there are no IDs across all lists, return an empty list.

## Input

- `rankings` — One list of document IDs per search system, best result first.
- `k` — Nonnegative smoothing constant shared by all lists.

## Output

Return the fused ranking as a list of integer document IDs.

## Examples

### Example 1

**Input**

```json
{"rankings": [[9, 6, 4], [6, 3]], "k": 2}
```

**Output**

```json
[6, 9, 3, 4]
```

Document 6 earns 1/4 plus 1/3. Document 9 earns 1/3, document 3 earns 1/4 and document 4 earns 1/5.

### Example 2

**Input**

```json
{"rankings": [[8, 8, 2], [2, 5]], "k": 0}
```

**Output**

```json
[2, 8, 5]
```

The second occurrence of 8 contributes nothing. Document 2 earns 1/3 plus 1, while 8 earns 1 and 5 earns 1/2.

## Constraints

- There are 0 to 16 lists, each with 0 to 100 entries. IDs are integers in `[0, 10000]`.
- `k` is an integer from 0 to 1000. The fused order must match exactly.
