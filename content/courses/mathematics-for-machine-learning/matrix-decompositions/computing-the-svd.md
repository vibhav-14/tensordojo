---
slug: computing-the-svd
title: "Computing and reading the SVD"
summary: "Find the SVD from the eigendecompositions of A transpose A and A A transpose, tell the full, thin and compact forms apart, and read the rank and the four fundamental subspaces off the singular vectors."
estimated_minutes: 25
prerequisites: [svd-geometry, column-and-null-space, dimension-and-rank, transpose-and-symmetry, orthogonal-complements]
labs: [svd-stretch]
notation: [svd, singular-value, svd-outer-product-sum, rank, column-space, null-space]
---

The previous lesson described what the SVD is. Now we find it. The trick is to turn the rectangular matrix $\mathbf{A}$ into a symmetric one, $\mathbf{A}^\top\mathbf{A}$, whose eigenvectors we can find, and then read the SVD off from them. Along the way we get the rank and bases for the four subspaces attached to $\mathbf{A}$.

## Where the singular vectors come from

An **eigenvector** of a square matrix $\mathbf{M}$ is a non-zero vector $\mathbf{v}$ with $\mathbf{M}\mathbf{v} = \lambda\mathbf{v}$ for some number $\lambda$, the **eigenvalue**: $\mathbf{M}$ only stretches it. We need one fact about symmetric matrices, proved in the theory of eigenvalues: a symmetric matrix has a full set of orthonormal eigenvectors, so $\mathbf{M} = \mathbf{V}\boldsymbol{\Lambda}\mathbf{V}^\top$ with $\mathbf{V}$ orthogonal and $\boldsymbol{\Lambda}$ diagonal.

Suppose $\mathbf{A} = \mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top$. Then

$$\mathbf{A}^\top\mathbf{A} = \mathbf{V}\boldsymbol{\Sigma}^\top\mathbf{U}^\top\mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top = \mathbf{V}\,(\boldsymbol{\Sigma}^\top\boldsymbol{\Sigma})\,\mathbf{V}^\top$$

because $\mathbf{U}^\top\mathbf{U} = \mathbf{I}$. The middle factor $\boldsymbol{\Sigma}^\top\boldsymbol{\Sigma}$ is diagonal with entries $\sigma_i^2$. So this is an eigendecomposition: **the right singular vectors $\mathbf{v}_i$ are eigenvectors of $\mathbf{A}^\top\mathbf{A}$, with eigenvalues $\sigma_i^2$.** The same computation gives $\mathbf{A}\mathbf{A}^\top = \mathbf{U}(\boldsymbol{\Sigma}\boldsymbol{\Sigma}^\top)\mathbf{U}^\top$, so the left singular vectors $\mathbf{u}_i$ are eigenvectors of $\mathbf{A}\mathbf{A}^\top$ with the same non-zero eigenvalues $\sigma_i^2$.

The eigenvalues are never negative, as they must be if they are squares: for any $\mathbf{x}$, $\mathbf{x}^\top\mathbf{A}^\top\mathbf{A}\mathbf{x} = \|\mathbf{A}\mathbf{x}\|^2 \ge 0$.

## A recipe

1. Form $\mathbf{A}^\top\mathbf{A}$ ($n \times n$) and find its eigenvalues $\lambda_1 \ge \lambda_2 \ge \dots \ge 0$ and orthonormal eigenvectors $\mathbf{v}_i$.
2. Set $\sigma_i = \sqrt{\lambda_i}$.
3. For each $\sigma_i > 0$ set $\mathbf{u}_i = \mathbf{A}\mathbf{v}_i/\sigma_i$.
4. If $\mathbf{U}$ must be square, complete $\mathbf{u}_1, \dots, \mathbf{u}_r$ with extra orthonormal vectors.

Step 3 produces orthonormal vectors automatically. For $i \ne j$,

$$\mathbf{u}_i^\top\mathbf{u}_j = \frac{\mathbf{v}_i^\top\mathbf{A}^\top\mathbf{A}\mathbf{v}_j}{\sigma_i\sigma_j} = \frac{\sigma_j^2\,\mathbf{v}_i^\top\mathbf{v}_j}{\sigma_i\sigma_j} = 0$$

