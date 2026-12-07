---
slug: pseudoinverse
title: "The pseudoinverse"
summary: "Define the Moore-Penrose pseudoinverse through the SVD, use it to get least-squares and minimum-norm solutions, and see how tiny singular values make it unstable and how truncation or ridge regularisation tames that."
estimated_minutes: 20
prerequisites: [low-rank-approximation, matrix-inverse, least-squares]
notation: [moore-penrose-pseudoinverse, svd, singular-value]
---

A square matrix with full rank has an inverse, and $\mathbf{x} = \mathbf{A}^{-1}\mathbf{b}$ solves $\mathbf{A}\mathbf{x} = \mathbf{b}$. Machine learning rarely hands you such a matrix. A design matrix has many more rows than columns, so there is usually no exact solution. A matrix with more features than samples has infinitely many. Collinear features make it rank deficient. The **pseudoinverse** $\mathbf{A}^+$ gives every matrix a sensible stand-in for an inverse, and the SVD makes it easy to build.

## What a sensible answer means

Two ideas decide which $\mathbf{x}$ we want.

**Least squares.** When $\mathbf{b}$ is not in the column space of $\mathbf{A}$, no $\mathbf{x}$ makes $\mathbf{A}\mathbf{x} = \mathbf{b}$. Settle for the $\mathbf{x}$ that makes the **residual** $\mathbf{r} = \mathbf{b} - \mathbf{A}\mathbf{x}$ as short as possible. The vectors $\mathbf{A}\mathbf{x}$ fill the column space, so the closest one is the foot of the perpendicular from $\mathbf{b}$: the best residual is perpendicular to every column of $\mathbf{A}$.

**Minimum norm.** If several $\mathbf{x}$ give the same best fit, as happens when $\mathbf{A}$ has a non-trivial null space, pick the one with the smallest length $\|\mathbf{x}\|$.

## Definition

Recall that $\mathbf{A}$ sends the input direction $\mathbf{v}_i$ to $\sigma_i\mathbf{u}_i$. To undo that, send $\mathbf{u}_i$ back to $\mathbf{v}_i/\sigma_i$. Directions with $\sigma_i = 0$ cannot be undone, so send them to $\mathbf{0}$. In matrix form,

$$\mathbf{A}^+ = \mathbf{V}\boldsymbol{\Sigma}^+\mathbf{U}^\top$$

where $\boldsymbol{\Sigma}^+$ is the $n \times m$ matrix that has $1/\sigma_i$ on its diagonal wherever $\sigma_i > 0$ and zeros everywhere else. For example, $\operatorname{diag}(4, 0, 2)^+ = \operatorname{diag}(\tfrac14, 0, \tfrac12)$. Note that the shape flips: if $\mathbf{A}$ is $m \times n$, then $\mathbf{A}^+$ is $n \times m$.

Three consequences:

- If $\mathbf{A}$ is invertible, every $\sigma_i > 0$ and $\mathbf{A}^+ = \mathbf{A}^{-1}$.
- If $\mathbf{A}$ has full column rank (tall, independent columns), $\mathbf{A}^+ = (\mathbf{A}^\top\mathbf{A})^{-1}\mathbf{A}^\top$. If it has full row rank (wide, independent rows), $\mathbf{A}^+ = \mathbf{A}^\top(\mathbf{A}\mathbf{A}^\top)^{-1}$.
- The vector $\mathbf{x}^+ = \mathbf{A}^+\mathbf{b}$ is the least-squares solution of smallest norm.

Why the first formula holds: with full column rank, $r = n$ and the thin SVD gives $\mathbf{A}^\top\mathbf{A} = \mathbf{V}\boldsymbol{\Sigma}^2\mathbf{V}^\top$, so $(\mathbf{A}^\top\mathbf{A})^{-1}\mathbf{A}^\top = \mathbf{V}\boldsymbol{\Sigma}^{-2}\mathbf{V}^\top\mathbf{V}\boldsymbol{\Sigma}\mathbf{U}^\top = \mathbf{V}\boldsymbol{\Sigma}^{-1}\mathbf{U}^\top = \mathbf{A}^+$. The wide case is the same computation with $\mathbf{A}\mathbf{A}^\top = \mathbf{U}\boldsymbol{\Sigma}^2\mathbf{U}^\top$.

