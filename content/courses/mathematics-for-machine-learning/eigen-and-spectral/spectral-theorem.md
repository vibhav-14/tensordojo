---
slug: spectral-theorem
title: "Symmetric matrices and the spectral theorem"
summary: "State the spectral theorem for real symmetric matrices, write A as Q Lambda Q transpose, picture it as rotate, stretch, rotate back, and use the Rayleigh quotient to find a matrix's extreme eigenvalues."
estimated_minutes: 25
prerequisites: [diagonalisation, transpose-and-symmetry, dot-product, orthonormal-bases]
labs: [eigen-direction-finder]
notation: [spectral-decomposition, rayleigh-quotient, eigenvalue-matrix]
---

Diagonalisation can go wrong: eigenvalues may be complex, eigenvectors may be missing, and the eigenvector matrix $\mathbf{S}$ can be nearly singular and hard to invert. Symmetric matrices, the ones with $\mathbf{A}^\top = \mathbf{A}$, avoid all three problems. They are also the matrices that appear most in machine learning: covariance matrices, Gram matrices, Hessians of loss functions and graph Laplacians are all symmetric.

## The theorem

An $n \times n$ matrix $\mathbf{Q}$ is **orthogonal** if its columns are mutually perpendicular unit vectors. Equivalently $\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}$, because the entry in row $i$, column $j$ of $\mathbf{Q}^\top\mathbf{Q}$ is the dot product of columns $i$ and $j$, which is $1$ for $i = j$ and $0$ otherwise. So an orthogonal matrix has the easy inverse $\mathbf{Q}^{-1} = \mathbf{Q}^\top$. Multiplying by $\mathbf{Q}$ preserves lengths and angles: it is a rotation, possibly combined with a reflection.

**Spectral theorem.** If $\mathbf{A}$ is a real symmetric $n \times n$ matrix, then:

1. all of its eigenvalues are real;
2. it has an orthonormal basis of eigenvectors $\mathbf{q}_1, \dots, \mathbf{q}_n$;
3. so $\mathbf{A} = \mathbf{Q}\boldsymbol{\Lambda}\mathbf{Q}^\top$, with $\mathbf{Q}$ orthogonal (columns $\mathbf{q}_i$) and $\boldsymbol{\Lambda} = \operatorname{diag}(\lambda_1, \dots, \lambda_n)$.

This is the diagonalisation $\mathbf{S}\boldsymbol{\Lambda}\mathbf{S}^{-1}$ with the best possible $\mathbf{S}$: orthogonal, so $\mathbf{S}^{-1} = \mathbf{S}^\top$ costs nothing to compute and nothing to get wrong numerically. Every symmetric matrix is diagonalisable, even with repeated eigenvalues.

### Why eigenvectors are perpendicular

Part 2 for distinct eigenvalues takes three lines. Suppose $\mathbf{A}\mathbf{u} = \lambda\mathbf{u}$ and $\mathbf{A}\mathbf{w} = \mu\mathbf{w}$ with $\lambda \neq \mu$. Using $(\mathbf{A}\mathbf{u}) \cdot \mathbf{w} = \mathbf{u} \cdot (\mathbf{A}^\top\mathbf{w})$ and $\mathbf{A}^\top = \mathbf{A}$,

$$\lambda\,(\mathbf{u} \cdot \mathbf{w}) = (\mathbf{A}\mathbf{u}) \cdot \mathbf{w} = \mathbf{u} \cdot (\mathbf{A}\mathbf{w}) = \mu\,(\mathbf{u} \cdot \mathbf{w})$$

So $(\lambda - \mu)(\mathbf{u} \cdot \mathbf{w}) = 0$, and since $\lambda \ne \mu$ the dot product must be $0$. When an eigenvalue repeats, its eigenspace has dimension equal to the multiplicity and you pick an orthonormal basis inside it. The reality of the eigenvalues (part 1) needs a short argument with complex numbers, which we skip.

### Worked example

Let

$$\mathbf{A} = \begin{pmatrix} 5 & 2 \\ 2 & 2 \end{pmatrix}$$

The trace is $7$ and the determinant is $6$, so $p(\lambda) = \lambda^2 - 7\lambda + 6 = (\lambda - 6)(\lambda - 1)$ and $\lambda_1 = 6$, $\lambda_2 = 1$.

- For $\lambda = 6$: $\mathbf{A} - 6\mathbf{I} = \begin{pmatrix} -1 & 2 \\ 2 & -4 \end{pmatrix}$ gives the direction $(2, 1)$.
- For $\lambda = 1$: $\mathbf{A} - \mathbf{I} = \begin{pmatrix} 4 & 2 \\ 2 & 1 \end{pmatrix}$ gives the direction $(1, -2)$.