and $\|\mathbf{u}_i\|^2 = \sigma_i^2/\sigma_i^2 = 1$. Since the four steps can always be carried out (using the symmetric eigen-fact above), they construct an SVD of any matrix, which is why every matrix has one. This also shows why we never need to compute $\mathbf{A}\mathbf{A}^\top$ separately: choosing $\mathbf{u}_i$ this way keeps each pair $(\mathbf{u}_i, \mathbf{v}_i)$ consistent, whereas eigenvectors found independently from both sides could disagree in sign.

### Worked example

Let

$$\mathbf{A} = \begin{bmatrix} 1 & 1 \\ 0 & 1 \\ 1 & 0 \end{bmatrix}$$

**Step 1.** $\mathbf{A}^\top\mathbf{A} = \begin{bmatrix} 2 & 1 \\ 1 & 2 \end{bmatrix}$. Its characteristic equation is $(2 - \lambda)^2 - 1 = 0$, that is $\lambda^2 - 4\lambda + 3 = 0$, so $\lambda_1 = 3$ and $\lambda_2 = 1$. For $\lambda = 3$ the equation $(\mathbf{A}^\top\mathbf{A} - 3\mathbf{I})\mathbf{v} = \mathbf{0}$ reads $-v_1 + v_2 = 0$, giving $\mathbf{v}_1 = (1, 1)/\sqrt{2}$. For $\lambda = 1$ it reads $v_1 + v_2 = 0$, giving $\mathbf{v}_2 = (1, -1)/\sqrt{2}$.

**Step 2.** $\sigma_1 = \sqrt{3}$ and $\sigma_2 = 1$.

**Step 3.**

$$\mathbf{u}_1 = \frac{\mathbf{A}\mathbf{v}_1}{\sqrt{3}} = \frac{(2, 1, 1)}{\sqrt{2}\sqrt{3}} = \frac{(2, 1, 1)}{\sqrt{6}}, \qquad \mathbf{u}_2 = \frac{\mathbf{A}\mathbf{v}_2}{1} = \frac{(0, -1, 1)}{\sqrt{2}}$$

**Step 4.** A third unit vector perpendicular to both is $\mathbf{u}_3 = (1, -1, -1)/\sqrt{3}$: its dot product with $(2, 1, 1)$ is $2 - 1 - 1 = 0$ and with $(0, -1, 1)$ is $0 + 1 - 1 = 0$.

So $\mathbf{A} = \mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top$ with $\boldsymbol{\Sigma} = \begin{bmatrix} \sqrt{3} & 0 \\ 0 & 1 \\ 0 & 0 \end{bmatrix}$. To check it, rebuild $\mathbf{A}$ one rank-one piece at a time:

$$\sigma_1\mathbf{u}_1\mathbf{v}_1^\top = \tfrac{1}{2}\begin{bmatrix} 2 \\ 1 \\ 1 \end{bmatrix}\begin{bmatrix} 1 & 1 \end{bmatrix} = \begin{bmatrix} 1 & 1 \\ \tfrac12 & \tfrac12 \\ \tfrac12 & \tfrac12 \end{bmatrix}, \qquad \sigma_2\mathbf{u}_2\mathbf{v}_2^\top = \tfrac{1}{2}\begin{bmatrix} 0 \\ -1 \\ 1 \end{bmatrix}\begin{bmatrix} 1 & -1 \end{bmatrix} = \begin{bmatrix} 0 & 0 \\ -\tfrac12 & \tfrac12 \\ \tfrac12 & -\tfrac12 \end{bmatrix}$$

Their sum is $\begin{bmatrix} 1 & 1 \\ 0 & 1 \\ 1 & 0 \end{bmatrix} = \mathbf{A}$. The vector $\mathbf{u}_3$ was never used: it multiplies the row of zeros in $\boldsymbol{\Sigma}$.

```check
question: 'The matrix $\mathbf{A}^\top\mathbf{A}$ of some matrix $\mathbf{A}$ has eigenvalues $16$ and $9$. What are the singular values of $\mathbf{A}$?'
choices:
  - '$4$ and $3$'
  - '$16$ and $9$'
  - '$256$ and $81$'
  - '$8$ and $4.5$'
answer: 0
explanation: 'The eigenvalues of $\mathbf{A}^\top\mathbf{A}$ are the squares $\sigma_i^2$, so the singular values are their square roots, $\sqrt{16} = 4$ and $\sqrt{9} = 3$. Using the eigenvalues themselves would confuse $\sigma_i$ with $\sigma_i^2$.'
```

