---
slug: cholesky-and-choosing-factorisations
title: "Cholesky and choosing a factorisation"
summary: "Factor a symmetric positive definite matrix as L times L transpose, use it to solve systems, sample correlated Gaussians and compute log-determinants, and choose between LU, QR, Cholesky, eigendecomposition and the SVD."
estimated_minutes: 20
prerequisites: [lu-factorisation, transpose-and-symmetry, quadratic-forms]
notation: [cholesky-factorisation, lu-factorisation, log-determinant, svd]
---

LU works for any invertible matrix. Many matrices in machine learning have more structure than that: covariance matrices, kernel matrices and the matrix $\mathbf{X}^\top\mathbf{X}$ of a regression are all symmetric and, in a sense we make precise below, positive. For these the **Cholesky factorisation** does the job of LU in half the work and with better numerical behaviour. This lesson also ends the module's tour of factorisations with a guide to choosing one.

## Positive definite matrices

A symmetric matrix $\mathbf{A}$ is **positive definite** if $\mathbf{x}^\top\mathbf{A}\mathbf{x} > 0$ for every non-zero $\mathbf{x}$. (If only $\ge 0$ is required, it is *positive semi-definite*.) Examples:

- $\mathbf{A} = \mathbf{B}^\top\mathbf{B}$ where $\mathbf{B}$ has independent columns, since $\mathbf{x}^\top\mathbf{B}^\top\mathbf{B}\mathbf{x} = \|\mathbf{B}\mathbf{x}\|^2 > 0$ unless $\mathbf{B}\mathbf{x} = \mathbf{0}$. This covers the regression matrix $\mathbf{X}^\top\mathbf{X}$ and the covariance matrix of data with no redundant feature.
- Kernel (similarity) matrices built from a valid kernel on distinct points are always positive semi-definite, and positive definite once a small multiple of $\mathbf{I}$ is added.
- $\begin{bmatrix} 4 & 2 \\ 2 & 5 \end{bmatrix}$, since $\mathbf{x}^\top\mathbf{A}\mathbf{x} = 4x_1^2 + 4x_1x_2 + 5x_2^2 = (2x_1 + x_2)^2 + 4x_2^2$, which vanishes only at $\mathbf{x} = \mathbf{0}$.

## The factorisation

A positive definite $\mathbf{A}$ can be written

$$\mathbf{A} = \mathbf{L}\mathbf{L}^\top$$

with $\mathbf{L}$ lower triangular and positive entries on its diagonal. It exists exactly for positive definite matrices, and then it is unique. Compare $\mathbf{A} = \mathbf{L}\mathbf{U}$: symmetry lets $\mathbf{U}$ be the transpose of $\mathbf{L}$, so only one triangle is stored and computed.

Equating entries of $\mathbf{A} = \mathbf{L}\mathbf{L}^\top$ column by column gives the algorithm. For $j = 1, \dots, n$,

$$\ell_{jj} = \sqrt{a_{jj} - \sum_{k<j}\ell_{jk}^2}, \qquad \ell_{ij} = \frac{a_{ij} - \sum_{k<j}\ell_{ik}\ell_{jk}}{\ell_{jj}} \quad (i > j)$$

If the number under the square root is ever zero or negative, the matrix is not positive definite. That makes an attempted Cholesky the standard test for positive definiteness.

### Worked example

$$\mathbf{A} = \begin{bmatrix} 9 & 3 & 6 \\ 3 & 5 & 0 \\ 6 & 0 & 6 \end{bmatrix}$$

- Column 1: $\ell_{11} = \sqrt{9} = 3$, $\ell_{21} = 3/3 = 1$, $\ell_{31} = 6/3 = 2$.
- Column 2: $\ell_{22} = \sqrt{5 - 1^2} = 2$, and $\ell_{32} = (0 - 2 \cdot 1)/2 = -1$.
- Column 3: $\ell_{33} = \sqrt{6 - 2^2 - (-1)^2} = \sqrt{1} = 1$.

$$\mathbf{L} = \begin{bmatrix} 3 & 0 & 0 \\ 1 & 2 & 0 \\ 2 & -1 & 1 \end{bmatrix}$$

Check the corner entry: $\ell_{31}^2 + \ell_{32}^2 + \ell_{33}^2 = 4 + 1 + 1 = 6 = a_{33}$.

