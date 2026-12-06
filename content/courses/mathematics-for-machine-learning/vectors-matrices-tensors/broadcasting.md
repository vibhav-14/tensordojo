---
slug: broadcasting
title: "Broadcasting rules"
summary: "Predict the result shape of an operation between arrays of different shapes, use broadcasting to vectorise per-row and per-column work, and avoid its silent bugs such as accidental outer products."
estimated_minutes: 15
prerequisites: [tensors-and-shapes]
problems: [min-max-normalize, stable-softmax]
notation: [shape-tuple]
---

You can add a bias vector to a whole batch of activations, or subtract a column mean from a whole data matrix, without writing a loop and without copying the vector a thousand times. **Broadcasting** is the rule that makes those expressions mean something. It is also the source of some of the quietest bugs in numerical code, so it pays to know the rule exactly.

## The rule

When an operation combines two arrays element by element, NumPy and every framework modelled on it line up the two shapes **from the right**, the trailing axes first. Compare each pair of lengths:

1. If the lengths are equal, the pair is fine and the result has that length.
2. If one of them is $1$, that array is stretched along the axis to match the other, and the result has the larger length.
3. Otherwise the shapes are incompatible and the operation raises an error.

If one array has fewer axes, it is padded with axes of length $1$ on the **left** before the comparison.

Shape tuples such as $(n, 1)$ and $(1, d)$ are how the rule is usually written. Some cases:

| Left shape | Right shape | Result |
|---|---|---|
| $(3, 4)$ | $(4)$ | $(3, 4)$ |
| $(3, 1)$ | $(1, 4)$ | $(3, 4)$ |
| $(3, 4)$ | $(3, 1)$ | $(3, 4)$ |
| $(3, 4)$ | $(3)$ | error: $4$ versus $3$ |
| $(6, 1, 4)$ | $(5, 1)$ | $(6, 5, 4)$ |

For the last row, pad the right shape to $(1, 5, 1)$ and compare pair by pair from the right: $4$ with $1$ gives $4$, $1$ with $5$ gives $5$, and $6$ with $1$ gives $6$.

Nothing is physically copied by the stretch. The library behaves as if the length-$1$ axis were repeated, which is why broadcasting is cheap in time and memory, as long as you think only about the operation's inputs.

```check
question: 'What is the shape of the sum of an array of shape $(5, 1)$ and an array of shape $(1, 4)$?'
choices:
  - '$(5, 4)$'
  - '$(4, 5)$'
  - '$(5, 1)$'
  - 'The operation raises an error'
answer: 0
explanation: 'Compare from the right: $1$ with $4$ gives $4$, and $5$ with $1$ gives $5$. The result is $(5, 4)$. Each of the $20$ entries is a sum of one entry from each input. The expression mixes a column and a row, and there is no incompatibility because every mismatch involves a $1$.'
```

## Bias and per-column operations

The most common use is adding a vector to every row of a matrix. A batch of layer outputs has shape $(B, D)$ and the bias has shape $(D)$. The bias is padded to $(1, D)$ and stretched down the batch, so each row receives the same bias.

The same pattern gives per-column statistics. Take the data matrix with one sample per row

$$\mathbf{X} = \begin{bmatrix} 1 & 10 \\ 3 & 30 \\ 2 & 20 \end{bmatrix}, \quad \text{shape } (3, 2)$$

The column minimum is $(1, 10)$ and the column maximum is $(3, 30)$, both of shape $(2)$. Min-max scaling is then one expression,

$$\frac{\mathbf{X} - \min}{\max - \min} = \begin{bmatrix} 0 & 0 \\ 1 & 1 \\ 0.5 & 0.5 \end{bmatrix}$$

in which the shapes $(3, 2)$ and $(2)$ broadcast along the rows. The first practice problem is exactly this, with the extra care that a constant column has $\max - \min = 0$ and needs a guard against dividing by zero.

## Per-row operations need the extra axis

Normalising each **row** is where people stumble. The mean over axis $1$ of a $(3, 2)$ matrix has shape $(3)$, and $(3, 2)$ against $(3)$ lines up $2$ with $3$ and fails. The row means have to be a column, shape $(3, 1)$. Asking the reduction to **keep dimensions** (`keepdims=True`) leaves the collapsed axis behind with length $1$ and makes it work:

$$\mathbf{X} - \text{(row means, shape } (3, 1)) \quad \text{is fine; subtracting shape } (3) \text{ is not.}$$

