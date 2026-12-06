---
slug: special-matrices-and-trace
title: "Identity, diagonal, triangular and friends"
summary: "Recognise identity, zero, diagonal, triangular, permutation, orthogonal and block matrices and what each does as a map, then compute the trace and the Frobenius norm and use the cyclic property of the trace."
estimated_minutes: 20
prerequisites: [transpose-and-symmetry]
labs: [matrix-transform-2d]
notation: [identity-matrix, all-ones-vector, diagonal-matrix, trace, frobenius-norm]
---

Most matrices in a derivation are general, but a handful of special shapes keep turning up. Knowing them by sight lets you simplify an expression in one step and predict what a layer does without computing anything.

## Identity, zero and all-ones

The **identity matrix** $\mathbf{I}_n$ is the $n \times n$ matrix with ones on the diagonal and zeros elsewhere:

$$\mathbf{I}_3 = \begin{bmatrix} 1 & 0 & 0 \\ 0 & 1 & 0 \\ 0 & 0 & 1 \end{bmatrix}$$

It is the "do nothing" map: $\mathbf{I}\mathbf{x} = \mathbf{x}$ for every vector, and $\mathbf{A}\mathbf{I} = \mathbf{I}\mathbf{A} = \mathbf{A}$ whenever the shapes fit. It plays the role of the number $1$. The **zero matrix** $\mathbf{0}$ has every entry zero, sends every vector to the zero vector and plays the role of the number $0$. The subscript or the context tells you the shape.

The **all-ones vector** $\mathbf{1} = (1, 1, \dots, 1)$ is handy for sums and means. Since $\mathbf{1}^\top \mathbf{x} = x_1 + \cdots + x_n$, the mean of the entries is $\tfrac{1}{n}\mathbf{1}^\top \mathbf{x}$. The product $\mathbf{1}\mathbf{1}^\top$ is the matrix whose entries are all $1$.

## Diagonal matrices

A **diagonal matrix** has non-zero entries only on its diagonal. We write $\operatorname{diag}(\mathbf{d})$ for the one whose diagonal is the vector $\mathbf{d}$:

$$\operatorname{diag}(2, -1, 3) \begin{bmatrix} 1 \\ 4 \\ 2 \end{bmatrix} = \begin{bmatrix} 2 \cdot 1 \\ -1 \cdot 4 \\ 3 \cdot 2 \end{bmatrix} = \begin{bmatrix} 2 \\ -4 \\ 6 \end{bmatrix}$$

It scales each coordinate independently by its own factor, stretching, shrinking or flipping the axes without mixing them. Multiplying a matrix on the left, $\operatorname{diag}(\mathbf{d})\mathbf{A}$, scales row $i$ of $\mathbf{A}$ by $d_i$, and on the right, $\mathbf{A}\operatorname{diag}(\mathbf{d})$, scales column $j$ by $d_j$. Products of diagonal matrices are diagonal and just multiply the diagonals, so they commute with each other. A diagonal matrix is also trivial to invert: when no $d_i$ is zero, divide by each one. Per-feature scaling and the per-parameter step sizes in adaptive optimisers are diagonal matrices in disguise.

```check
question: 'What is the third entry of $\operatorname{diag}(2, -1, 3)\,(1, 4, 2)$?'
answer: "6"
accept: ["6.0"]
explanation: 'The third diagonal entry is $3$ and the third component of the vector is $2$, so the result is $3 \cdot 2 = 6$. The whole product is $(2, -4, 6)$.'
```

## Triangular matrices

A matrix is **upper triangular** if every entry below the diagonal is zero, and **lower triangular** if every entry above it is. For example

$$\begin{bmatrix} 2 & 1 & 4 \\ 0 & 3 & -1 \\ 0 & 0 & 5 \end{bmatrix}$$

is upper triangular. Products of upper triangular matrices are upper triangular, and a system with a triangular matrix is solved one unknown at a time (back substitution), which is why decompositions such as LU in Module 3 and Cholesky in Module 7 aim for triangular factors. Triangular matrices also appear in models: a **causal mask** in a language model is a lower triangular pattern that stops position $t$ from looking at later positions.

