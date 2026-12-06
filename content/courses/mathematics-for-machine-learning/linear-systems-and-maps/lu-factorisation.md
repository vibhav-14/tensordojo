---
slug: lu-factorisation
title: "Elimination as a factorisation"
summary: "Record the multipliers of Gaussian elimination as a lower triangular matrix, so that one elimination serves every right-hand side, with a permutation matrix for row swaps."
estimated_minutes: 20
prerequisites: [matrix-inverse, special-matrices-and-trace]
notation: [lu-factorisation]
---

Elimination on $[\mathbf{A} \mid \mathbf{b}]$ treats the matrix and the right-hand side together, so a new $\mathbf{b}$ means starting again. That is wasteful when the same $\mathbf{A}$ is used many times, as it is when you fit a model to several targets, step a simulation forward, or evaluate a Gaussian process at new points. The **LU factorisation** splits the work: eliminate $\mathbf{A}$ once, remember what you did, and then each new $\mathbf{b}$ costs very little.

## The idea

Two kinds of triangular matrices appear. A **lower triangular** matrix has zeros above the diagonal; an **upper triangular** matrix has zeros below it. Elimination turns $\mathbf{A}$ into an upper triangular $\mathbf{U}$, the echelon form. Every step subtracted a multiple of a pivot row from a lower row. Collect those multipliers in a lower triangular matrix $\mathbf{L}$ with ones on its diagonal, and the whole story is

$$\mathbf{A} = \mathbf{L}\mathbf{U}$$

Why does this hold? Each replacement $R_i \leftarrow R_i - \ell_{ij}R_j$ is undone by adding $\ell_{ij}R_j$ back. Rebuilding $\mathbf{A}$ from $\mathbf{U}$ means replaying all those additions in reverse order, and that product of undo-steps is exactly the matrix $\mathbf{L}$, with each multiplier $\ell_{ij}$ in row $i$, column $j$.

In matrix terms, the step $R_2 \leftarrow R_2 - 2R_1$ on a $3 \times 3$ matrix is multiplication on the left by an elimination matrix, and the undo-step is its inverse:

$$\mathbf{E}_{21} = \begin{bmatrix}1 & 0 & 0\\ -2 & 1 & 0\\ 0 & 0 & 1\end{bmatrix}, \qquad \mathbf{E}_{21}^{-1} = \begin{bmatrix}1 & 0 & 0\\ 2 & 1 & 0\\ 0 & 0 & 1\end{bmatrix}$$

The inverse is the same matrix with the sign of the multiplier flipped. If the steps are $\mathbf{E}_{21}$, $\mathbf{E}_{31}$ and $\mathbf{E}_{32}$ in that order, then $\mathbf{E}_{32}\mathbf{E}_{31}\mathbf{E}_{21}\mathbf{A} = \mathbf{U}$, so $\mathbf{A} = \mathbf{E}_{21}^{-1}\mathbf{E}_{31}^{-1}\mathbf{E}_{32}^{-1}\mathbf{U}$. That product of inverses is $\mathbf{L}$, and in this order the multipliers drop into place without mixing.

### Worked example

Use the matrix from the elimination lesson. The multipliers were $2$ (row 2 minus $2\times$ row 1), $-1$ (row 3 minus $-1\times$ row 1) and $3$ (row 3 minus $3\times$ the new row 2):

$$\underbrace{\begin{bmatrix}2 & 1 & -1\\ 4 & 3 & 1\\ -2 & 2 & 3\end{bmatrix}}_{\mathbf{A}} = \underbrace{\begin{bmatrix}1 & 0 & 0\\ 2 & 1 & 0\\ -1 & 3 & 1\end{bmatrix}}_{\mathbf{L}} \underbrace{\begin{bmatrix}2 & 1 & -1\\ 0 & 1 & 3\\ 0 & 0 & -7\end{bmatrix}}_{\mathbf{U}}$$

Check the last row of the product: $-1 \cdot (2, 1, -1) + 3 \cdot (0, 1, 3) + 1 \cdot (0, 0, -7) = (-2, -1 + 3, 1 + 9 - 7) = (-2, 2, 3)$, which is the last row of $\mathbf{A}$.

The factorisation also gives the determinant. It is the product of the diagonal of $\mathbf{U}$ (the diagonal of $\mathbf{L}$ is all ones): $2 \cdot 1 \cdot (-7) = -14$, matching the determinants lesson.

## Solving with $\mathbf{L}$ and $\mathbf{U}$

To solve $\mathbf{A}\mathbf{x} = \mathbf{b}$, write it as $\mathbf{L}(\mathbf{U}\mathbf{x}) = \mathbf{b}$ and solve two triangular systems.

1. **Forward substitution**: solve $\mathbf{L}\mathbf{y} = \mathbf{b}$ from the top down. Each equation has one new unknown.
2. **Back substitution**: solve $\mathbf{U}\mathbf{x} = \mathbf{y}$ from the bottom up.

For $\mathbf{b} = (3, 11, 5)$ in our example:

