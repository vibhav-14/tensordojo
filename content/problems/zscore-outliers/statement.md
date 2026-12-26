A sensor array reports several readings at once. Flag unusual cells relative to other values of the same feature in the current batch.

## Formula

For each column separately, include all $n$ rows when finding its mean $\bar{x}$ and **sample** standard deviation $s=\sqrt{\sum_i(x_i-\bar{x})^2/(n-1)}$. Compute $z=(x-\bar{x})/s$ for each value.

Flag a cell exactly when $|z|$ is **strictly greater** than `threshold`. Use score zero throughout constant columns and for a single row. An empty input returns `[]`.

## Input

- `rows` — Measurements with observations in rows and features in columns.
- `threshold` — Nonnegative cutoff in sample standard deviations.

## Output

A boolean mask of the same shape as the input, true at every flagged cell.

## Examples

```text
rows = [[1, 8], [4, 8], [7, 8]]
threshold = 0.8
Output: [[true, false], [false, false], [true, false]]
```

The first column has mean 4 and sample deviation 3, so both extremes exceed the cutoff in magnitude. The second column is constant.

```text
rows = [[3], [5], [7]]
threshold = 1
Output: [[false], [false], [false]]
```

Both extremes have absolute score exactly one, which leaves them unflagged.

## Constraints

- Between 0 and 5,000 rows of equal width from 1 to 32. Entries are integers of magnitude at most $10^6$.
- The threshold is between 0 and 10. Scores either equal the cutoff exactly with integer mean and nonzero integer deviation, are zero by convention, or differ from the cutoff by at least $10^{-7}$.
- The shape and every boolean must match exactly.
