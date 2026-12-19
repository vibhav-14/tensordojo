Compare two randomly drawn items, one positive and one negative. The positive wins if its score is higher, with half credit for exactly equal scores. Compute the mean credit. For large inputs, consider using ranks to avoid constructing every pair.

## Formula

1. Rank scores in ascending order starting at one. Each group of equal scores receives the mean of the ranks it occupies. Use exact equality of the supplied numbers.
2. Let $S$ be the sum of the positive ranks, $m$ the number of positives and $n$ the number of negatives. Compute $\mathrm{AUC}=(S-m(m+1)/2)/(mn)$.
3. Return `0.0` by convention if either class is missing, including an empty input.

## Input

- `labels` — True labels, with 1 positive and 0 negative.
- `scores` — Scores in matching order, higher for stronger positive predictions.

## Output

The area under the ROC curve, or zero when no positive-negative pair exists.

## Examples

```text
labels = [1, 0, 1, 0]
scores = [8, 5, 5, 1]
Output: 0.875
```

The positive ranks are 4 and 2.5. Subtract 3 from their sum and divide by four pairs.

```text
labels = [1, 1, 0]
scores = [-4, -2, 0]
Output: 0.0
```

The two positive scores both trail the negative score.

## Constraints

- The lists have equal length from 0 to 100,000. Finite scores have magnitude at most $10^{12}$. Aim for $O(N\log N)$ time for $N$ rows.
- Numeric answers use relative tolerance `1e-6` and absolute tolerance `1e-8`.
