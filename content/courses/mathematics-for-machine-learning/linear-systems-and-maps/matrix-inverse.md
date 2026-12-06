---
slug: matrix-inverse
title: "Undoing a transformation"
summary: "Define the inverse as the map that undoes a matrix, know exactly when it exists, compute it with the two-by-two formula or Gauss-Jordan elimination, and see why code solves systems instead of forming inverses."
estimated_minutes: 20
prerequisites: [determinants, solution-sets]
labs: [matrix-transform-2d]
notation: [matrix-inverse, inverse-transpose]
---

If a matrix $\mathbf{A}$ moves every point somewhere, can you move them all back? The **inverse** $\mathbf{A}^{-1}$ is the matrix that does this, and it gives a clean formula for solving systems: if $\mathbf{A}\mathbf{x} = \mathbf{b}$, then $\mathbf{x} = \mathbf{A}^{-1}\mathbf{b}$. The formula is beautiful, and, as we will see, it is usually not how you should compute anything.

## Definition

A square matrix $\mathbf{A}$ is **invertible** when there is a matrix $\mathbf{A}^{-1}$ with

$$\mathbf{A}^{-1}\mathbf{A} = \mathbf{A}\mathbf{A}^{-1} = \mathbf{I}$$

where $\mathbf{I}$ is the identity, the map that changes nothing. Applying $\mathbf{A}$ and then $\mathbf{A}^{-1}$ brings every vector home. In the lab, enter $\mathbf{A}$ and note where $\mathbf{e}_1$ and $\mathbf{e}_2$ land. Then enter $\mathbf{A}^{-1}$ and see that it sends those two images back to the axes.

```lab
key: matrix-transform-2d
```

## When does the inverse exist?

For a square $n \times n$ matrix, the following statements are all equivalent. If one is true, so are all the others.

- $\mathbf{A}$ is invertible.
- $\det(\mathbf{A}) \neq 0$.
- Elimination finds a pivot in every column.
- The only solution of $\mathbf{A}\mathbf{x} = \mathbf{0}$ is $\mathbf{x} = \mathbf{0}$.
- $\mathbf{A}\mathbf{x} = \mathbf{b}$ has exactly one solution for every $\mathbf{b}$.

The reasoning is the geometry of the previous lessons. A singular matrix squashes the plane onto a line, and a line cannot be stretched back into a plane: different inputs share an output, so no function can send each output back to its unique input. A matrix of zero determinant has no inverse for exactly this reason.

## The $2 \times 2$ formula

For $\mathbf{A} = \begin{bmatrix}a & b\\ c & d\end{bmatrix}$ with $ad - bc \neq 0$,

$$\mathbf{A}^{-1} = \frac{1}{ad - bc}\begin{bmatrix}d & -b\\ -c & a\end{bmatrix}$$

Swap the diagonal entries, negate the off-diagonal ones and divide by the determinant. Example: $\mathbf{A} = \begin{bmatrix}2 & 1\\ 5 & 3\end{bmatrix}$ has $\det = 6 - 5 = 1$, so $\mathbf{A}^{-1} = \begin{bmatrix}3 & -1\\ -5 & 2\end{bmatrix}$. Check by multiplying:

$$\begin{bmatrix}2 & 1\\ 5 & 3\end{bmatrix}\begin{bmatrix}3 & -1\\ -5 & 2\end{bmatrix} = \begin{bmatrix}6 - 5 & -2 + 2\\ 15 - 15 & -5 + 6\end{bmatrix} = \begin{bmatrix}1 & 0\\ 0 & 1\end{bmatrix}$$

The division by $\det(\mathbf{A})$ shows why the formula fails exactly when the matrix is singular. How close a matrix is to singular cannot be read from the size of its determinant alone; the condition number, in a later module, measures that.

```check
question: 'What is the inverse of $\begin{bmatrix}5 & 3\\ 2 & 4\end{bmatrix}$?'
choices:
  - '$\frac{1}{14}\begin{bmatrix}4 & -3\\ -2 & 5\end{bmatrix}$'
  - '$\frac{1}{14}\begin{bmatrix}5 & -3\\ -2 & 4\end{bmatrix}$'
  - '$\frac{1}{26}\begin{bmatrix}4 & -3\\ -2 & 5\end{bmatrix}$'
  - '$\begin{bmatrix}4 & -3\\ -2 & 5\end{bmatrix}$'
answer: 0
explanation: 'The determinant is $5 \cdot 4 - 3 \cdot 2 = 14$. Swapping the diagonal gives $\begin{bmatrix}4 & \cdot\\ \cdot & 5\end{bmatrix}$, negating the off-diagonal entries gives $-3$ and $-2$, and dividing by $14$ finishes the job. The second choice forgot to swap the diagonal, the third used the wrong determinant ($5 \cdot 4 + 3 \cdot 2 = 26$) and the last forgot to divide.'
```

## Gauss-Jordan elimination

