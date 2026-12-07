---
slug: quadratic-forms
title: "Quadratic forms, definiteness and covariance"
summary: "Classify a symmetric matrix as positive definite, semidefinite or indefinite from its eigenvalues, picture its quadratic form as a bowl, valley or saddle, and show that covariance and Gram matrices are positive semidefinite."
estimated_minutes: 25
prerequisites: [spectral-theorem]
labs: [gradient-descent-path]
notation: [quadratic-form, positive-definite, positive-semidefinite]
---

A matrix can be used as a machine for turning a vector into a single number. Feed it $\mathbf{x}$, get $\mathbf{x}^\top\mathbf{A}\mathbf{x}$. The shape of that number as $\mathbf{x}$ varies, a bowl or a saddle or a valley, is the most important piece of geometry in optimisation, and the sign of its eigenvalues tells you which shape you have.

## Quadratic forms

For a square matrix $\mathbf{A}$, the **quadratic form** is the function $f(\mathbf{x}) = \mathbf{x}^\top\mathbf{A}\mathbf{x}$. For a symmetric $2 \times 2$ matrix with entries $a, b, b, c$ it expands to

$$f(x, y) = a x^2 + 2b\,xy + c y^2$$

Every term has degree two, hence "quadratic". Only the symmetric part of $\mathbf{A}$ matters, because $\mathbf{x}^\top\mathbf{A}\mathbf{x} = \mathbf{x}^\top\tfrac{\mathbf{A} + \mathbf{A}^\top}{2}\mathbf{x}$, so from now on $\mathbf{A}$ is symmetric and the spectral theorem applies.

Write $\mathbf{x} = \sum c_i\mathbf{q}_i$ in the orthonormal eigenvector basis. Then

$$\mathbf{x}^\top\mathbf{A}\mathbf{x} = \sum_i \lambda_i c_i^2$$

In the eigenvector coordinates there are no cross terms, and the shape is determined entirely by the eigenvalues.

## Definiteness

A symmetric matrix $\mathbf{A}$ is

- **positive definite**, written $\mathbf{A} \succ 0$, if $\mathbf{x}^\top\mathbf{A}\mathbf{x} > 0$ for every $\mathbf{x} \neq \mathbf{0}$;
- **positive semidefinite**, $\mathbf{A} \succeq 0$, if $\mathbf{x}^\top\mathbf{A}\mathbf{x} \ge 0$ for every $\mathbf{x}$;
- **negative definite** or **negative semidefinite** with the inequalities reversed;
- **indefinite** if the form takes both positive and negative values.

The formula $\sum\lambda_i c_i^2$ gives the eigenvalue test immediately: $\mathbf{A} \succ 0$ if and only if all eigenvalues are positive, and $\mathbf{A} \succeq 0$ if and only if all are non-negative. (If some $\lambda_i \le 0$, take $\mathbf{x} = \mathbf{q}_i$ to get a non-positive value.) Indefinite means there are eigenvalues of both signs.

For $2 \times 2$ matrices the trace and determinant are enough, since they are the sum and product of the eigenvalues: $\mathbf{A} \succ 0$ exactly when $\operatorname{tr}\mathbf{A} > 0$ and $\det\mathbf{A} > 0$ (a positive product means equal signs, a positive sum then means both positive).

### Three shapes

**Bowl.** $\mathbf{A} = \begin{pmatrix} 5 & 2 \\ 2 & 2 \end{pmatrix}$ has eigenvalues $6$ and $1$, both positive. Its form is $5x^2 + 4xy + 2y^2$, which is $0$ at the origin and positive everywhere else: a bowl with a single lowest point.

**Saddle.** $\mathbf{B} = \begin{pmatrix} 1 & 3 \\ 3 & 1 \end{pmatrix}$ has trace $2$ and determinant $1 - 9 = -8$, so $\lambda^2 - 2\lambda - 8 = (\lambda - 4)(\lambda + 2)$ and the eigenvalues are $4$ and $-2$. The form is $x^2 + 6xy + y^2$. At $(1, 1)$ it equals $8$, at $(1, -1)$ it equals $-4$. Up in one direction, down in another: a saddle, so $\mathbf{B}$ is indefinite.

**Valley.** $\mathbf{C} = \begin{pmatrix} 2 & -2 \\ -2 & 2 \end{pmatrix}$ has eigenvalues $4$ and $0$, and its form is $2x^2 - 4xy + 2y^2 = 2(x - y)^2$. It never goes negative but vanishes on the whole line $x = y$: a flat-bottomed valley, positive semidefinite but not definite.