**Solving.** To solve $\mathbf{A}\mathbf{x} = \mathbf{b}$ with $\mathbf{b} = (18, 8, 12)$, solve $\mathbf{L}\mathbf{y} = \mathbf{b}$ forward, then $\mathbf{L}^\top\mathbf{x} = \mathbf{y}$ backward. Forward: $y_1 = 18/3 = 6$; $y_2 = (8 - 1 \cdot 6)/2 = 1$; $y_3 = 12 - 2 \cdot 6 - (-1)(1) = 1$. Backward, with $\mathbf{L}^\top = \begin{bmatrix} 3 & 1 & 2 \\ 0 & 2 & -1 \\ 0 & 0 & 1 \end{bmatrix}$: $x_3 = 1$; $x_2 = (1 + 1)/2 = 1$; $x_1 = (6 - 1 - 2)/3 = 1$. So $\mathbf{x} = (1, 1, 1)$, and indeed the rows of $\mathbf{A}$ sum to $18$, $8$ and $12$.

**A failure.** For $\begin{bmatrix} 1 & 2 \\ 2 & 1 \end{bmatrix}$: $\ell_{11} = 1$, $\ell_{21} = 2$, and then $\ell_{22}^2 = 1 - 4 = -3 < 0$. It is not positive definite, and $\mathbf{x} = (1, -1)$ shows it: $\mathbf{x}^\top\mathbf{A}\mathbf{x} = -2$. In NumPy, `np.linalg.cholesky` raises `LinAlgError` here.

```check
question: 'What is the entry $\ell_{22}$ of the Cholesky factor of $\begin{bmatrix} 16 & 4 \\ 4 & 10 \end{bmatrix}$?'
answer: "3"
accept: ["3.0"]
explanation: 'First $\ell_{11} = \sqrt{16} = 4$ and $\ell_{21} = 4/4 = 1$. Then $\ell_{22} = \sqrt{10 - \ell_{21}^2} = \sqrt{10 - 1} = 3$.'
```

```check
question: 'Which of these symmetric matrices has no Cholesky factorisation?'
choices:
  - '$\begin{bmatrix} 2 & 1 \\ 1 & 2 \end{bmatrix}$'
  - '$\begin{bmatrix} 1 & 3 \\ 3 & 1 \end{bmatrix}$'
  - '$\begin{bmatrix} 5 & 0 \\ 0 & 1 \end{bmatrix}$'
  - '$\begin{bmatrix} 3 & 1 \\ 1 & 1 \end{bmatrix}$'
answer: 1
explanation: 'For the second matrix $\ell_{11} = 1$, $\ell_{21} = 3$, and $\ell_{22}^2 = 1 - 9 = -8 < 0$, so it is not positive definite. In each of the others the quantity under the square root stays positive: $2 - \tfrac12 \cdot 1 > 0$ for the first, $1$ for the third and $1 - \tfrac13 > 0$ for the fourth.'
```

## Why Cholesky is worth using

- **Half the work.** About $\tfrac13 n^3$ operations, against $\tfrac23 n^3$ for LU.
- **No pivoting.** For a positive definite matrix every entry of $\mathbf{L}$ satisfies $|\ell_{jk}| \le \sqrt{a_{jj}}$ (since $\sum_k \ell_{jk}^2 = a_{jj}$), so the algorithm needs no row swaps and is numerically well behaved.
- **Two triangular solves**, as for LU, so one factorisation serves many right-hand sides.

### Sampling correlated Gaussians

To draw $\mathbf{x} \sim \mathcal{N}(\boldsymbol{\mu}, \boldsymbol{\Sigma})$ for a covariance matrix $\boldsymbol{\Sigma} = \mathbf{L}\mathbf{L}^\top$: draw $\mathbf{z}$ with independent standard normal entries and set $\mathbf{x} = \boldsymbol{\mu} + \mathbf{L}\mathbf{z}$. (Here $\boldsymbol{\Sigma}$ is a covariance matrix, unrelated to the matrix $\boldsymbol{\Sigma}$ of singular values in the SVD.) The covariance of $\mathbf{L}\mathbf{z}$ is $\mathbf{L}\mathbf{I}\mathbf{L}^\top = \boldsymbol{\Sigma}$. For $\boldsymbol{\Sigma} = \begin{bmatrix} 4 & 2 \\ 2 & 5 \end{bmatrix}$ the factor is $\mathbf{L} = \begin{bmatrix} 2 & 0 \\ 1 & 2 \end{bmatrix}$, so $x_1 - \mu_1 = 2z_1$ and $x_2 - \mu_2 = z_1 + 2z_2$. Then $\operatorname{Var}(x_1) = 4$, $\operatorname{Var}(x_2) = 1 + 4 = 5$ and $\operatorname{Cov}(x_1, x_2) = 2 \cdot 1 = 2$, which reproduces $\boldsymbol{\Sigma}$.

### Log-determinant