They are perpendicular: $(2, 1) \cdot (1, -2) = 2 - 2 = 0$. Each has length $\sqrt 5$, so normalise:

$$\mathbf{q}_1 = \tfrac{1}{\sqrt5}(2, 1), \quad \mathbf{q}_2 = \tfrac{1}{\sqrt5}(1, -2), \quad \mathbf{Q} = \frac{1}{\sqrt5}\begin{pmatrix} 2 & 1 \\ 1 & -2 \end{pmatrix}, \quad \boldsymbol{\Lambda} = \begin{pmatrix} 6 & 0 \\ 0 & 1 \end{pmatrix}$$

Check that $\mathbf{Q}$ is orthogonal: the column norms are $\frac{1}{5}(4 + 1) = 1$ and $\frac15(1 + 4) = 1$, and the columns' dot product is $\frac15(2 - 2) = 0$.

```check
question: 'A symmetric $2 \times 2$ matrix has eigenvalues $3$ and $-1$, and $(1, 2)$ is an eigenvector for the eigenvalue $3$. Which of these is an eigenvector for $-1$?'
choices:
  - '$(2, 1)$'
  - '$(2, -1)$'
  - '$(1, 2)$'
  - '$(-1, -2)$'
answer: 1
explanation: 'Eigenvectors of a symmetric matrix for different eigenvalues are orthogonal. Only $(2, -1)$ is perpendicular to $(1, 2)$: $2 - 2 = 0$. The vector $(2, 1)$ has dot product $4$ with $(1, 2)$, and $(1, 2)$ and $(-1, -2)$ lie on the eigenvector line for $3$ itself.'
```

## Rotate, stretch, rotate back

Read $\mathbf{A}\mathbf{x} = \mathbf{Q}\boldsymbol{\Lambda}\mathbf{Q}^\top\mathbf{x}$ from the right:

1. $\mathbf{Q}^\top\mathbf{x}$ gives the coordinates of $\mathbf{x}$ along the eigenvector axes, $c_i = \mathbf{q}_i \cdot \mathbf{x}$. Geometrically it turns (and possibly flips) the plane so that those axes line up with the coordinate axes.
2. $\boldsymbol{\Lambda}$ scales each coordinate by its eigenvalue.
3. $\mathbf{Q}$ turns everything back.

The unit circle therefore becomes an ellipse whose axes point along the eigenvectors, with semi-axis lengths $|\lambda_i|$. For the example the ellipse has half-length $6$ along $(2, 1)$ and $1$ along $(1, -2)$. The lab accepts entries from $-3$ to $3$, so pick **Symmetric**, which is $\begin{pmatrix} 2.5 & 1 \\ 1 & 1 \end{pmatrix}$ with eigenvalues $3$ and $0.5$, and tick **Show the eigen-directions**: the lines along $(2, 1)$ and $(1, -2)$ are the axes of the ellipse. Tick **Keep A symmetric** too and change the entries. The two lines turn, but they always meet at a right angle.

```lab
key: eigen-direction-finder
```

## A sum of rank-one pieces

Multiplying out $\mathbf{Q}\boldsymbol{\Lambda}\mathbf{Q}^\top$ column by column gives

$$\mathbf{A} = \sum_{i=1}^n \lambda_i\,\mathbf{q}_i\mathbf{q}_i^\top$$

Each outer product $\mathbf{q}_i\mathbf{q}_i^\top$ is the matrix that projects a vector onto the line through $\mathbf{q}_i$: it sends $\mathbf{x}$ to $(\mathbf{q}_i \cdot \mathbf{x})\mathbf{q}_i$. So $\mathbf{A}$ projects onto each eigen-direction, scales by $\lambda_i$ and adds up. For the example,

$$\mathbf{A} = 6\cdot\frac15\begin{pmatrix} 4 & 2 \\ 2 & 1 \end{pmatrix} + 1\cdot\frac15\begin{pmatrix} 1 & -2 \\ -2 & 4 \end{pmatrix}$$

and the sum is $\frac15\begin{pmatrix} 25 & 10 \\ 10 & 10 \end{pmatrix} = \begin{pmatrix} 5 & 2 \\ 2 & 2 \end{pmatrix}$. Keeping only the terms with the largest $|\lambda_i|$ gives the best low-rank approximation of a symmetric matrix, an idea the next module extends to every matrix.

## The Rayleigh quotient

For a non-zero vector $\mathbf{x}$, the **Rayleigh quotient** is