A matrix such as $\begin{pmatrix} 2 & 3 \\ 3 & 5 \end{pmatrix}$ shows that big off-diagonal entries do not decide the question: its trace is $7$ and determinant $10 - 9 = 1$, both positive, so it is positive definite (its eigenvalues are about $0.15$ and $6.85$).

```check
question: 'Classify $\begin{pmatrix} 1 & 3 \\ 3 & 1 \end{pmatrix}$. Its eigenvalues are $4$ and $-2$.'
choices:
  - 'Positive definite'
  - 'Positive semidefinite but not definite'
  - 'Indefinite'
  - 'Negative definite'
answer: 2
explanation: 'The eigenvalues have opposite signs, so the form takes both signs: along the eigenvector for $4$ it is positive, along the one for $-2$ it is negative. All entries being positive does not make the matrix positive definite.'
```

```check
question: 'Classify $\begin{pmatrix} 2 & -2 \\ -2 & 2 \end{pmatrix}$.'
choices:
  - 'Positive definite'
  - 'Positive semidefinite but not definite'
  - 'Indefinite'
  - 'Negative semidefinite'
answer: 1
explanation: 'The trace is $4$ and the determinant is $0$, so the eigenvalues are $4$ and $0$. None is negative, so the matrix is positive semidefinite, but one is zero, so it is not definite: the form $2(x - y)^2$ vanishes at $(1, 1)$.'
```

## Level sets

The set of points where $f(\mathbf{x}) = 1$ is a **level set**. In the eigenvector coordinates it reads $\sum\lambda_i c_i^2 = 1$.

- Positive definite: an **ellipse** (an ellipsoid in higher dimension), with semi-axis $1/\sqrt{\lambda_i}$ along $\mathbf{q}_i$. A large eigenvalue gives a short axis: the form rises quickly in that direction. For $\mathbf{A}$ above the axes are $1/\sqrt6 \approx 0.41$ along $(2, 1)$ and $1$ along $(1, -2)$.
- Indefinite: a **hyperbola**, because the signs differ.
- Semidefinite with a zero eigenvalue: **parallel lines**, since the form does not change along the flat direction.

## Curvature and optimisation

The quadratic objective $L(\mathbf{x}) = \tfrac12\mathbf{x}^\top\mathbf{A}\mathbf{x} - \mathbf{b}^\top\mathbf{x}$ has gradient $\mathbf{A}\mathbf{x} - \mathbf{b}$ and second-derivative matrix (the Hessian) $\mathbf{A}$. If $\mathbf{A} \succ 0$ it is a bowl with a unique minimum at $\mathbf{x}^* = \mathbf{A}^{-1}\mathbf{b}$. The eigenvalue $\lambda_i$ is the curvature of the bowl along $\mathbf{q}_i$.

Gradient descent with step size $\eta$ shrinks the error along $\mathbf{q}_i$ by the factor $1 - \eta\lambda_i$ at each step. It converges if every factor lies strictly between $-1$ and $1$, which requires $\eta < 2/\lambda_{\max}$. For small steps the flat direction (smallest eigenvalue) is slowest. As $\eta$ nears $2/\lambda_{\max}$ the steep direction oscillates and shrinks slowly too. The best fixed step, $\eta = 2/(\lambda_{\max} + \lambda_{\min})$, shrinks the error by $(\kappa - 1)/(\kappa + 1)$ per step, where $\kappa = \lambda_{\max}/\lambda_{\min}$. With eigenvalues $6$ and $1$, a step $\eta = 0.3$ gives factors $-0.8$ and $0.7$: converge. With $\eta = 0.4$ the factor on the steep direction is $1 - 2.4 = -1.4$: the iterates grow and diverge. The ratio $\kappa = \lambda_{\max}/\lambda_{\min}$, the condition number, measures how stretched the bowl is, and a large $\kappa$ means slow progress. The lab shows a bowl four times steeper in one direction: raise the learning rate and watch the zig-zag turn into divergence.

```lab
key: gradient-descent-path
```