The stable softmax in the second practice problem follows this pattern. For logits of shape $(B, K)$, the row maxima come out of `max(axis=-1, keepdims=True)` with shape $(B, 1)$, and subtracting them shifts every row independently so that the largest entry is $0$.

```check
question: 'You have logits `Z` of shape $(B, K)$ and want to subtract each row''s maximum. Which version works as intended?'
choices:
  - '`Z - Z.max(axis=0)`'
  - '`Z - Z.max(axis=-1)`'
  - '`Z - Z.max(axis=-1, keepdims=True)`'
  - '`Z - Z.max()`'
answer: 2
explanation: 'The row maxima have to be a column of shape $(B, 1)$, which `keepdims=True` provides. Without it the maxima have shape $(B)$, which fails (or, if $B = K$, silently subtracts the wrong thing). The first choice uses column maxima, and the last uses one global maximum for every row.'
```

## Silent bugs

Because the rule is so permissive, a mistake in shapes can run to completion. Two patterns are worth memorising.

**Accidental outer product.** Suppose predictions have shape $(n)$ and targets have shape $(n, 1)$, say because they came from a column of a table. The expression `y_hat - y` is not element by element: $(n)$ is padded to $(1, n)$ and the pair $(1, n)$ against $(n, 1)$ broadcasts to $(n, n)$. For $\hat{\mathbf{y}} = (1, 2, 3)$ and $\mathbf{y} = (1, 2, 3)^\top$ (a column) the result is

$$\begin{bmatrix} 0 & 1 & 2 \\ -1 & 0 & 1 \\ -2 & -1 & 0 \end{bmatrix}$$

and its mean of squares is not the mean squared error, even though the predictions are perfect. No error is raised. The remedy is to check shapes at the boundaries of a function, and to keep a vector as $(n)$ or as $(n, 1)$ consistently.

**Wrong axis, right size.** A square matrix hides the problem. Take $\mathbf{X} = \begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}$ whose row means are $(1.5, 3.5)$. Writing `X - X.mean(axis=1)` subtracts the vector $(1.5, 3.5)$ from every row, giving $\begin{bmatrix} -0.5 & -1.5 \\ 1.5 & 0.5 \end{bmatrix}$. The correct version with `keepdims=True` subtracts $1.5$ from the first row and $3.5$ from the second, giving $\begin{bmatrix} -0.5 & 0.5 \\ -0.5 & 0.5 \end{bmatrix}$. Both have the right shape.

```check
question: 'Predictions `p` have shape $(5)$ and targets `t` have shape $(5, 1)$. What is the shape of `p - t`?'
answer: "(5, 5)"
accept: ["5x5", "5 x 5", "5 by 5", "(5,5)", "5, 5", "5,5", "5×5"]
explanation: 'Pad `p` to $(1, 5)$ and compare it with $(5, 1)$ from the right: $5$ with $1$ gives $5$, and $1$ with $5$ gives $5$. The result is a $5 \times 5$ grid of all pairwise differences, not the $5$ element-wise differences you wanted.'
```

## Cost

Broadcasting avoids materialising the stretched copy, but its **result** always has the full size. The pairwise differences above have $n^2$ entries. With $n = 100{,}000$ examples that is $10^{10}$ numbers, about $80$ GB in double precision, which is how an innocent-looking subtraction crashes a machine. When you do want all pairs, as in a distance matrix between two point sets, broadcasting is the right tool, and you should size the result before you run it.

## Broadcasting in models

- **Biases:** $(B, D) + (D)$.
- **Normalisation layers:** per-sample or per-feature means and variances, shapes like $(B, 1)$ or $(1, D)$, broadcast back over the tensor they were computed from.
- **Attention masks:** an additive mask of shape $(B, 1, 1, T)$ added to scores of shape $(B, h, T, T)$ hides some positions in every head and every query row at once.
- **Pairwise distances:** subtracting $(m, 1, d)$ from $(1, n, d)$ gives all $m \cdot n$ difference vectors in a $(m, n, d)$ tensor.

```python
import numpy as np

X = np.array([[1.0, 10.0], [3.0, 30.0], [2.0, 20.0]])
print((X - X.min(axis=0)) / (X.max(axis=0) - X.min(axis=0)))   # [[0 0] [1 1] [.5 .5]]

p = np.array([1.0, 2.0, 3.0])
t = np.array([[1.0], [2.0], [3.0]])
print((p - t).shape)                                           # (3, 3), not (3,)
```