Why the last bullet holds. Write $\beta_i = \mathbf{u}_i^\top\mathbf{b}$, so $\mathbf{b} = \sum_{i=1}^{m}\beta_i\mathbf{u}_i$. Then $\mathbf{A}\mathbf{x}^+ = \sum_{i \le r}\beta_i\mathbf{u}_i$ and the residual is

$$\mathbf{b} - \mathbf{A}\mathbf{x}^+ = \sum_{i > r}\beta_i\mathbf{u}_i$$

which is perpendicular to the column space $\operatorname{span}\{\mathbf{u}_1, \dots, \mathbf{u}_r\}$. Every $\mathbf{A}\mathbf{x}$ lies in that column space, so by Pythagoras $\|\mathbf{b} - \mathbf{A}\mathbf{x}\|^2 = \|\mathbf{b} - \mathbf{A}\mathbf{x}^+\|^2 + \|\mathbf{A}\mathbf{x}^+ - \mathbf{A}\mathbf{x}\|^2$, which is smallest at $\mathbf{x}^+$, so $\mathbf{x}^+$ is a least-squares solution. As for its size, $\mathbf{x}^+$ is a combination of $\mathbf{v}_1, \dots, \mathbf{v}_r$, so it lies in the row space and is perpendicular to the null space. Every other least-squares solution has the form $\mathbf{x}^+ + \mathbf{z}$ with $\mathbf{z}$ in the null space, and because $\mathbf{x}^+ \perp \mathbf{z}$, $\|\mathbf{x}^+ + \mathbf{z}\|^2 = \|\mathbf{x}^+\|^2 + \|\mathbf{z}\|^2 \ge \|\mathbf{x}^+\|^2$.

```check
question: 'What is $\operatorname{diag}(4, 0, 2)^+$?'
choices:
  - '$\operatorname{diag}(\tfrac14, 0, \tfrac12)$'
  - '$\operatorname{diag}(\tfrac14, 1, \tfrac12)$'
  - '$\operatorname{diag}(4, 0, 2)$'
  - 'It does not exist, because the matrix is not invertible'
answer: 0
explanation: 'Invert each non-zero entry and leave the zero as zero. Putting $1$ or $\infty$ in place of the zero would amplify a direction that the matrix destroys. The pseudoinverse exists for every matrix, which is the point of it.'
```

## Worked example: a tall system

Take the matrix from the SVD lesson and a right-hand side:

$$\mathbf{A} = \begin{bmatrix} 1 & 1 \\ 0 & 1 \\ 1 & 0 \end{bmatrix}, \qquad \mathbf{b} = \begin{bmatrix} 1 \\ 2 \\ 3 \end{bmatrix}$$

The columns are independent, so $\mathbf{A}^+ = (\mathbf{A}^\top\mathbf{A})^{-1}\mathbf{A}^\top$. With $\mathbf{A}^\top\mathbf{A} = \begin{bmatrix} 2 & 1 \\ 1 & 2 \end{bmatrix}$, its inverse is $\tfrac13\begin{bmatrix} 2 & -1 \\ -1 & 2 \end{bmatrix}$, and

$$\mathbf{A}^+ = \frac{1}{3}\begin{bmatrix} 2 & -1 \\ -1 & 2 \end{bmatrix}\begin{bmatrix} 1 & 0 & 1 \\ 1 & 1 & 0 \end{bmatrix} = \frac{1}{3}\begin{bmatrix} 1 & -1 & 2 \\ 1 & 2 & -1 \end{bmatrix}$$

