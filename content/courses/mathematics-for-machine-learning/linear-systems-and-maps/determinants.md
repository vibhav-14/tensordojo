---
slug: determinants
title: "Determinants as signed volume"
summary: "Read the determinant as the factor by which a matrix scales area or volume, compute it for small matrices and through elimination, and know why a zero determinant means the matrix collapses space."
estimated_minutes: 20
prerequisites: [linear-transformations, gaussian-elimination]
labs: [matrix-transform-2d]
notation: [determinant, log-determinant]
---

A matrix stretches, rotates and folds space. The **determinant** is a single number that tells you how much it changes size, and whether it flips the picture over. It decides whether a system has a unique solution, it appears in the formula for the Gaussian distribution, and it is the factor (in absolute value, for the Jacobian) that a change of variables in an integral multiplies by.

## Area scaling

Look at what a $2 \times 2$ matrix $\mathbf{A}$ does to the unit square, the square with corners $(0, 0)$, $(1, 0)$, $(0, 1)$ and $(1, 1)$. The sides along the axes are $\mathbf{e}_1$ and $\mathbf{e}_2$, which land on the two columns of $\mathbf{A}$. So the square becomes the parallelogram spanned by the columns. Because the map is linear, every region is scaled by the same factor as this square, and that factor is the area of the parallelogram. With a sign attached, it is the **determinant**, written $\det(\mathbf{A})$ or $|\mathbf{A}|$. The bars here are not an absolute value: a determinant can be negative.

For $\mathbf{A} = \begin{bmatrix}a & b\\ c & d\end{bmatrix}$ the formula is

$$\det(\mathbf{A}) = ad - bc$$

Try it in the lab: set the matrix and read the area of the image of the unit square next to the determinant.

```lab
key: matrix-transform-2d
```

Examples:

- $\begin{bmatrix}3 & 1\\ 0 & 2\end{bmatrix}$: $3 \cdot 2 - 1 \cdot 0 = 6$. The map multiplies every area by $6$.
- The shear $\begin{bmatrix}1 & 1\\ 0 & 1\end{bmatrix}$: determinant $1$. A parallelogram with the same base and height as the square has the same area, so shears preserve area.
- A rotation: $\cos^2\theta + \sin^2\theta = 1$, so rotations preserve area.
- The reflection $\begin{bmatrix}1 & 0\\ 0 & -1\end{bmatrix}$: determinant $-1$.

## The sign is orientation

A negative determinant means the map **flips orientation**. The reflection above turns a counter-clockwise walk around the square into a clockwise one. The size of the factor is still $|\det(\mathbf{A})|$; the sign records whether the picture was mirrored. In three dimensions the same holds with volume: $|\det(\mathbf{A})|$ is the volume of the box that the unit cube becomes.

## Zero means collapse

Consider $\begin{bmatrix}1 & 2\\ 2 & 4\end{bmatrix}$. Its determinant is $1 \cdot 4 - 2 \cdot 2 = 0$. The columns $(1, 2)$ and $(2, 4)$ point in the same direction, so the "parallelogram" is just a line segment with zero area: the whole plane is squashed onto a line. Information has been lost, since many different inputs land on the same output, and it cannot be recovered. A matrix with determinant $0$ is called **singular**. The lesson on inverses returns to this: a singular matrix has no inverse, and a system whose matrix is singular never has a unique solution.

```check
question: 'What is $\det\begin{bmatrix}2 & 5\\ 1 & 3\end{bmatrix}$?'
answer: "1"
accept: ["1.0"]
explanation: 'Use $ad - bc = 2 \cdot 3 - 5 \cdot 1 = 6 - 5 = 1$. The map preserves area and orientation, even though it is not a rotation.'
```

## Larger matrices

For a $3 \times 3$ matrix, expand along the first row, multiplying each entry by the determinant of the $2 \times 2$ matrix left when its row and column are removed, with signs alternating $+, -, +$. This is **cofactor expansion**. For

$$\mathbf{A} = \begin{bmatrix}2 & 0 & 1\\ 1 & 3 & 2\\ 0 & 1 & 4\end{bmatrix}$$

we get