Since $\det\mathbf{A} = \det(\mathbf{L})^2 = \big(\prod_i\ell_{ii}\big)^2$,

$$\log\det\mathbf{A} = 2\sum_{i=1}^{n}\log\ell_{ii}$$

For the $3 \times 3$ example this is $2\ln(3 \cdot 2 \cdot 1) = \ln 36 \approx 3.58$, and the determinant is $36$. Summing logarithms avoids the overflow or underflow that multiplying a thousand numbers would cause, which matters for Gaussian log-likelihoods. When a kernel matrix is positive definite only on paper and rounding makes Cholesky fail, practitioners often add a small "jitter" $\epsilon\mathbf{I}$ to the diagonal and try again.

```check
question: 'The Cholesky factor $\mathbf{L}$ of a $3 \times 3$ matrix $\mathbf{A}$ has diagonal entries $2$, $3$ and $\tfrac12$. What is $\det\mathbf{A}$?'
answer: "9"
accept: ["9.0"]
explanation: 'The determinant of the triangular $\mathbf{L}$ is the product of its diagonal, $2 \cdot 3 \cdot \tfrac12 = 3$, and $\det\mathbf{A} = \det(\mathbf{L})\det(\mathbf{L}^\top) = 3^2 = 9$.'
```

## Choosing a factorisation

| Task | Reach for | Why |
|---|---|---|
| Solve $\mathbf{A}\mathbf{x} = \mathbf{b}$, $\mathbf{A}$ square | LU with pivoting | about $\tfrac23 n^3$; works for any invertible matrix |
| Same, $\mathbf{A}$ symmetric positive definite | Cholesky | about $\tfrac13 n^3$; no pivoting; also gives log-det and sampling |
| Least squares, tall full-rank $\mathbf{A}$ | QR: $\mathbf{A} = \mathbf{Q}\mathbf{R}$ with orthonormal $\mathbf{Q}$, upper triangular $\mathbf{R}$ | solve $\mathbf{R}\mathbf{x} = \mathbf{Q}^\top\mathbf{b}$; avoids squaring the conditioning, as forming $\mathbf{A}^\top\mathbf{A}$ does |
| Eigenvalues or eigenvectors of a symmetric matrix | Symmetric eigendecomposition | orthonormal eigenvectors and real eigenvalues |
| Rank, low-rank approximation, pseudoinverse, conditioning, PCA, rank-deficient least squares | SVD | works for every matrix and exposes the singular values; the most expensive, by a factor of several |

A rule of thumb: use the cheapest factorisation whose assumptions your matrix meets, and fall back on the SVD when you need robustness or information about rank. These factorisations also tend to be the right tool even when a formula is written with $\mathbf{A}^{-1}$: forming an explicit inverse is rarely needed, and a solve with a factorisation is both faster and more accurate.

```check
question: 'You must solve $\mathbf{A}\mathbf{x} = \mathbf{b}_k$ for many right-hand sides, where $\mathbf{A}$ is the covariance matrix of $50$ non-redundant features. Which approach fits best?'
choices:
  - 'Compute $\mathbf{A}^{-1}$ explicitly and multiply for each $\mathbf{b}_k$'
  - 'Compute the Cholesky factor once and do two triangular solves per $\mathbf{b}_k$'
  - 'Compute the full SVD for every $\mathbf{b}_k$'
  - 'Run Gaussian elimination from scratch for every $\mathbf{b}_k$'
answer: 1
explanation: 'A covariance matrix of non-redundant features is symmetric positive definite, so Cholesky applies. It is the cheapest factorisation, and each right-hand side then costs only two triangular solves. The other choices either do more work per right-hand side or waste the shared structure.'
```

## Summary

- A symmetric $\mathbf{A}$ is positive definite if $\mathbf{x}^\top\mathbf{A}\mathbf{x} > 0$ for all $\mathbf{x} \ne \mathbf{0}$. Then $\mathbf{A} = \mathbf{L}\mathbf{L}^\top$ with $\mathbf{L}$ lower triangular and a positive diagonal.
- Cholesky costs about half of LU, needs no pivoting, and fails (a non-positive square root) exactly when the matrix is not positive definite.
- It solves systems with two triangular solves, samples $\mathcal{N}(\boldsymbol{\mu}, \boldsymbol{\Sigma})$ as $\boldsymbol{\mu} + \mathbf{L}\mathbf{z}$ and gives $\log\det\mathbf{A} = 2\sum_i\log\ell_{ii}$.
- Choose LU for general square systems, Cholesky for positive definite ones, QR for tall least squares, eigendecomposition for symmetric spectra, and the SVD for rank, approximation and robustness.
