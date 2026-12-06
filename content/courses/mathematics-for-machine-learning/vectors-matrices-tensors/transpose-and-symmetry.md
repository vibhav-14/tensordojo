---
slug: transpose-and-symmetry
title: "Transposes and symmetric matrices"
summary: "Transpose matrices and vectors, apply the rules for sums and products, recognise symmetric matrices and Gram matrices, and write dot products and quadratic expressions with transposes."
estimated_minutes: 15
prerequisites: [matrix-multiplication]
problems: [matrix-transpose]
notation: [transpose, inner-product-transpose]
---

The transpose is a one-line idea with a large footprint: it flips a matrix over its diagonal, and with it you can write dot products, Gram matrices and quadratic forms as plain matrix products.

## Definition

The **transpose** of $\mathbf{A} \in \mathbb{R}^{m \times n}$ is the matrix $\mathbf{A}^\top \in \mathbb{R}^{n \times m}$ whose rows are the columns of $\mathbf{A}$:

$$(\mathbf{A}^\top)_{ji} = A_{ij}$$

For example

$$\begin{bmatrix} 1 & 2 & 3 \\ 4 & 5 & 6 \end{bmatrix}^\top = \begin{bmatrix} 1 & 4 \\ 2 & 5 \\ 3 & 6 \end{bmatrix}$$

The shape changes from $2 \times 3$ to $3 \times 2$, and an entry at row $i$, column $j$ moves to row $j$, column $i$. Entries on the main diagonal ($i = j$) stay where they are. Transposing twice returns the original, $(\mathbf{A}^\top)^\top = \mathbf{A}$.

Transposing a column vector gives a row vector and the reverse. This is the whole reason the notation exists: if $\mathbf{x}, \mathbf{y} \in \mathbb{R}^n$ are columns, then $\mathbf{x}^\top$ is a $1 \times n$ row, and the matrix product $\mathbf{x}^\top \mathbf{y}$ has shape $(1 \times n)(n \times 1) = 1 \times 1$. That single number is the dot product from earlier:

$$\mathbf{x}^\top \mathbf{y} = \sum_{i=1}^{n} x_i y_i = \mathbf{x} \cdot \mathbf{y}$$

Machine-learning papers use $\mathbf{x}^\top \mathbf{y}$ almost exclusively, because it plugs straight into matrix algebra. The prediction of a linear model is $\hat{y} = \mathbf{w}^\top \mathbf{x} + b$.

```check
question: 'If $\mathbf{A}$ has shape $3 \times 5$, what is the shape of $\mathbf{A}^\top \mathbf{A}$?'
choices:
  - '$3 \times 3$'
  - '$5 \times 5$'
  - '$3 \times 5$'
  - '$5 \times 3$'
answer: 1
explanation: '$\mathbf{A}^\top$ has shape $5 \times 3$, so the product is $(5 \times 3)(3 \times 5) = 5 \times 5$. The product $\mathbf{A}\mathbf{A}^\top$ would be $3 \times 3$.'
```

## Rules

For matrices of compatible shapes and a scalar $\alpha$:

$$(\mathbf{A} + \mathbf{B})^\top = \mathbf{A}^\top + \mathbf{B}^\top \qquad (\alpha\mathbf{A})^\top = \alpha\mathbf{A}^\top \qquad (\mathbf{A}\mathbf{B})^\top = \mathbf{B}^\top \mathbf{A}^\top$$

The last one reverses the order. The reason is in the shapes: if $\mathbf{A}$ is $m \times n$ and $\mathbf{B}$ is $n \times p$, then $(\mathbf{A}\mathbf{B})^\top$ is $p \times m$, and the only way to multiply the transposes into that shape is $\mathbf{B}^\top$ ($p \times n$) on the left and $\mathbf{A}^\top$ ($n \times m$) on the right. It also follows from the entry formula: $(\mathbf{A}\mathbf{B})^\top_{ji} = \sum_k A_{ik} B_{kj} = \sum_k (\mathbf{B}^\top)_{jk} (\mathbf{A}^\top)_{ki}$.

### Worked example

Let $\mathbf{A} = \begin{bmatrix} 1 & 2 \\ 0 & 1 \end{bmatrix}$ and $\mathbf{B} = \begin{bmatrix} 3 & 0 \\ 1 & 1 \end{bmatrix}$. Then $\mathbf{A}\mathbf{B} = \begin{bmatrix} 5 & 2 \\ 1 & 1 \end{bmatrix}$, so $(\mathbf{A}\mathbf{B})^\top = \begin{bmatrix} 5 & 1 \\ 2 & 1 \end{bmatrix}$. In the other direction,

$$\mathbf{B}^\top \mathbf{A}^\top = \begin{bmatrix} 3 & 1 \\ 0 & 1 \end{bmatrix}\begin{bmatrix} 1 & 0 \\ 2 & 1 \end{bmatrix} = \begin{bmatrix} 5 & 1 \\ 2 & 1 \end{bmatrix}$$

The two agree. Using $\mathbf{A}^\top \mathbf{B}^\top$ instead would give $\begin{bmatrix} 3 & 1 \\ 6 & 3 \end{bmatrix}$, which is different. For three factors the reversal continues: $(\mathbf{A}\mathbf{B}\mathbf{C})^\top = \mathbf{C}^\top \mathbf{B}^\top \mathbf{A}^\top$.

