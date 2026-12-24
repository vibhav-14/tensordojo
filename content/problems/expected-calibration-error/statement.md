An event forecaster publishes positive-class probabilities. Check whether the observed event rate matches the mean forecast within each probability range.

## Formula

1. For probability $p$, use zero-based index $j=\min(\lfloor p\cdot\text{bins}\rfloor,\text{bins}-1)$. Multiply using ordinary Python floating-point arithmetic before taking the floor. A product equal to an integer goes into that index, except that $p=1$ stays in the final bin.
2. For each nonempty bin, take the absolute difference between mean probability $\bar p_j$ and mean label $\bar y_j$. Use the probability of label 1 even when it is below one half.
3. Weight each gap by the bin count $n_j$ divided by the total count $N$. Thus $\mathrm{ECE}=\sum_j(n_j/N)\lvert\bar p_j-\bar y_j\rvert$. Empty bins contribute zero. Return `0.0` for empty lists.

## Input

- `labels` — Outcomes encoded as 0 or 1.
- `probabilities` — Probabilities of outcome 1 in the same order.
- `bins` — Number of equal-width bins.

## Output

The frequency-weighted mean absolute calibration gap, or zero for no observations.

## Examples

```text
labels = [0, 1, 1]
probabilities = [0.25, 0.5, 1.0]
bins = 2
Output: 0.25
```

The first bin contributes 0.25 divided by three. The other contributes 0.5 divided by three.

```text
labels = [1, 0]
probabilities = [0.25, 0.75]
bins = 1
Output: 0.0
```

Both forecasts share a bin. Their mean equals the event frequency, so their errors cancel.

## Constraints

- Both lists have the same length from 0 to 100,000. Probabilities lie in $[0,1]$. The number of bins is between 1 and 10,000 inclusive.
- Numeric answers use relative tolerance `1e-6` and absolute tolerance `1e-8`.
