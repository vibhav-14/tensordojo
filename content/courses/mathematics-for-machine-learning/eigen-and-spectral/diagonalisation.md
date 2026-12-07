---
slug: diagonalisation
title: "Diagonalisation and matrix powers"
summary: "Factor a matrix with a full set of eigenvectors as S Lambda S inverse, use it to compute powers and inverses cheaply, and recognise matrices that cannot be diagonalised."
estimated_minutes: 20
prerequisites: [characteristic-polynomial, change-of-basis]
notation: [diagonalisation, eigenvalue-matrix, diagonalised-power]
---

Suppose a matrix has enough eigenvectors to form a basis of the whole space. Then, in that basis, the matrix is diagonal: it only scales each coordinate. This is the payoff of the last two lessons, and it turns hard questions about a matrix (what is its hundredth power?) into easy questions about numbers.

## The factorisation

Let $\mathbf{A}$ be $n \times n$ with $n$ linearly independent eigenvectors $\mathbf{s}_1, \dots, \mathbf{s}_n$ and eigenvalues $\lambda_1, \dots, \lambda_n$. Put the eigenvectors as the columns of a matrix $\mathbf{S}$ and the eigenvalues on the diagonal of $\boldsymbol{\Lambda}$ (capital lambda):

$$\mathbf{S} = \begin{pmatrix} \mathbf{s}_1 & \cdots & \mathbf{s}_n \end{pmatrix}, \qquad \boldsymbol{\Lambda} = \operatorname{diag}(\lambda_1, \dots, \lambda_n)$$

Multiplying $\mathbf{A}$ by $\mathbf{S}$ acts on each column separately, and $\mathbf{A}\mathbf{s}_j = \lambda_j\mathbf{s}_j$, so

$$\mathbf{A}\mathbf{S} = \mathbf{S}\boldsymbol{\Lambda}$$

(Multiplying $\mathbf{S}$ on the right by $\boldsymbol{\Lambda}$ scales column $j$ by $\lambda_j$.) The columns are independent, so $\mathbf{S}$ is invertible, and

$$\mathbf{A} = \mathbf{S}\boldsymbol{\Lambda}\mathbf{S}^{-1}$$

This is the change-of-basis formula from the vector-spaces module with the eigenvectors as the new basis: $\mathbf{S}^{-1}\mathbf{A}\mathbf{S} = \boldsymbol{\Lambda}$. Many books call the eigenvector matrix $\mathbf{P}$ or $\mathbf{V}$. Here it is $\mathbf{S}$ to match the change-of-basis lesson and to keep $\mathbf{P}$ for permutation matrices.

Read $\mathbf{A} = \mathbf{S}\boldsymbol{\Lambda}\mathbf{S}^{-1}$ from the right: convert the input into eigenvector coordinates ($\mathbf{S}^{-1}$), scale each coordinate by its eigenvalue ($\boldsymbol{\Lambda}$), convert back ($\mathbf{S}$).

### Worked example

Take $\mathbf{A} = \begin{pmatrix} 2 & 1 \\ 2 & 3 \end{pmatrix}$ from the first lesson, with eigenpairs $(4, (1, 2))$ and $(1, (1, -1))$. Then

$$\mathbf{S} = \begin{pmatrix} 1 & 1 \\ 2 & -1 \end{pmatrix}, \quad \boldsymbol{\Lambda} = \begin{pmatrix} 4 & 0 \\ 0 & 1 \end{pmatrix}, \quad \mathbf{S}^{-1} = \frac{1}{3}\begin{pmatrix} 1 & 1 \\ 2 & -1 \end{pmatrix}$$

The determinant of $\mathbf{S}$ is $-1 - 2 = -3$, which gives the inverse. Check the factorisation:

$$\mathbf{S}\boldsymbol{\Lambda} = \begin{pmatrix} 4 & 1 \\ 8 & -1 \end{pmatrix}, \qquad \mathbf{S}\boldsymbol{\Lambda}\mathbf{S}^{-1} = \frac13\begin{pmatrix} 4 + 2 & 4 - 1 \\ 8 - 2 & 8 + 1 \end{pmatrix} = \begin{pmatrix} 2 & 1 \\ 2 & 3 \end{pmatrix}$$

## Powers

Multiply the factorisation by itself and the inner $\mathbf{S}^{-1}\mathbf{S}$ pairs cancel:

