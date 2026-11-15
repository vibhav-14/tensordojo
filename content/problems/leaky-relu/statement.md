The rectified linear unit (ReLU) keeps positive values and zeroes out the rest. Leaky ReLU softens that: negative values are scaled by a small slope $\alpha$ instead of being dropped, so their gradient never becomes exactly zero.

Implement `leaky_relu(x, alpha)`. With `alpha = 0` it must behave exactly like the plain ReLU.

## Formula

$$
f(x) =
\begin{cases}
x & \text{if } x > 0 \\
\alpha x & \text{otherwise}
\end{cases}
$$

## Input

- `x`: a number, or a (possibly nested) list of numbers of any shape.
- `alpha`: the slope for non-positive inputs, a float with $\alpha \ge 0$.

## Output

- If `x` is a number, return a single float.
- Otherwise return an array with the same shape as `x`, holding $f$ of each element.

## Examples

**Example 1**

```
Input:  x = [-10.0, -1.0, 2.0], alpha = 0.1
Output: [-1.0, -0.1, 2.0]
```

The two negative values are multiplied by $0.1$; the positive value passes through.

**Example 2**

```
Input:  x = [[1.5, -2.0], [-4.0, 0.25]], alpha = 0.01
Output: [[1.5, -0.02], [-0.04, 0.25]]
```

## Constraints

- `alpha` can be any non-negative number, including values greater than 1. The shortcut $\max(x, \alpha x)$ only matches the definition when $\alpha \le 1$, so branch on the sign of $x$.
- $f(0) = 0$ for every `alpha`.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$; `-0.0` and `0.0` are treated as equal.