```check
question: 'Gradient descent with step size $0.4$ minimises $\tfrac12\mathbf{x}^\top\mathbf{A}\mathbf{x}$, where $\mathbf{A}$ has eigenvalues $6$ and $1$. What happens?'
choices:
  - 'It converges quickly, since $0.4$ is smaller than $1$'
  - 'It diverges: along the eigenvector for $6$ the error is multiplied by $1 - 0.4 \cdot 6 = -1.4$ each step'
  - 'It converges, but oscillates'
  - 'It stops at once, since the gradient is $\mathbf{0}$'
answer: 1
explanation: 'The error along each eigenvector is multiplied by $1 - \eta\lambda$. For $\lambda = 6$ that is $-1.4$, whose size exceeds $1$, so the error grows. Stability needs $\eta < 2/\lambda_{\max} = 1/3$.'
```

## Covariance and Gram matrices are positive semidefinite

For any real matrix $\mathbf{M}$, the matrix $\mathbf{G} = \mathbf{M}^\top\mathbf{M}$ is symmetric, and

$$\mathbf{x}^\top\mathbf{G}\mathbf{x} = (\mathbf{M}\mathbf{x})^\top(\mathbf{M}\mathbf{x}) = \|\mathbf{M}\mathbf{x}\|^2 \ge 0$$

So $\mathbf{G} \succeq 0$, and it is positive definite exactly when $\mathbf{M}\mathbf{x} = \mathbf{0}$ only for $\mathbf{x} = \mathbf{0}$, that is, when the columns of $\mathbf{M}$ are independent. For example, with $\mathbf{M}$ having columns $(1, 0, 1)$ and $(2, 1, 0)$,

$$\mathbf{M}^\top\mathbf{M} = \begin{pmatrix} 2 & 2 \\ 2 & 5 \end{pmatrix}$$

(the dot products of the columns). Its trace is $7$ and determinant $6$, so it is positive definite, as expected from independent columns.

Two important cases:

- **Covariance matrices.** If the rows of $\mathbf{X}$ are centred data points, the covariance matrix is $\mathbf{C} = \frac1n\mathbf{X}^\top\mathbf{X}$. For a unit direction $\mathbf{u}$, $\mathbf{u}^\top\mathbf{C}\mathbf{u} = \frac1n\|\mathbf{X}\mathbf{u}\|^2$ is the variance of the data projected on $\mathbf{u}$, which cannot be negative. A zero eigenvalue means the data has no spread along some direction, and then $\mathbf{C}$ is singular.
- **Gram and kernel matrices.** The matrix of all dot products between data points is $\mathbf{X}\mathbf{X}^\top$, positive semidefinite by the same argument. A kernel function $k(\mathbf{x}, \mathbf{y})$ is a valid similarity for kernel methods when every matrix of its values $k(\mathbf{x}_i, \mathbf{x}_j)$ is positive semidefinite.

Adding $\mu\mathbf{I}$ with $\mu > 0$ to a positive semidefinite matrix shifts every eigenvalue up by $\mu$, making it positive definite and invertible. This is why ridge regularisation keeps a least-squares problem solvable even when some features are redundant.

```check
question: 'Why is $\mathbf{M}^\top\mathbf{M}$ positive semidefinite for every real matrix $\mathbf{M}$?'
choices:
  - 'Because its entries are all non-negative'
  - 'Because $\mathbf{x}^\top\mathbf{M}^\top\mathbf{M}\mathbf{x} = \|\mathbf{M}\mathbf{x}\|^2$, which is never negative'
  - 'Because it is always invertible'
  - 'Because it is always diagonal'
answer: 1
explanation: 'The form equals a squared length. The entries need not be non-negative (a Gram matrix of vectors at obtuse angles has negative entries), it is not always invertible (columns of $\mathbf{M}$ may be dependent) and it is generally not diagonal.'
```

## Summary

- A quadratic form is $\mathbf{x}^\top\mathbf{A}\mathbf{x} = \sum\lambda_i c_i^2$ in eigenvector coordinates.
- $\mathbf{A} \succ 0$ means all eigenvalues positive (bowl); $\mathbf{A} \succeq 0$ means all non-negative (bowl or valley); mixed signs mean indefinite (saddle).
- For $2 \times 2$: positive definite iff trace and determinant are both positive.
- Level sets of a positive definite form are ellipses with semi-axes $1/\sqrt{\lambda_i}$. Curvature along $\mathbf{q}_i$ is $\lambda_i$, and gradient descent needs $\eta < 2/\lambda_{\max}$.
- $\mathbf{M}^\top\mathbf{M}$, covariance matrices and Gram matrices are positive semidefinite because the form is a squared length.
