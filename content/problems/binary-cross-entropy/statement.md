Binary cross-entropy (log loss) measures how well predicted probabilities match binary targets. A confident correct prediction costs almost nothing, while a confident wrong one is punished heavily. It is the loss behind logistic regression and every sigmoid output layer.

A prediction of exactly $0$ or $1$ would make the loss infinite, so predictions are first clipped to $[\varepsilon, 1 - \varepsilon]$. Implement `binary_cross_entropy(y_true, y_pred, eps)`.

## Formula

Clip each prediction:

$$p_k = \min\left(\max\left(\hat{y}_k,\ \varepsilon\right),\ 1 - \varepsilon\right)$$

Then average over all $N$ elements, using the natural logarithm:

$$\text{BCE} = -\frac{1}{N} \sum_{k=1}^{N} \Big[\, y_k \ln p_k + (1 - y_k) \ln (1 - p_k) \,\Big]$$

## Input

- `y_true`: targets in $[0, 1]$ (usually hard labels $0$ or $1$), a 1-D or 2-D list.
- `y_pred`: predicted probabilities in $[0, 1]$, same shape as `y_true`.
- `eps`: the clipping bound $\varepsilon$, with $0 < \varepsilon < 0.5$.

## Output

- A single float: the mean loss over every element.

## Examples

**Example 1**

```
Input:  y_true = [1, 0, 1], y_pred = [0.9, 0.2, 0.6], eps = 1e-7
Output: 0.2797765636
```

The per-element losses are $-\ln 0.9 \approx 0.1054$, $-\ln 0.8 \approx 0.2231$ and $-\ln 0.6 \approx 0.5108$. Their mean is about $0.2798$.

**Example 2**

```
Input:  y_true = [1, 0], y_pred = [0.5, 0.5], eps = 1e-7
Output: 0.6931471806
```

A coin-flip prediction costs $\ln 2$ per element, whatever the label.

## Constraints

- Clip with the given `eps` before taking any logarithm. With `eps = 0.01`, a prediction of `0.0` for a positive label costs exactly $-\ln 0.01$.
- Keep both terms of the sum: targets can be soft (for example $0.3$), so do not pick one term based on the label.
- For 2-D inputs, average over all elements (a mean, not a sum).
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.