Try the recipe on the shear $\begin{bmatrix} 1 & 1 \\ 0 & 1 \end{bmatrix}$. Here $\mathbf{A}^\top\mathbf{A} = \begin{bmatrix} 1 & 1 \\ 1 & 2 \end{bmatrix}$ has eigenvalues $(3 \pm \sqrt{5})/2$, about $2.618$ and $0.382$. Then pick **Shear** in the lab, which prints the three factors, and compare: the singular values are the square roots $1.62$ and $0.62$, and the first row of $\mathbf{V}^\top$ is $\mathbf{v}_1 \approx (0.53, 0.85)$. Your signs may differ, as long as each $\mathbf{u}_i$ and $\mathbf{v}_i$ flip together.

```lab
key: svd-stretch
```

## Full, thin and compact

The $\mathbf{U}$ and $\boldsymbol{\Sigma}$ above carry a lot of padding. Let $p = \min(m, n)$ and let $r$ be the rank, the number of positive singular values. Three versions are in use:

| Version | $\mathbf{U}$ | $\boldsymbol{\Sigma}$ | $\mathbf{V}$ | Keeps |
|---|---|---|---|---|
| Full | $m \times m$ | $m \times n$ | $n \times n$ | everything, including padding |
| Thin (economy) | $m \times p$ | $p \times p$ | $n \times p$ | the first $p$ singular vectors |
| Compact | $m \times r$ | $r \times r$ | $n \times r$ | only the positive $\sigma_i$ |

All three multiply out to the same $\mathbf{A}$. The extra columns of the full $\mathbf{U}$ and $\mathbf{V}$ only ever meet zeros. For a data matrix of $10{,}000$ rows and $50$ columns, a full $\mathbf{U}$ has $10^8$ entries, about $800$ MB in 64-bit floats, while the thin $\mathbf{U}$ has $500{,}000$ entries. NumPy returns the full SVD by default; pass `full_matrices=False` to get the thin one, which is what you almost always want. Note that NumPy returns the singular values as a vector `s` and returns $\mathbf{V}^\top$, not $\mathbf{V}$.

```check
question: 'A matrix $\mathbf{A}$ has $100$ rows, $5$ columns and rank $5$. What is the shape of $\mathbf{U}$ in its thin SVD?'
choices:
  - '$100 \times 100$'
  - '$100 \times 5$'
  - '$5 \times 5$'
  - '$5 \times 100$'
answer: 1
explanation: 'The thin SVD keeps $p = \min(100, 5) = 5$ left singular vectors, each with $100$ entries, so $\mathbf{U}$ is $100 \times 5$. The size $100 \times 100$ belongs to the full SVD, and $5 \times 5$ is the shape of $\boldsymbol{\Sigma}$ and of $\mathbf{V}$.'
```

## Reading the rank and the four subspaces

Write $\mathbf{A}\mathbf{x}$ using the outer-product form of the SVD, where $r$ is the number of positive singular values:

$$\mathbf{A} = \sum_{i=1}^{r}\sigma_i\mathbf{u}_i\mathbf{v}_i^\top, \qquad \mathbf{A}\mathbf{x} = \sum_{i=1}^{r}\sigma_i\,(\mathbf{v}_i^\top\mathbf{x})\,\mathbf{u}_i$$

The output is always a combination of $\mathbf{u}_1, \dots, \mathbf{u}_r$, and it reaches all of them (take $\mathbf{x} = \mathbf{v}_i$). So the **rank is the number of non-zero singular values**, and the four subspaces have these orthonormal bases:

| Subspace | Lives in | Basis |
|---|---|---|
| Column space $\operatorname{col}(\mathbf{A})$ | $\mathbb{R}^m$ | $\mathbf{u}_1, \dots, \mathbf{u}_r$ |
| Left null space $\operatorname{null}(\mathbf{A}^\top)$ | $\mathbb{R}^m$ | $\mathbf{u}_{r+1}, \dots, \mathbf{u}_m$ |
| Row space $\operatorname{col}(\mathbf{A}^\top)$ | $\mathbb{R}^n$ | $\mathbf{v}_1, \dots, \mathbf{v}_r$ |
| Null space $\operatorname{null}(\mathbf{A})$ | $\mathbb{R}^n$ | $\mathbf{v}_{r+1}, \dots, \mathbf{v}_n$ |