```check
question: 'Which expression equals $(\mathbf{A}\mathbf{B}\mathbf{C})^\top$?'
choices:
  - '$\mathbf{A}^\top \mathbf{B}^\top \mathbf{C}^\top$'
  - '$\mathbf{C}^\top \mathbf{B}^\top \mathbf{A}^\top$'
  - '$\mathbf{B}^\top \mathbf{A}^\top \mathbf{C}^\top$'
  - '$\mathbf{C}\mathbf{B}\mathbf{A}$'
answer: 1
explanation: 'Apply the two-factor rule twice: $(\mathbf{A}(\mathbf{B}\mathbf{C}))^\top = (\mathbf{B}\mathbf{C})^\top \mathbf{A}^\top = \mathbf{C}^\top \mathbf{B}^\top \mathbf{A}^\top$. The order is reversed and each factor is transposed.'
```

## Symmetric matrices

A square matrix is **symmetric** when $\mathbf{A}^\top = \mathbf{A}$, that is, $A_{ij} = A_{ji}$ for every $i$ and $j$. It is mirrored across its diagonal:

$$\begin{bmatrix} 2 & -1 & 0 \\ -1 & 5 & 4 \\ 0 & 4 & 3 \end{bmatrix}$$

It is **skew-symmetric** when $\mathbf{A}^\top = -\mathbf{A}$; then the diagonal must be zero and mirrored entries have opposite signs. Any square matrix is the sum of a symmetric part and a skew-symmetric part, $\mathbf{A} = \tfrac{1}{2}(\mathbf{A} + \mathbf{A}^\top) + \tfrac{1}{2}(\mathbf{A} - \mathbf{A}^\top)$.

Symmetric matrices appear whenever the quantity measures a relationship between two things of the same kind: similarity between data points, covariance between features, curvature of a loss. They also have unusually nice properties, which Module 6 develops.

### Gram matrices

For any matrix $\mathbf{X}$ (not necessarily square), the product $\mathbf{X}^\top \mathbf{X}$ is automatically symmetric:

$$(\mathbf{X}^\top \mathbf{X})^\top = \mathbf{X}^\top (\mathbf{X}^\top)^\top = \mathbf{X}^\top \mathbf{X}$$

It is called a **Gram matrix**. With $\mathbf{X} = \begin{bmatrix} 1 & 2 \\ 3 & 4 \\ 5 & 6 \end{bmatrix}$,

$$\mathbf{X}^\top \mathbf{X} = \begin{bmatrix} 1 + 9 + 25 & 2 + 12 + 30 \\ 2 + 12 + 30 & 4 + 16 + 36 \end{bmatrix} = \begin{bmatrix} 35 & 44 \\ 44 & 56 \end{bmatrix}$$

Entry $(i, j)$ is the dot product of column $i$ with column $j$ of $\mathbf{X}$, and that is symmetric in $i$ and $j$. When the rows of $\mathbf{X}$ are data points and the columns features, $\mathbf{X}^\top \mathbf{X}$ is the table of feature-to-feature dot products, which is the main ingredient of the normal equations for linear regression. The other order, $\mathbf{X}\mathbf{X}^\top$, is the $3 \times 3$ table of dot products between data points.

```check
question: 'Which of these matrices is symmetric?'
choices:
  - '$\begin{bmatrix} 1 & 2 \\ 3 & 1 \end{bmatrix}$'
  - '$\begin{bmatrix} 1 & 2 \\ -2 & 1 \end{bmatrix}$'
  - '$\begin{bmatrix} 4 & 7 \\ 7 & 0 \end{bmatrix}$'
  - '$\begin{bmatrix} 4 & 7 & 1 \\ 7 & 0 & 2 \end{bmatrix}$'
answer: 2
explanation: 'A symmetric matrix must be square with $A_{12} = A_{21}$. Only the third matrix has both properties. The first has $2 \ne 3$, the second has $2 \ne -2$ (a skew pattern, but its diagonal is not zero, so it is not skew-symmetric either), and the fourth is not square.'
```

## Quadratic expressions

Transposes let you write sums of squares and cross terms compactly. For a vector $\mathbf{x}$ and a square matrix $\mathbf{A}$, the number $\mathbf{x}^\top \mathbf{A} \mathbf{x}$ is a **quadratic form**. With $\mathbf{A} = \begin{bmatrix} 2 & 1 \\ 1 & 3 \end{bmatrix}$ and $\mathbf{x} = (1, 2)$, we get $\mathbf{A}\mathbf{x} = (4, 7)$, so $\mathbf{x}^\top \mathbf{A} \mathbf{x} = 1 \cdot 4 + 2 \cdot 7 = 18$. Expanding in components gives $2x_1^2 + 2x_1 x_2 + 3x_2^2 = 2 + 4 + 12 = 18$, the same. Special case: $\mathbf{x}^\top \mathbf{x} = \|\mathbf{x}\|_2^2$. Squared errors, Gaussian log-densities and second-order optimisation all use quadratic forms.

## Transposes in code

In NumPy, `A.T` does not move any data. It returns a **view** of the same memory with the roles of the row and column steps swapped, so it is essentially free. Methods that need contiguous memory may copy it afterwards, which is where the cost appears. The practice problem asks you to build the transpose yourself with an index swap, a good way to make the rule $(\mathbf{A}^\top)_{ji} = A_{ij}$ concrete.

```python
import numpy as np

X = np.array([[1, 2], [3, 4], [5, 6]])
print(X.T @ X)                      # [[35 44] [44 56]]
print(np.array_equal(X.T @ X, (X.T @ X).T))  # True
```