## Permutation matrices

A **permutation matrix** has exactly one $1$ in each row and each column and zeros elsewhere. It reorders the entries of a vector:

$$\begin{bmatrix} 0 & 1 & 0 \\ 0 & 0 & 1 \\ 1 & 0 & 0 \end{bmatrix} \begin{bmatrix} a \\ b \\ c \end{bmatrix} = \begin{bmatrix} b \\ c \\ a \end{bmatrix}$$

Applied from the left to a matrix it reorders the rows, as when you shuffle a dataset. Undoing a permutation is the same as transposing it: $\mathbf{P}^\top \mathbf{P} = \mathbf{I}$.

## Orthogonal matrices (a preview)

A square matrix $\mathbf{Q}$ is **orthogonal** when $\mathbf{Q}^\top \mathbf{Q} = \mathbf{I}$, which means its columns are unit vectors that are orthogonal to one another. Such a matrix preserves lengths and angles: $\|\mathbf{Q}\mathbf{x}\| = \|\mathbf{x}\|$ and $(\mathbf{Q}\mathbf{x}) \cdot (\mathbf{Q}\mathbf{y}) = \mathbf{x} \cdot \mathbf{y}$, because $(\mathbf{Q}\mathbf{x})^\top(\mathbf{Q}\mathbf{y}) = \mathbf{x}^\top \mathbf{Q}^\top \mathbf{Q}\mathbf{y} = \mathbf{x}^\top \mathbf{y}$. Rotations, reflections and permutations are all orthogonal, and orthogonal maps never blow up or shrink a signal, which is why they are used to initialise some deep networks. For the quarter turn $\mathbf{R} = \begin{bmatrix} 0 & -1 \\ 1 & 0 \end{bmatrix}$ one checks directly that $\mathbf{R}^\top \mathbf{R} = \begin{bmatrix} 0 & 1 \\ -1 & 0 \end{bmatrix}\begin{bmatrix} 0 & -1 \\ 1 & 0 \end{bmatrix} = \mathbf{I}$.

The lab from the earlier lesson can show most of these as pictures. Try a diagonal matrix (the grid stretches along the axes), a rotation (the unit square turns, its area unchanged) and a permutation-like swap of the two coordinates (a reflection across the diagonal line).

```lab
key: matrix-transform-2d
```

```check
question: 'Which description fits the matrix $\begin{bmatrix} 0 & 1 \\ 1 & 0 \end{bmatrix}$?'
choices:
  - 'A permutation matrix that swaps the two coordinates, and it is orthogonal'
  - 'A diagonal matrix'
  - 'The identity matrix'
  - 'A matrix that doubles every vector'
answer: 0
explanation: 'It has one $1$ in each row and column, so it is a permutation matrix, and it sends $(x, y)$ to $(y, x)$. It is orthogonal because it preserves lengths, and indeed it equals its own transpose and squares to the identity. It is not diagonal, since its diagonal is zero and its off-diagonal is not.'
```

## Block matrices

Large matrices are often easier to think of as grids of smaller ones, and the multiplication rule still works block by block provided the block shapes fit. A **block diagonal** matrix

$$\begin{bmatrix} \mathbf{A} & \mathbf{0} \\ \mathbf{0} & \mathbf{B} \end{bmatrix}$$

applies $\mathbf{A}$ to the first part of a vector and $\mathbf{B}$ to the second, with no interaction. Multi-head attention and grouped convolutions are block structured in this sense: each head or group handles its own slice.

## Trace and the Frobenius norm

The **trace** of a square matrix is the sum of its diagonal entries:

$$\operatorname{tr}(\mathbf{A}) = \sum_{i=1}^{n} A_{ii}$$

For $\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}$ it is $1 + 4 = 5$. The trace is linear, $\operatorname{tr}(\mathbf{A} + \mathbf{B}) = \operatorname{tr}(\mathbf{A}) + \operatorname{tr}(\mathbf{B})$ and $\operatorname{tr}(\alpha\mathbf{A}) = \alpha \operatorname{tr}(\mathbf{A})$, and $\operatorname{tr}(\mathbf{A}^\top) = \operatorname{tr}(\mathbf{A})$.