$$\mathbf{A}^2 = \mathbf{S}\boldsymbol{\Lambda}\mathbf{S}^{-1}\mathbf{S}\boldsymbol{\Lambda}\mathbf{S}^{-1} = \mathbf{S}\boldsymbol{\Lambda}^2\mathbf{S}^{-1}, \qquad \mathbf{A}^k = \mathbf{S}\boldsymbol{\Lambda}^k\mathbf{S}^{-1}$$

The power of a diagonal matrix is the diagonal of powers, $\boldsymbol{\Lambda}^k = \operatorname{diag}(\lambda_1^k, \dots, \lambda_n^k)$, so a $k$-fold matrix product collapses to $n$ scalar powers. For the example,

$$\mathbf{A}^k = \frac{4^k}{3}\begin{pmatrix} 1 & 1 \\ 2 & 2 \end{pmatrix} + \frac{1}{3}\begin{pmatrix} 2 & -1 \\ -2 & 1 \end{pmatrix}$$

(The two matrices are the columns of $\mathbf{S}$ times the rows of $\mathbf{S}^{-1}$.) Test $k = 2$: $\frac13\begin{pmatrix} 16 + 2 & 16 - 1 \\ 32 - 2 & 32 + 1\end{pmatrix} = \begin{pmatrix} 6 & 5 \\ 10 & 11 \end{pmatrix}$. Multiplying $\mathbf{A}$ by itself directly gives the same: the top-left entry is $2\cdot 2 + 1\cdot 2 = 6$. For $k = 3$ the formula gives $\begin{pmatrix} 22 & 21 \\ 42 & 43 \end{pmatrix}$.

The formula also shows the long-run behaviour: as $k$ grows, $4^k$ swamps the constant $1^k = 1$, so $\mathbf{A}^k$ is eventually close to a multiple of the first matrix, the one that sends everything onto the direction $(1, 2)$. The eigenvalue of largest size takes over.

```check
question: 'A matrix has eigenvalues $5$ and $2$. What are the eigenvalues of $\mathbf{A}^3$?'
choices:
  - '$15$ and $6$'
  - '$125$ and $8$'
  - '$8$ and $5$'
  - '$5$ and $2$, unchanged'
answer: 1
explanation: 'Since $\mathbf{A}^3 = \mathbf{S}\boldsymbol{\Lambda}^3\mathbf{S}^{-1}$, the eigenvalues are $5^3 = 125$ and $2^3 = 8$, with the same eigenvectors. The other options multiply by $3$, mix up the exponents, or ignore the power.'
```

## Functions of a matrix

The same trick works for any polynomial: $f(\mathbf{A}) = \mathbf{S}f(\boldsymbol{\Lambda})\mathbf{S}^{-1}$, applying $f$ to each eigenvalue. It extends to inverses when no eigenvalue is $0$:

$$\mathbf{A}^{-1} = \mathbf{S}\boldsymbol{\Lambda}^{-1}\mathbf{S}^{-1}$$

So the inverse has the same eigenvectors and reciprocal eigenvalues. For the example, $\boldsymbol{\Lambda}^{-1} = \operatorname{diag}(\tfrac14, 1)$, and the product works out to $\mathbf{A}^{-1} = \frac{1}{4}\begin{pmatrix} 3 & -1 \\ -2 & 2 \end{pmatrix}$. You can confirm it by multiplying with $\mathbf{A}$: the first row of $\mathbf{A}^{-1}$ times the two columns of $\mathbf{A}$ gives $\frac{1}{4}(6 - 2,\ 3 - 3) = (1, 0)$, the first row of the identity.

Square roots, exponentials and other functions follow the same pattern, which is how $e^{\mathbf{A}t}$ is defined and computed in the dynamics lesson. A diagonalisable matrix with non-negative eigenvalues has a square root $\mathbf{S}\boldsymbol{\Lambda}^{1/2}\mathbf{S}^{-1}$.

```check
question: 'A diagonalisable matrix has eigenvalues $5$ and $2$ with eigenvectors $\mathbf{s}_1$ and $\mathbf{s}_2$. What are the eigenpairs of its inverse?'
choices:
  - '$(\tfrac15, \mathbf{s}_1)$ and $(\tfrac12, \mathbf{s}_2)$'
  - '$(5, \mathbf{s}_2)$ and $(2, \mathbf{s}_1)$'
  - '$(-5, \mathbf{s}_1)$ and $(-2, \mathbf{s}_2)$'
  - '$(\tfrac15, \mathbf{s}_2)$ and $(\tfrac12, \mathbf{s}_1)$'
answer: 0
explanation: 'From $\mathbf{A}\mathbf{s} = \lambda\mathbf{s}$, multiply by $\mathbf{A}^{-1}$ to get $\mathbf{s} = \lambda\mathbf{A}^{-1}\mathbf{s}$, so $\mathbf{A}^{-1}\mathbf{s} = \lambda^{-1}\mathbf{s}$. The eigenvectors stay, and each eigenvalue is inverted.'
```