$$R(\mathbf{x}) = \frac{\mathbf{x}^\top\mathbf{A}\mathbf{x}}{\mathbf{x}^\top\mathbf{x}}$$

It measures how much $\mathbf{A}$ stretches $\mathbf{x}$ in the direction of $\mathbf{x}$ itself. For an eigenvector it returns the eigenvalue: $\mathbf{q}^\top\mathbf{A}\mathbf{q} = \lambda\,\mathbf{q}^\top\mathbf{q}$.

Write $\mathbf{x}$ in the eigenvector basis with coordinates $c_i = \mathbf{q}_i \cdot \mathbf{x}$. Then $\mathbf{x}^\top\mathbf{x} = \sum c_i^2$ and $\mathbf{x}^\top\mathbf{A}\mathbf{x} = \sum \lambda_i c_i^2$, so

$$R(\mathbf{x}) = \frac{\sum_i \lambda_i c_i^2}{\sum_i c_i^2}$$

This is a weighted average of the eigenvalues, with non-negative weights. Therefore

$$\lambda_{\min} \le R(\mathbf{x}) \le \lambda_{\max}$$

and the extremes are reached exactly at the corresponding eigenvectors. For the example, $R(1, 0) = 5/1 = 5$, and $R(1, 1) = (5 + 2 + 2 + 2)/2 = 5.5$. Both lie between $1$ and $6$, and $R(2, 1) = (20 + 4 + 4 + 2)/5 = 6$ hits the top. This turns "find the largest eigenvalue" into "maximise $R$", the form PCA uses: the first principal direction is the unit vector that maximises the variance, a Rayleigh quotient of the covariance matrix.

```check
question: 'For $\mathbf{A} = \begin{pmatrix} 5 & 2 \\ 2 & 2 \end{pmatrix}$, what is the Rayleigh quotient $R(\mathbf{x})$ at $\mathbf{x} = (1, 0)$?'
answer: "5"
accept: ["5.0"]
explanation: 'Here $\mathbf{x}^\top\mathbf{A}\mathbf{x} = 5$, the top-left entry, and $\mathbf{x}^\top\mathbf{x} = 1$, so $R = 5$. As it must, this lies between the smallest eigenvalue $1$ and the largest $6$.'
```

```check
question: 'Which of these matrices is guaranteed by the spectral theorem to have an orthonormal basis of eigenvectors?'
choices:
  - '$\begin{pmatrix} 1 & 1 \\ 0 & 1 \end{pmatrix}$'
  - '$\begin{pmatrix} 2 & 5 \\ 5 & -1 \end{pmatrix}$'
  - '$\begin{pmatrix} 0 & -1 \\ 1 & 0 \end{pmatrix}$'
  - '$\begin{pmatrix} 2 & 1 \\ 0 & 3 \end{pmatrix}$'
answer: 1
explanation: 'Only the second is symmetric. The first is defective, with a single eigenvector line. The third is a rotation with no real eigenvectors. The fourth has eigenvectors $(1, 0)$ and $(1, 1)$, which are not perpendicular.'
```

## Where this shows up in ML

- **PCA.** The covariance matrix is symmetric, so its eigenvectors are orthogonal directions of variance and its eigenvalues are the variances. Projecting onto the leading eigenvectors reduces dimension.
- **Curvature.** A loss function's matrix of second derivatives is symmetric, so the directions of steepest and gentlest curvature are perpendicular.
- **Graphs.** The Laplacian of an undirected graph is symmetric, and its eigenvectors underpin spectral clustering.
- **Stable computation.** Because $\mathbf{Q}^{-1} = \mathbf{Q}^\top$, symmetric eigensolvers are fast and reliable compared with the general case.

## Summary

- A real symmetric matrix has real eigenvalues and an orthonormal eigenbasis: $\mathbf{A} = \mathbf{Q}\boldsymbol{\Lambda}\mathbf{Q}^\top$ with $\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}$.
- Eigenvectors for different eigenvalues are orthogonal because $\lambda(\mathbf{u}\cdot\mathbf{w}) = \mu(\mathbf{u}\cdot\mathbf{w})$.
- Geometrically: rotate to the eigen-axes, stretch by the eigenvalues, rotate back. Equivalently $\mathbf{A} = \sum\lambda_i\mathbf{q}_i\mathbf{q}_i^\top$.
- The Rayleigh quotient $R(\mathbf{x}) = \mathbf{x}^\top\mathbf{A}\mathbf{x}/\mathbf{x}^\top\mathbf{x}$ lies between $\lambda_{\min}$ and $\lambda_{\max}$ and reaches them at eigenvectors.