Its most useful property is **cyclic invariance**:

$$\operatorname{tr}(\mathbf{A}\mathbf{B}) = \operatorname{tr}(\mathbf{B}\mathbf{A}) \qquad \operatorname{tr}(\mathbf{A}\mathbf{B}\mathbf{C}) = \operatorname{tr}(\mathbf{B}\mathbf{C}\mathbf{A}) = \operatorname{tr}(\mathbf{C}\mathbf{A}\mathbf{B})$$

This holds even when $\mathbf{A}\mathbf{B}$ and $\mathbf{B}\mathbf{A}$ have different sizes, provided both products exist. Take $\mathbf{A} = \begin{bmatrix} 1 & 2 & 3 \\ 4 & 5 & 6 \end{bmatrix}$ and $\mathbf{B} = \begin{bmatrix} 1 & 0 \\ 0 & 1 \\ 1 & 1 \end{bmatrix}$. Then $\mathbf{A}\mathbf{B} = \begin{bmatrix} 4 & 5 \\ 10 & 11 \end{bmatrix}$ has trace $15$, while $\mathbf{B}\mathbf{A}$ is $3 \times 3$ with diagonal $1, 5, 9$, also summing to $15$. Note that you may rotate the factors but not swap two of them: $\operatorname{tr}(\mathbf{A}\mathbf{B}\mathbf{C})$ is usually not $\operatorname{tr}(\mathbf{B}\mathbf{A}\mathbf{C})$.

The **Frobenius norm** treats a matrix as one long vector and takes its $L_2$ norm:

$$\|\mathbf{A}\|_F = \sqrt{\sum_{i,j} A_{ij}^2} = \sqrt{\operatorname{tr}(\mathbf{A}^\top \mathbf{A})}$$

The second form holds because the diagonal entry $(j, j)$ of $\mathbf{A}^\top \mathbf{A}$ is the squared length of column $j$. For $\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}$ the squared sum is $1 + 4 + 9 + 16 = 30$, so $\|\mathbf{A}\|_F = \sqrt{30} \approx 5.48$. Weight decay penalises $\|\mathbf{W}\|_F^2$, and many matrix-approximation problems measure error in this norm.

```check
question: 'What is $\|\mathbf{A}\|_F$ for $\mathbf{A} = \begin{bmatrix} 3 & 0 \\ 0 & 4 \end{bmatrix}$?'
answer: "5"
accept: ["5.0"]
explanation: 'Square every entry and add: $9 + 0 + 0 + 16 = 25$, and the square root is $5$. Equivalently $\operatorname{tr}(\mathbf{A}^\top\mathbf{A}) = 9 + 16 = 25$. The trace itself, $7$, is a different quantity.'
```

```check
question: 'For compatible matrices, which of these is always equal to $\operatorname{tr}(\mathbf{A}\mathbf{B}\mathbf{C})$?'
choices:
  - '$\operatorname{tr}(\mathbf{B}\mathbf{A}\mathbf{C})$'
  - '$\operatorname{tr}(\mathbf{C}\mathbf{A}\mathbf{B})$'
  - '$\operatorname{tr}(\mathbf{A})\operatorname{tr}(\mathbf{B})\operatorname{tr}(\mathbf{C})$'
  - '$\operatorname{tr}(\mathbf{C}\mathbf{B}\mathbf{A})$'
answer: 1
explanation: 'Cyclic invariance allows moving the last factor to the front: $\operatorname{tr}(\mathbf{A}\mathbf{B}\mathbf{C}) = \operatorname{tr}(\mathbf{C}\mathbf{A}\mathbf{B})$. The orders $\mathbf{B}\mathbf{A}\mathbf{C}$ and $\mathbf{C}\mathbf{B}\mathbf{A}$ are not cyclic rotations of $\mathbf{A}\mathbf{B}\mathbf{C}$ and generally give a different number.'
```

```python
import numpy as np

A = np.array([[1.0, 2.0], [3.0, 4.0]])
print(np.trace(A), np.linalg.norm(A))   # 5.0 5.477225575051661
print(np.eye(2) @ A)                    # A unchanged
```
