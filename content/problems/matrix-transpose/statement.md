The transpose of a matrix flips it over its main diagonal: rows become columns and columns become rows. It shows up everywhere in machine learning, from computing $X^\top X$ in linear regression to lining up vectors for a dot product.

Implement `matrix_transpose(matrix)`. Using a library transpose is allowed, but try writing the index swap yourself.

## Formula

For an $m \times n$ matrix $A$, the transpose $A^\top$ is the $n \times m$ matrix with

$$(A^\top)_{j,i} = A_{i,j} \quad \text{for } 0 \le i < m,\ 0 \le j < n.$$

## Input

- `matrix`: a 2-D list with $m$ rows of $n$ numbers each.

## Output

- A 2-D array with $n$ rows of $m$ numbers each, the transpose of `matrix`.

## Examples

**Example 1**

```
Input:  matrix = [[1, 2], [3, 4]]
Output: [[1, 3], [2, 4]]
```

**Example 2**

```
Input:  matrix = [[1, 2, 3], [4, 5, 6]]
Output: [[1, 4], [2, 5], [3, 6]]
```

A $2 \times 3$ input gives a $3 \times 2$ output: the first row `[1, 2, 3]` becomes the first column.

## Constraints

- $1 \le m, n$. The matrix may be a single row, a single column or a single element.
- Matrices are often not square. Reshaping an $m \times n$ array to $n \times m$ keeps the elements in row order and is not a transpose.
- Integer and float outputs are both accepted; values are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$, and the output shape must be exactly $n \times m$.