For bigger matrices, write $\mathbf{A}$ next to the identity and row-reduce until the left side becomes $\mathbf{I}$. The right side then holds $\mathbf{A}^{-1}$, because the same row operations that turn $\mathbf{A}$ into $\mathbf{I}$ turn $\mathbf{I}$ into $\mathbf{A}^{-1}$. For $\mathbf{A} = \begin{bmatrix}1 & 2\\ 3 & 4\end{bmatrix}$:

$$\left[\begin{array}{cc|cc}1 & 2 & 1 & 0\\ 3 & 4 & 0 & 1\end{array}\right] \xrightarrow{R_2 \leftarrow R_2 - 3R_1} \left[\begin{array}{cc|cc}1 & 2 & 1 & 0\\ 0 & -2 & -3 & 1\end{array}\right]$$

$$\xrightarrow{R_2 \leftarrow -\tfrac{1}{2}R_2} \left[\begin{array}{cc|cc}1 & 2 & 1 & 0\\ 0 & 1 & \tfrac{3}{2} & -\tfrac{1}{2}\end{array}\right] \xrightarrow{R_1 \leftarrow R_1 - 2R_2} \left[\begin{array}{cc|cc}1 & 0 & -2 & 1\\ 0 & 1 & \tfrac{3}{2} & -\tfrac{1}{2}\end{array}\right]$$

So $\mathbf{A}^{-1} = \begin{bmatrix}-2 & 1\\ \tfrac{3}{2} & -\tfrac{1}{2}\end{bmatrix}$, which agrees with the formula: $\det = -2$ and $\tfrac{1}{-2}\begin{bmatrix}4 & -2\\ -3 & 1\end{bmatrix}$. If a pivot goes missing during the process, the matrix is singular and has no inverse.

## Rules for combining inverses

Undoing a sequence of steps means undoing the last step first. You put on socks and then shoes, so you take off the shoes and then the socks:

$$(\mathbf{A}\mathbf{B})^{-1} = \mathbf{B}^{-1}\mathbf{A}^{-1}$$

The inverse also commutes with the transpose: $(\mathbf{A}^\top)^{-1} = (\mathbf{A}^{-1})^\top$, often abbreviated $\mathbf{A}^{-\top}$. And $\det(\mathbf{A}^{-1}) = 1/\det(\mathbf{A})$: undoing a map that doubles area must halve it.

```check
question: 'For invertible $n \times n$ matrices $\mathbf{A}$ and $\mathbf{B}$, which expression equals $(\mathbf{A}\mathbf{B})^{-1}$?'
choices:
  - '$\mathbf{A}^{-1}\mathbf{B}^{-1}$'
  - '$\mathbf{B}^{-1}\mathbf{A}^{-1}$'
  - '$(\mathbf{A} + \mathbf{B})^{-1}$'
  - '$\mathbf{B}\mathbf{A}$'
answer: 1
explanation: 'Check: $(\mathbf{A}\mathbf{B})(\mathbf{B}^{-1}\mathbf{A}^{-1}) = \mathbf{A}(\mathbf{B}\mathbf{B}^{-1})\mathbf{A}^{-1} = \mathbf{A}\mathbf{A}^{-1} = \mathbf{I}$. Matrix multiplication does not commute, so the order cannot be left unchanged, and an inverse of a sum has no such simple form.'
```

## Solve, do not invert

Although $\mathbf{x} = \mathbf{A}^{-1}\mathbf{b}$ is correct on paper, numerical code calls a solver such as `numpy.linalg.solve(A, b)`, which eliminates directly. Reasons:

- It is cheaper. Forming the inverse takes about three times the work of a single solve.
- It is more accurate. Rounding error accumulates in an explicit inverse, especially for matrices that are nearly singular, where tiny changes in $\mathbf{b}$ cause huge changes in $\mathbf{x}$. Nearness to singular is measured by the condition number (a later module), not by the determinant: a $100 \times 100$ matrix $0.1\,\mathbf{I}$ has determinant $10^{-100}$ and is perfectly well behaved.
- The inverse of a sparse matrix is generally dense, so it wastes memory too.

A familiar example is the normal equation of linear regression, $\mathbf{w} = (\mathbf{X}^\top\mathbf{X})^{-1}\mathbf{X}^\top\mathbf{y}$. It is the right formula to reason with. In code you instead solve $(\mathbf{X}^\top\mathbf{X})\mathbf{w} = \mathbf{X}^\top\mathbf{y}$ or call a least-squares routine. The inverse also appears as the precision matrix of a Gaussian and in whitening, and in each case the code works with a factorisation rather than the explicit inverse.

```check
question: 'Which of these matrices has no inverse?'
choices:
  - '$\begin{bmatrix}1 & 2\\ 3 & 4\end{bmatrix}$'
  - '$\begin{bmatrix}1 & 2\\ 3 & 6\end{bmatrix}$'
  - '$\begin{bmatrix}0 & 1\\ 1 & 0\end{bmatrix}$'
  - '$\begin{bmatrix}2 & 0\\ 0 & 5\end{bmatrix}$'
answer: 1
explanation: 'The determinant of the second matrix is $1 \cdot 6 - 2 \cdot 3 = 0$: row 2 is $3$ times row 1, so the rows are dependent and the matrix collapses the plane onto a line. The others have determinants $-2$, $-1$ and $10$.'
```