- Forward: $y_1 = 3$; $2y_1 + y_2 = 11$ gives $y_2 = 5$; $-y_1 + 3y_2 + y_3 = 5$ gives $y_3 = 5 + 3 - 15 = -7$. So $\mathbf{y} = (3, 5, -7)$.
- Back: $-7z = -7$ gives $z = 1$; $y + 3z = 5$ gives $y = 2$; $2x + y - z = 3$ gives $x = 1$.

The answer $(1, 2, 1)$ matches the elimination lesson, and $\mathbf{y}$ is precisely the right-hand column that elimination produced. That is no coincidence: $\mathbf{L}$ stored the steps that were applied to $\mathbf{b}$.

Now a second right-hand side, $\mathbf{b}' = (2, 8, 3)$, requires no new elimination. Forward: $y_1 = 2$, $y_2 = 8 - 4 = 4$, $y_3 = 3 + 2 - 12 = -7$. Back: $z = 1$, $y = 4 - 3 = 1$, $x = (2 - 1 + 1)/2 = 1$. So $\mathbf{x} = (1, 1, 1)$, which indeed gives $\mathbf{A}(1, 1, 1) = (2, 8, 3)$.

```check
question: 'Solve $\mathbf{L}\mathbf{y} = \mathbf{b}$ by forward substitution, where $\mathbf{L} = \begin{bmatrix}1 & 0\\ 3 & 1\end{bmatrix}$ and $\mathbf{b} = (2, 7)$. What is $\mathbf{y}$?'
choices:
  - '$(2, 1)$'
  - '$(2, 7)$'
  - '$(2, 13)$'
  - '$(-2, 1)$'
answer: 0
explanation: 'The first equation is $y_1 = 2$. The second is $3y_1 + y_2 = 7$, so $y_2 = 7 - 6 = 1$. The choice $(2, 7)$ ignores $\mathbf{L}$, and $(2, 13)$ adds $3y_1$ instead of subtracting it.'
```

## Why bother: the cost

Factoring costs about $\tfrac{2}{3}n^3$ operations, the same as one elimination. Each triangular solve costs about $n^2$ operations, so each new right-hand side (forward plus back) costs about $2n^2$. For $n = 1000$ the factorisation is about $7 \times 10^8$ operations and each new right-hand side about $2 \times 10^6$, hundreds of times cheaper. For $100$ right-hand sides, factoring once and solving $100$ times costs about $9 \times 10^8$ operations, while a fresh elimination for each costs about $7 \times 10^{10}$, roughly $80$ times as much. This is why `scipy.linalg.lu_factor` and `lu_solve` exist, and why libraries cache a factorisation when a matrix is reused. It also explains why you do not form $\mathbf{A}^{-1}$: the factorisation does everything the inverse would do, faster.

## Row swaps and $\mathbf{P}\mathbf{A} = \mathbf{L}\mathbf{U}$

Some matrices cannot be reduced without a swap. $\begin{bmatrix}0 & 1\\ 1 & 0\end{bmatrix}$ has a zero in the first pivot position, and partial pivoting swaps rows for the sake of accuracy even when no entry is zero. Swaps are recorded by a **permutation matrix** $\mathbf{P}$, an identity matrix with its rows reordered. Multiplying $\mathbf{P}\mathbf{A}$ reorders the rows of $\mathbf{A}$ as the swaps did, and then a plain factorisation exists:

$$\mathbf{P}\mathbf{A} = \mathbf{L}\mathbf{U}$$

Solving becomes: permute the right-hand side to get $\mathbf{P}\mathbf{b}$, then do the two triangular solves. Practical libraries always return a pivoted factorisation.

```check
question: 'Why does a practical LU routine return a permutation matrix $\mathbf{P}$ as well as $\mathbf{L}$ and $\mathbf{U}$?'
choices:
  - 'To make $\mathbf{L}$ symmetric'
  - 'To record row swaps needed when a pivot is zero or too small to divide by safely'
  - 'To store the solution $\mathbf{x}$'
  - 'To speed up multiplication by $\mathbf{U}$'
answer: 1
explanation: 'A zero pivot cannot be used to clear a column, and a tiny one amplifies rounding error, so rows are swapped. $\mathbf{P}$ remembers the swaps, giving $\mathbf{P}\mathbf{A} = \mathbf{L}\mathbf{U}$.'
```

```check
question: 'You must solve $\mathbf{A}\mathbf{x} = \mathbf{b}_k$ for $200$ different vectors $\mathbf{b}_k$ with the same $1000 \times 1000$ matrix. What is the sensible plan?'
choices:
  - 'Run Gaussian elimination on $[\mathbf{A} \mid \mathbf{b}_k]$ from scratch for each $k$'
  - 'Factor $\mathbf{A}$ once, then do a forward and a back substitution for each $\mathbf{b}_k$'
  - 'Compute $\mathbf{A}^{-1}$ for each $k$'
  - 'Compute $\det(\mathbf{A})$ first and then guess'
answer: 1
explanation: 'The factorisation costs about $7 \times 10^8$ operations once, and each right-hand side then costs about $2 \times 10^6$. Repeating full elimination pays the cubic cost $200$ times.'
```