The null space entry holds because an input perpendicular to $\mathbf{v}_1, \dots, \mathbf{v}_r$ makes every term of the sum vanish. The two spaces in $\mathbb{R}^m$ are perpendicular, since they are built from different columns of one orthogonal matrix, and so are the two in $\mathbb{R}^n$.

### A rank-one example

Take $\mathbf{B} = \begin{bmatrix} 1 & 2 \\ 2 & 4 \\ 3 & 6 \end{bmatrix} = \begin{bmatrix} 1 \\ 2 \\ 3 \end{bmatrix}\begin{bmatrix} 1 & 2 \end{bmatrix}$. Then $\mathbf{B}^\top\mathbf{B} = \begin{bmatrix} 14 & 28 \\ 28 & 56 \end{bmatrix}$, with eigenvalues $70$ and $0$, so $\sigma_1 = \sqrt{70} \approx 8.37$ and $\sigma_2 = 0$. One positive singular value means rank $1$. The eigenvector for $70$ is $\mathbf{v}_1 = (1, 2)/\sqrt{5}$, which spans the row space, and $\mathbf{u}_1 = (1, 2, 3)/\sqrt{14}$ spans the column space. The null space is spanned by $\mathbf{v}_2 = (2, -1)/\sqrt{5}$, and indeed $\mathbf{B}(2, -1)^\top = (0, 0, 0)^\top$. The left null space is the plane $x + 2y + 3z = 0$, two-dimensional, as the table predicts ($m - r = 2$).

```check
question: 'A $6 \times 4$ matrix has rank $3$. How many columns of the full $\mathbf{U}$ form a basis of the left null space $\operatorname{null}(\mathbf{A}^\top)$?'
choices:
  - '$1$'
  - '$3$'
  - '$4$'
  - '$6$'
answer: 1
explanation: 'The left null space uses $\mathbf{u}_{r+1}, \dots, \mathbf{u}_m$, which is $m - r = 6 - 3 = 3$ vectors. The number $1$ is $n - r$, the dimension of the null space $\operatorname{null}(\mathbf{A})$, which uses columns of $\mathbf{V}$ instead.'
```

```check
question: 'The singular values of a $4 \times 3$ matrix are $5$, $2$ and $0$. What is its rank?'
answer: "2"
accept: ["two"]
explanation: 'The rank is the number of non-zero singular values, here $5$ and $2$, so $2$. The zero singular value corresponds to a direction of the input that is sent to $\mathbf{0}$, so the null space has dimension $3 - 2 = 1$.'
```

## In practice

```python
import numpy as np

A = np.array([[1.0, 1.0], [0.0, 1.0], [1.0, 0.0]])
U, s, Vt = np.linalg.svd(A, full_matrices=False)
print(s)                         # [1.732 1.   ]  -> sqrt(3) and 1
print(np.allclose(U @ np.diag(s) @ Vt, A))   # True
```

Libraries do not form $\mathbf{A}^\top\mathbf{A}$. Squaring the matrix squares the ratio between its largest and smallest singular values, which can wipe out the small ones in floating point, so they use methods that work on $\mathbf{A}$ directly. The recipe above is for understanding and for small hand examples.

In floating point, rounding makes a "zero" singular value come out as something like $10^{-17}$. So `np.linalg.matrix_rank` counts the singular values above a tolerance, by default the largest singular value times $\max(m, n)$ times machine epsilon. This **numerical rank** is the rank that matters in practice.

## Summary

- The right singular vectors are eigenvectors of $\mathbf{A}^\top\mathbf{A}$ with eigenvalues $\sigma_i^2$; the left ones are eigenvectors of $\mathbf{A}\mathbf{A}^\top$; and $\mathbf{u}_i = \mathbf{A}\mathbf{v}_i/\sigma_i$ pairs them.
- Full, thin and compact SVDs differ only in how much zero padding they keep. Use the thin form for tall or wide data.
- The rank is the number of positive singular values. The columns of $\mathbf{U}$ and $\mathbf{V}$ give orthonormal bases of the four fundamental subspaces.
- $\mathbf{A} = \sum_{i=1}^{r}\sigma_i\mathbf{u}_i\mathbf{v}_i^\top$ writes the matrix as a sum of rank-one pieces, ordered by importance.
