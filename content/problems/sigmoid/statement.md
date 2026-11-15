The sigmoid (or logistic) function squashes any real number into the open interval $(0, 1)$. It is the classic activation for binary classifiers, where its output is read as a probability.

Implement `sigmoid(x)` so that it works on a single number and element-wise on an array of any shape.

## Formula

$$\sigma(x) = \frac{1}{1 + e^{-x}}$$

An equivalent form that is handy for negative inputs:

$$\sigma(x) = \frac{e^{x}}{1 + e^{x}}$$

## Input

- `x`: a number, or a (possibly nested) list of numbers of any shape.

## Output

- If `x` is a number, return a single float.
- Otherwise return an array with exactly the same shape as `x`, holding $\sigma$ of each element.

## Examples

**Example 1**

```
Input:  x = 0.0
Output: 0.5
```

$e^{0} = 1$, so $\sigma(0) = 1 / (1 + 1) = 0.5$.

**Example 2**

```
Input:  x = [[1.0, -1.0], [4.0, -4.0]]
Output: [[0.7310585786, 0.2689414214], [0.9820137900, 0.0179862100]]
```

The output keeps the $2 \times 2$ shape. Notice that $\sigma(-x) = 1 - \sigma(x)$.

## Constraints

- Inputs can be as large as $|x| = 1000$. Computing $e^{-x}$ directly for $x = -1000$ overflows, so pick the form of the formula that keeps the exponent non-positive.
- For very negative inputs the true value may underflow to `0.0`; that is accepted.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.