(This equals $\mathbf{V}\boldsymbol{\Sigma}^+\mathbf{U}^\top$ with $\boldsymbol{\Sigma}^+ = \begin{bmatrix} 1/\sqrt{3} & 0 & 0 \\ 0 & 1 & 0 \end{bmatrix}$ and the factors found earlier.) Then

$$\mathbf{x}^+ = \mathbf{A}^+\mathbf{b} = \frac{1}{3}\begin{bmatrix} 1 - 2 + 6 \\ 1 + 4 - 3 \end{bmatrix} = \begin{bmatrix} 5/3 \\ 2/3 \end{bmatrix}$$

The fit is $\mathbf{A}\mathbf{x}^+ = (7/3, 2/3, 5/3)$ and the residual is $\mathbf{b} - \mathbf{A}\mathbf{x}^+ = (-4/3, 4/3, 4/3)$. Check the perpendicularity: against the first column $(1, 0, 1)$ the dot product is $-4/3 + 4/3 = 0$, and against the second column $(1, 1, 0)$ it is $-4/3 + 4/3 = 0$. No other $\mathbf{x}$ leaves a shorter residual.

## Worked example: a wide system

For $\mathbf{C} = \begin{bmatrix} 1 & 2 \end{bmatrix}$ and $\mathbf{b} = (10)$, the equation $x_1 + 2x_2 = 10$ has a whole line of solutions. The matrix has full row rank, so $\mathbf{C}^+ = \mathbf{C}^\top(\mathbf{C}\mathbf{C}^\top)^{-1} = \frac{1}{5}\begin{bmatrix} 1 \\ 2 \end{bmatrix}$ and $\mathbf{x}^+ = \frac{10}{5}(1, 2) = (2, 4)$. Its length is $\sqrt{20} \approx 4.47$. Other solutions such as $(10, 0)$ or $(0, 5)$ are longer. The minimum-norm solution is the point of the line closest to the origin, and it points along the row $(1, 2)$.

```check
question: 'Which of these solves $x_1 + 2x_2 = 10$ and also has the smallest norm, which is the answer $\mathbf{C}^+\mathbf{b}$ would give?'
choices:
  - '$(10, 0)$'
  - '$(0, 5)$'
  - '$(2, 4)$'
  - '$(4, 3)$'
answer: 2
explanation: 'All four satisfy the equation. Their lengths are $10$, $5$, $\sqrt{20} \approx 4.47$ and $5$, so $(2, 4)$ is the shortest. It is also a multiple of the row $(1, 2)$, which is what a vector in the row space looks like.'
```

## Small singular values: the instability

The pseudoinverse divides by every positive singular value. That is exact in theory and dangerous when some $\sigma_i$ is tiny. Take $\mathbf{A}_\varepsilon = \operatorname{diag}(1, \varepsilon)$ with $\varepsilon = 10^{-6}$ and $\mathbf{b} = (1, 1)$. Then $\mathbf{x}^+ = (1, 10^6)$. Now suppose the measurement of the second entry of $\mathbf{b}$ is off by only $10^{-3}$. The second entry of the solution moves by $10^{-3}/10^{-6} = 1000$. In general, the part of $\mathbf{b}$ along $\mathbf{u}_i$ is divided by $\sigma_i$, so noise in the small-$\sigma$ directions is magnified the most. In a regression with nearly collinear features this is exactly what produces huge, unstable weights.

Two standard remedies change the factor $1/\sigma_i$:

**Truncation.** Choose a threshold $\tau$ and invert only the singular values above it, treating the rest as zero. This is the pseudoinverse of the truncated matrix, so it discards the directions in which the data carry little information. NumPy's `np.linalg.pinv` already treats values below a small relative cutoff as zero, and its `rcond` argument lets you raise that cutoff.

