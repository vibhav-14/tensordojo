A model team monitors the lengths of incoming support requests. The two batches can contain different numbers of requests. Implement `population_stability_index` to measure how the distribution across fixed length bins has changed.

## Formula

1. Divide each historical count by the total historical count. Repeat with the current counts and their own total.
2. Replace each zero proportion with `epsilon`. Leave every positive proportion unchanged, even if it is smaller than `epsilon`. Do not renormalise after this step.
3. Let $p_i$ and $q_i$ denote the resulting historical and current proportions in bin $i$. The index is $\sum_i (q_i-p_i)\ln(q_i/p_i)$. Use the natural logarithm. A bin empty in both batches contributes zero.

## Input

- `reference` — Historical counts in the agreed bin order.
- `current` — Counts for the latest batch in exactly the same bin order.
- `epsilon` — Replacement proportion for a bin with zero observations.

## Output

Return the population stability index as one floating-point number.

## Examples

### Example 1

**Input**

```json
{"reference": [9, 3], "current": [4, 12], "epsilon": 0.01}
```

**Output**

```json
1.0986122886681098
```

The proportions change from (0.75, 0.25) to (0.25, 0.75). Both bins contribute half the natural log of 3.

### Example 2

**Input**

```json
{"reference": [0, 10], "current": [3, 3], "epsilon": 0.05}
```

**Output**

```json
1.3827368821272934
```

The vectors after replacement are (0.05, 1) and (0.5, 0.5). The contributions are 0.45 times the natural log of 10 and 0.5 times the natural log of 2.

## Constraints

- The lists have equal length from 1 to 1,024. Counts are integers in `[0, 1000000]` and each list has a strictly positive total.
- `epsilon` lies in `[0.000000001, 0.1]` and is already in proportion units.
- Keep results unrounded. The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
