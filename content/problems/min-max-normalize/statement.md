Features measured on very different scales (age in years, income in dollars) can dominate distance-based models and slow down gradient descent. Min-max scaling fixes this by mapping each feature linearly onto $[0, 1]$: the smallest value in a column becomes $0$ and the largest becomes $1$.

Implement `min_max_normalize(X)`, scaling every column of the data matrix independently.

## Formula

For column $j$ with minimum $\min_j$ and maximum $\max_j$:

$$
X'_{i,j} =
\begin{cases}
\dfrac{X_{i,j} - \min_j}{\max_j - \min_j} & \text{if } \max_j > \min_j \\[2ex]
0 & \text{if } \max_j = \min_j \text{ (constant column)}
\end{cases}
$$

## Input

- `X`: a 2-D list with one sample per row and one feature per column.

## Output

- An array with the same shape as `X`, every column rescaled as above.

## Examples

**Example 1**

```
Input:  X = [[1.0, 10.0], [3.0, 30.0], [2.0, 20.0]]
Output: [[0.0, 0.0], [1.0, 1.0], [0.5, 0.5]]
```

Column 0 runs from 1 to 3 and column 1 from 10 to 30. Each is scaled on its own range, so both end up identical.

**Example 2**

```
Input:  X = [[5.0, 0.0], [5.0, 4.0], [5.0, 2.0]]
Output: [[0.0, 0.0], [0.0, 1.0], [0.0, 0.5]]
```

Column 0 is constant, so its range is zero and by definition every value maps to $0$.

## Constraints

- `X` has at least one row and one column. With a single row, every column is constant.
- Scale per column, never with the global minimum and maximum of the whole matrix, and never per row.
- Never divide by zero: handle constant columns explicitly. Your output must not contain `NaN`.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.