**Ridge regularisation.** Solve $\min_{\mathbf{x}}\|\mathbf{A}\mathbf{x} - \mathbf{b}\|^2 + \lambda\|\mathbf{x}\|^2$ for some $\lambda > 0$. Write $\mathbf{x} = \sum_i c_i\mathbf{v}_i$. Because $\mathbf{U}$ and $\mathbf{V}$ are orthogonal, the objective splits direction by direction:

$$\sum_{i \le r}\big[(\sigma_i c_i - \beta_i)^2 + \lambda c_i^2\big] + \sum_{i > r}\lambda c_i^2 + \sum_{i > r}\beta_i^2$$

Setting the derivative in $c_i$ to zero gives $\sigma_i(\sigma_i c_i - \beta_i) + \lambda c_i = 0$, so $c_i = \sigma_i\beta_i/(\sigma_i^2 + \lambda)$, and $c_i = 0$ for $i > r$. This is the same recipe as the pseudoinverse, $c_i = \beta_i/\sigma_i$, with each $1/\sigma_i$ replaced by

$$\frac{\sigma_i}{\sigma_i^2 + \lambda}$$

Take $\lambda = 0.1$. For $\sigma = 1$ the factor is $1/1.1 \approx 0.91$, close to the plain value $1$. For $\sigma = 0.01$ it is $0.01/0.1001 \approx 0.10$, compared with $1/\sigma = 100$. Ridge leaves strong directions almost alone and shuts down the weak ones smoothly, rather than cutting them off at a threshold. As $\lambda \to 0$ the factor tends to $1/\sigma_i$ and ridge returns the pseudoinverse solution. In matrix form this is $\mathbf{x}_\lambda = (\mathbf{A}^\top\mathbf{A} + \lambda\mathbf{I})^{-1}\mathbf{A}^\top\mathbf{b}$, the usual ridge regression formula.

```check
question: 'Why does a very small singular value $\sigma_i$ make $\mathbf{x} = \mathbf{A}^+\mathbf{b}$ unreliable?'
choices:
  - 'The component of $\mathbf{b}$ along $\mathbf{u}_i$ is divided by $\sigma_i$, so noise in that component is greatly magnified in $\mathbf{x}$'
  - 'The matrix $\mathbf{A}^+$ stops being defined'
  - 'The solution is forced to be exactly zero'
  - 'The singular vectors $\mathbf{u}_i$ stop being orthogonal'
answer: 0
explanation: 'Each direction is scaled by $1/\sigma_i$, and a small $\sigma_i$ gives a huge factor. The pseudoinverse is still defined, as long as you treat zero as zero, and the singular vectors stay orthonormal. The problem is amplified noise, not an undefined or zero result.'
```

```python
import numpy as np

A = np.array([[1.0, 1.0], [0.0, 1.0], [1.0, 0.0]])
b = np.array([1.0, 2.0, 3.0])
print(np.linalg.pinv(A) @ b)                  # [1.6667 0.6667]
print(np.linalg.lstsq(A, b, rcond=None)[0])   # same: least squares, minimum norm
```

## Summary

- $\mathbf{A}^+ = \mathbf{V}\boldsymbol{\Sigma}^+\mathbf{U}^\top$ inverts each positive singular value and leaves zeros as zeros. It exists for every matrix and equals $\mathbf{A}^{-1}$ when that exists.
- $\mathbf{x}^+ = \mathbf{A}^+\mathbf{b}$ minimises $\|\mathbf{A}\mathbf{x} - \mathbf{b}\|$ and, among all minimisers, has the smallest $\|\mathbf{x}\|$.
- For full column rank, $\mathbf{A}^+ = (\mathbf{A}^\top\mathbf{A})^{-1}\mathbf{A}^\top$; for full row rank, $\mathbf{A}^+ = \mathbf{A}^\top(\mathbf{A}\mathbf{A}^\top)^{-1}$.
- Tiny singular values amplify noise by $1/\sigma_i$. Truncation drops them; ridge replaces $1/\sigma_i$ by $\sigma_i/(\sigma_i^2 + \lambda)$.