## When does it work?

The factorisation needs $n$ independent eigenvectors. Two facts decide this:

- Eigenvectors belonging to **different** eigenvalues are automatically independent. So an $n \times n$ matrix with $n$ distinct eigenvalues is diagonalisable.
- With repeated eigenvalues you must count: the matrix is diagonalisable exactly when, for every eigenvalue, the geometric multiplicity equals the algebraic one.

A repeated eigenvalue does not by itself cause trouble. The identity matrix has eigenvalue $1$ twice and is already diagonal. The trouble case is the **defective** matrix, which has fewer than $n$ independent eigenvectors. The shear $\begin{pmatrix} 2 & 1 \\ 0 & 2 \end{pmatrix}$ from the previous lesson has eigenvalue $2$ twice but only the line spanned by $(1, 0)$ as eigenvectors, so no basis of eigenvectors exists and no $\mathbf{S}$ can be built. The best that can be done is a "Jordan form", with a few extra ones next to the diagonal, which this course does not need.

Two remarks. First, a real matrix like a rotation may have no real eigenvectors yet still be diagonalisable if complex numbers are allowed, with complex eigenvalues and eigenvectors. Second, defective matrices are fragile: an arbitrarily small change to the entries of the shear splits the repeated eigenvalue in two, making it diagonalisable, though with nearly parallel eigenvectors that make $\mathbf{S}$ badly conditioned.

```check
question: 'Which of these $2 \times 2$ matrices is NOT diagonalisable over the real numbers?'
choices:
  - '$\begin{pmatrix} 3 & 1 \\ 0 & 3 \end{pmatrix}$'
  - '$\begin{pmatrix} 3 & 1 \\ 0 & 2 \end{pmatrix}$'
  - '$\begin{pmatrix} 3 & 0 \\ 0 & 3 \end{pmatrix}$'
  - '$\begin{pmatrix} 3 & 1 \\ 1 & 3 \end{pmatrix}$'
answer: 0
explanation: 'The first has eigenvalue $3$ twice, and $\mathbf{A} - 3\mathbf{I}$ has rank $1$, so only one eigenvector line exists: it is defective. The second has distinct eigenvalues $3$ and $2$. The third is already diagonal. The fourth has eigenvalues $4$ and $2$, again distinct.'
```

## Where this shows up in ML

- **Repeated application.** Anything defined by applying the same matrix many times (a linear recurrence, a random walk on a graph, a diffusion step) is understood through $\boldsymbol{\Lambda}^k$. The dynamics and Markov-chain lessons use exactly this.
- **Closed-form updates.** Gradient descent on a quadratic loss is a repeated linear update, and its behaviour along each eigenvector can be written down, as the quadratic-forms lesson shows.
- **Principal components.** Rewriting data in the eigenvector basis of its covariance matrix is a diagonalisation, as the next two lessons make precise.
- **Matrix functions.** Graph methods that diffuse signals use functions like $e^{-t\mathbf{L}}$ of a graph matrix $\mathbf{L}$, which are defined through its eigendecomposition.

## Summary

- If $\mathbf{A}$ has $n$ independent eigenvectors, $\mathbf{A} = \mathbf{S}\boldsymbol{\Lambda}\mathbf{S}^{-1}$ with eigenvectors as the columns of $\mathbf{S}$ and eigenvalues on the diagonal of $\boldsymbol{\Lambda}$.
- Then $\mathbf{A}^k = \mathbf{S}\boldsymbol{\Lambda}^k\mathbf{S}^{-1}$, $\mathbf{A}^{-1} = \mathbf{S}\boldsymbol{\Lambda}^{-1}\mathbf{S}^{-1}$ and $f(\mathbf{A}) = \mathbf{S}f(\boldsymbol{\Lambda})\mathbf{S}^{-1}$: same eigenvectors, transformed eigenvalues.
- Distinct eigenvalues guarantee diagonalisability. A defective matrix, with geometric below algebraic multiplicity somewhere, cannot be diagonalised.
- In the long run the eigenvalue of largest size dominates the powers.