$$\det(\mathbf{A}) = 2\begin{vmatrix}3 & 2\\ 1 & 4\end{vmatrix} - 0\begin{vmatrix}1 & 2\\ 0 & 4\end{vmatrix} + 1\begin{vmatrix}1 & 3\\ 0 & 1\end{vmatrix} = 2(12 - 2) - 0 + 1(1 - 0) = 21$$

Cofactor expansion needs a number of terms that grows like $n!$ (factorial), which is hopeless for large $n$. Elimination does it in about $n^3$ operations.

### Determinant by elimination

Two facts make elimination work. The determinant of a **triangular** matrix (zeros below or above the diagonal) is the product of its diagonal entries. And the row operations change the determinant in a known way:

- Replacement, $R_i \leftarrow R_i - cR_j$: **no change**.
- Swapping two rows: the sign **flips**.
- Scaling a row by $c$: the determinant is multiplied by $c$.

Reduce to triangular form using only replacements and swaps, count the swaps $s$, and then $\det(\mathbf{A}) = (-1)^s \times$ (product of the pivots). The matrix from the elimination lesson reduced with no swaps to a triangle with diagonal $2, 1, -7$:

$$\begin{bmatrix}2 & 1 & -1\\ 4 & 3 & 1\\ -2 & 2 & 3\end{bmatrix} \longrightarrow \begin{bmatrix}2 & 1 & -1\\ 0 & 1 & 3\\ 0 & 0 & -7\end{bmatrix}$$

so its determinant is $2 \cdot 1 \cdot (-7) = -14$. The non-zero determinant tells you immediately that the system $\mathbf{A}\mathbf{x} = \mathbf{b}$ had a single solution, which is what we found.

```check
question: 'Elimination on a $3 \times 3$ matrix uses one row swap and then only replacements, reaching a triangle with diagonal entries $1$, $2$ and $5$. What is the determinant?'
choices:
  - '$10$'
  - '$-10$'
  - '$8$'
  - '$0$'
answer: 1
explanation: 'The product of the diagonal is $1 \cdot 2 \cdot 5 = 10$. One swap flips the sign, so $\det = -10$.'
```

## Rules worth knowing

- **Multiplicativity**: $\det(\mathbf{A}\mathbf{B}) = \det(\mathbf{A})\det(\mathbf{B})$. Doing a map that scales area by $2$ and then one that scales it by $3$ scales it by $6$.
- **Transpose**: $\det(\mathbf{A}^\top) = \det(\mathbf{A})$.
- **Scalar multiples**: for an $n \times n$ matrix, $\det(c\mathbf{A}) = c^n\det(\mathbf{A})$, because every one of the $n$ dimensions is scaled by $c$.
- **Singular**: $\det(\mathbf{A}) = 0$ exactly when some column is a combination of the others, so the columns add no new direction.

```check
question: 'A $3 \times 3$ matrix $\mathbf{A}$ has $\det(\mathbf{A}) = 3$. What is $\det(2\mathbf{A})$?'
choices:
  - '$6$'
  - '$12$'
  - '$24$'
  - '$48$'
answer: 2
explanation: 'Scaling every entry by $2$ scales each of the three dimensions of the box by $2$, so volume is multiplied by $2^3 = 8$. Then $8 \cdot 3 = 24$.'
```

## Where this shows up in ML

The Gaussian density with covariance $\mathbf{\Sigma}$ contains $\det(\mathbf{\Sigma})$, because it measures the volume the distribution spreads over. Raw determinants of big matrices overflow or underflow, so practitioners use the **log-determinant** $\log\det(\mathbf{A})$ when $\det(\mathbf{A}) > 0$: the determinant is the product of the pivots (up to sign), so $\log|\det(\mathbf{A})|$ is the sum of $\log|p_i|$ over the pivots $p_i$, which is safe, and the sign is tracked separately from the count of swaps and negative pivots. For a covariance matrix every pivot is positive, so no sign is needed. Normalising flows build generative models from invertible maps and need the log-determinant of each one to track how density changes. A determinant of exactly zero means a weight matrix or feature set has collapsed. How close a matrix is to collapse cannot be judged from the size of the determinant alone; the condition number, in a later module, measures that.
