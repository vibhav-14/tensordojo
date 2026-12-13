A sorting line records the weight of each parcel but loses the supplier label. For each measurement compute the probability it came from each Gaussian component. Use the supplied model without fitting it.

## Formula

For observation $x_i$, component $k$ has weight $\pi_k$, mean $\mu_k$ and variance $v_k$. Compute its log score and responsibility

$$
a_{ik}=\log\pi_k-\tfrac12\left(\log v_k+(x_i-\mu_k)^2/v_k\right),
\qquad
\gamma_{ik}=\frac{\exp(a_{ik}-m_i)}{\sum_j\exp(a_{ij}-m_i)},\quad m_i=\max_j a_{ij}.
$$

Use natural logarithms. The common Gaussian constant cancels. Subtract the largest log score **within each row** before exponentiating to avoid losing every term to underflow.

## Input

- `values` — Scalar observations in input order.
- `weights` — Positive mixing probabilities in component order.
- `means` — Component means in the same order.
- `variances` — Component variances, each the square of a standard deviation.

## Output

One probability row per observation, with one entry per component in input order.

## Examples

```text
values = [3]
weights = [0.25, 0.75]
means = [2, 4]
variances = [1, 1]
Output: [[0.25, 0.7499999999999999]]
```

The two densities coincide at the midpoint, so the weights decide the split.

```text
values = [5]
weights = [0.5, 0.5]
means = [5, 5]
variances = [1, 4]
Output: [[0.6666666666666666, 0.3333333333333333]]
```

At the shared mean, the first density is twice as high because its standard deviation is half as large.

## Constraints

- There are 0 to 1,000 observations. Return `[]` for none.
- The three parameter lists have equal length from 1 to 32. Weights sum to 1 and are at least $10^{-6}$.
- Absolute observations and means are at most 1,000. Variances are between 0.1 and 1,000 inclusive.
- Numeric answers use relative tolerance `1e-6` and absolute tolerance `1e-8`.
