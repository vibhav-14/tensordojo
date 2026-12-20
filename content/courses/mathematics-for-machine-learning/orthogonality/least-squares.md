---
slug: least-squares
title: "The best approximate solution"
summary: "Solve inconsistent systems in the least-squares sense via the normal equations and via QR, interpret the solution as a projection, and see why numerical work avoids forming the normal equations."
estimated_minutes: 25
prerequisites: [gram-schmidt-and-qr]
problems: [mean-squared-error]
notation: [least-squares-solution, normal-equations, qr-factorisation, argmin, prediction-hat]
readings:
  - kind: book
    title: "The Elements of Statistical Learning"
    authors: ["Trevor Hastie", "Robert Tibshirani", "Jerome Friedman"]
    year: 2009
    where: "Section 3.2, Linear Regression Models and Least Squares"
    url: "https://hastie.su.domains/ElemStatLearn/"
    level: advanced
    why: "Least squares as a statistical method: the geometry of the fit, the Gauss-Markov theorem and QR."
---

Real data almost never satisfies a linear model exactly. We have more equations than unknowns, the equations disagree, and $\mathbf{A}\mathbf{x} = \mathbf{b}$ has no solution. Least squares is the standard answer: pick the $\mathbf{x}$ whose output $\mathbf{A}\mathbf{x}$ is as close to $\mathbf{b}$ as possible.

## The problem

Let $\mathbf{A}$ be $m \times n$ with $m > n$ (an **overdetermined** system), and $\mathbf{b} \in \mathbb{R}^m$. For any candidate $\mathbf{x}$ the **residual** is $\mathbf{r} = \mathbf{b} - \mathbf{A}\mathbf{x}$, one error per equation. The least-squares solution minimises the sum of squared residuals:

$$\hat{\mathbf{x}} = \arg\min_{\mathbf{x}}\ \|\mathbf{A}\mathbf{x} - \mathbf{b}\|_2^2 = \arg\min_{\mathbf{x}}\ \sum_{i=1}^m r_i^2.$$

The hat on $\hat{\mathbf{x}}$ marks an estimate (as in $\hat{y}$ for a prediction), not a unit vector. The $\arg\min$ may contain more than one vector when the columns of $\mathbf{A}$ are dependent; with independent columns it is a single vector.

Why squares? The squared length is smooth, so it is easy to minimise. It penalises large errors more than small ones. And it connects to the geometry of right angles, which is the rest of this lesson. The price is sensitivity to outliers: one wild residual contributes its square.

## The geometric solution

The outputs $\mathbf{A}\mathbf{x}$ fill the column space $\operatorname{col}(\mathbf{A})$, a subspace of $\mathbb{R}^m$. If $\mathbf{b}$ is outside it, no $\mathbf{x}$ hits $\mathbf{b}$, but we can ask for the point of the column space nearest to $\mathbf{b}$. That is the orthogonal projection of $\mathbf{b}$ onto $\operatorname{col}(\mathbf{A})$, from the projection lesson. So:

- $\mathbf{A}\hat{\mathbf{x}}$ is the projection of $\mathbf{b}$ onto $\operatorname{col}(\mathbf{A})$.
- The residual $\mathbf{r} = \mathbf{b} - \mathbf{A}\hat{\mathbf{x}}$ is orthogonal to every column of $\mathbf{A}$, which means $\mathbf{A}^\top\mathbf{r} = \mathbf{0}$, that is $\mathbf{r} \in \operatorname{null}(\mathbf{A}^\top)$.

Writing out $\mathbf{A}^\top(\mathbf{b} - \mathbf{A}\hat{\mathbf{x}}) = \mathbf{0}$ gives the **normal equations**:

$$\mathbf{A}^\top\mathbf{A}\,\hat{\mathbf{x}} = \mathbf{A}^\top\mathbf{b}.$$

When the columns of $\mathbf{A}$ are independent, $\mathbf{A}^\top\mathbf{A}$ is invertible and the solution is unique: $\hat{\mathbf{x}} = (\mathbf{A}^\top\mathbf{A})^{-1}\mathbf{A}^\top\mathbf{b}$. If the columns are dependent, the normal equations are still solvable, but there are infinitely many solutions, which differ by vectors of the null space of $\mathbf{A}$; all of them give the same projection $\mathbf{A}\hat{\mathbf{x}}$ and the same residual. (Picking the shortest one is the job of the pseudoinverse, introduced with the SVD.)

The same equations come from calculus: the gradient of $\|\mathbf{A}\mathbf{x} - \mathbf{b}\|^2$ with respect to $\mathbf{x}$ is $2\mathbf{A}^\top(\mathbf{A}\mathbf{x} - \mathbf{b})$, and setting it to zero gives the normal equations. The calculus section of the course takes that route later; the geometry shows here why the answer is a global minimum and not just a stationary point.

### Worked example: fitting a line

Four measurements $y$ at times $t = 0, 1, 2, 3$ read $y = 2, 1, 3, 3$. We want the line $y \approx c + m\,t$. The unknowns are $\mathbf{x} = (c, m)$, and each measurement gives one equation:

$$\mathbf{A} = \begin{pmatrix} 1 & 0 \\ 1 & 1 \\ 1 & 2 \\ 1 & 3 \end{pmatrix}, \qquad \mathbf{b} = \begin{pmatrix} 2 \\ 1 \\ 3 \\ 3 \end{pmatrix}.$$

No line passes through all four points, so the system is inconsistent. Form the normal equations:

$$\mathbf{A}^\top\mathbf{A} = \begin{pmatrix} 4 & 6 \\ 6 & 14 \end{pmatrix}, \qquad \mathbf{A}^\top\mathbf{b} = \begin{pmatrix} 9 \\ 16 \end{pmatrix}.$$

(The entries are counts and sums: $4$ points, $\sum t = 6$, $\sum t^2 = 14$, $\sum y = 9$, $\sum t\,y = 0 + 1 + 6 + 9 = 16$.) Solving $4c + 6m = 9$ and $6c + 14m = 16$ gives $c = 1.5$ and $m = 0.5$.

- Fitted values $\mathbf{A}\hat{\mathbf{x}} = (1.5, 2, 2.5, 3)$.
- Residuals $\mathbf{r} = (0.5, -1, 0.5, 0)$, so $\|\mathbf{r}\|^2 = 0.25 + 1 + 0.25 = 1.5$.
- Orthogonality: $\mathbf{r} \cdot (1, 1, 1, 1) = 0$ (the residuals sum to zero) and $\mathbf{r} \cdot (0, 1, 2, 3) = -1 + 1 = 0$.

That the residuals sum to zero is not a coincidence. With a column of ones in $\mathbf{A}$, the residuals of a least-squares fit always sum to zero.

```check
question: 'In the line-fit example, the residual vector is $(0.5, -1, 0.5, 0)$. Which statement is true?'
choices:
  - 'It is orthogonal to both columns of $\mathbf{A}$.'
  - 'It is parallel to the fitted values $(1.5, 2, 2.5, 3)$.'
  - 'It lies in the column space of $\mathbf{A}$.'
  - 'It is orthogonal to $\mathbf{b}$.'
answer: 0
explanation: 'The residual of a least-squares solution lies in the left null space, orthogonal to every column: the dot products with $(1, 1, 1, 1)$ and $(0, 1, 2, 3)$ are both $0$. It is orthogonal to the fitted values $(1.5, 2, 2.5, 3)$, since $0.75 - 2 + 1.25 = 0$, not parallel to them. Being in the column space would make it zero. It is not orthogonal to $\mathbf{b}$: $\mathbf{r} \cdot \mathbf{b} = 1 - 1 + 1.5 = 1.5$.'
```

```check
question: 'What does the vector $\hat{\mathbf{x}}$ of a least-squares problem minimise?'
choices:
  - 'The largest single residual $\max_i |r_i|$.'
  - 'The sum of the absolute residuals.'
  - 'The sum of the squared residuals $\|\mathbf{A}\mathbf{x} - \mathbf{b}\|_2^2$.'
  - 'The number of equations that fail.'
answer: 2
explanation: 'Least squares is defined by the squared Euclidean length of the residual. The first two are other fitting criteria (minimax and least absolute deviations) with different solutions; the last counts violated equations, which is a different, much harder problem.'
```

## Solving with QR

Forming $\mathbf{A}^\top\mathbf{A}$ is the obvious route, but QR avoids it. Write $\mathbf{A} = \mathbf{Q}\mathbf{R}$ with $\mathbf{Q}$ having orthonormal columns. Then $\mathbf{A}^\top\mathbf{A} = \mathbf{R}^\top\mathbf{Q}^\top\mathbf{Q}\mathbf{R} = \mathbf{R}^\top\mathbf{R}$ and $\mathbf{A}^\top\mathbf{b} = \mathbf{R}^\top\mathbf{Q}^\top\mathbf{b}$, so the normal equations become $\mathbf{R}^\top\mathbf{R}\hat{\mathbf{x}} = \mathbf{R}^\top\mathbf{Q}^\top\mathbf{b}$. For independent columns $\mathbf{R}^\top$ is invertible, and cancelling it leaves

$$\mathbf{R}\hat{\mathbf{x}} = \mathbf{Q}^\top\mathbf{b},$$

a triangular system solved by back substitution. The projection is $\mathbf{Q}\mathbf{Q}^\top\mathbf{b}$.

### Worked example

Take

$$\mathbf{A} = \begin{pmatrix} 3 & 3 \\ 4 & 4 \\ 0 & 2 \end{pmatrix}, \qquad \mathbf{b} = \begin{pmatrix} 5 \\ 15 \\ 4 \end{pmatrix}.$$

The first column has length $5$, so $\mathbf{q}_1 = (0.6, 0.8, 0)$ and $r_{11} = 5$. The second column has $\mathbf{q}_1 \cdot \mathbf{a}_2 = 5 = r_{12}$ and $\mathbf{a}_2 - 5\mathbf{q}_1 = (0, 0, 2)$, so $r_{22} = 2$ and $\mathbf{q}_2 = (0, 0, 1)$. That gives

$$\mathbf{R} = \begin{pmatrix} 5 & 5 \\ 0 & 2 \end{pmatrix}, \qquad \mathbf{Q}^\top\mathbf{b} = (0.6 \cdot 5 + 0.8 \cdot 15,\ 4) = (15, 4).$$

Back substitution: $2\hat{x}_2 = 4$ gives $\hat{x}_2 = 2$, and then $5\hat{x}_1 + 10 = 15$ gives $\hat{x}_1 = 1$. So $\hat{\mathbf{x}} = (1, 2)$. Check with the normal equations: $\mathbf{A}^\top\mathbf{A} = \begin{pmatrix} 25 & 25 \\ 25 & 29 \end{pmatrix}$ and $\mathbf{A}^\top\mathbf{b} = (75, 83)$, and indeed $25 + 50 = 75$ and $25 + 58 = 83$. The fit is $\mathbf{A}\hat{\mathbf{x}} = (9, 12, 4)$ and the residual is $(-4, 3, 0)$, of length $5$, orthogonal to both columns.

## Why QR is preferred numerically

The **condition number** of a matrix measures how much relative errors in the input can be magnified in the solution of a system; a large one means that small perturbations (including rounding) can change the answer a lot. The key fact for least squares is that forming $\mathbf{A}^\top\mathbf{A}$ squares the condition number: $\kappa(\mathbf{A}^\top\mathbf{A}) = \kappa(\mathbf{A})^2$ (the 2-norm version).

A concrete case. Fit a degree-5 polynomial to points at $t = 1, 2, \dots, 10$. The matrix $\mathbf{A}$ with columns $1, t, t^2, \dots, t^5$ has a condition number of about $1.5 \times 10^6$ (NumPy's `numpy.linalg.cond` gives $1.47 \times 10^6$), and $\mathbf{A}^\top\mathbf{A}$ about $2.2 \times 10^{12}$ (computed: $2.15 \times 10^{12}$). Double precision keeps about $16$ digits, so solving the normal equations can leave only a few of them, while the QR route works, when the residual is small, at the condition number of $\mathbf{A}$ itself and keeps about ten. A well-conditioned problem hides this, which is why the normal equations are fine for small, well-scaled problems and why library routines (such as `numpy.linalg.lstsq`) use orthogonal factorisations.

```check
question: 'The matrix $\mathbf{A}$ has condition number $10^4$. About what condition number does $\mathbf{A}^\top\mathbf{A}$ have?'
choices:
  - '$10^2$'
  - '$10^4$'
  - '$10^8$'
  - '$2 \times 10^4$'
answer: 2
explanation: 'Forming $\mathbf{A}^\top\mathbf{A}$ squares the condition number, $(10^4)^2 = 10^8$. This is the reason to prefer QR for badly scaled problems: it works with $\mathbf{A}$ itself.'
```

## Where this shows up in ML

- **Linear regression** is exactly this problem with $\mathbf{A}$ the design matrix and $\mathbf{b}$ the targets. The loss in the practice problem below, the mean squared error, is $\|\mathbf{A}\mathbf{x} - \mathbf{b}\|^2$ divided by $m$, so minimising one minimises the other.
- **Polynomial and basis-function fits** turn non-linear curves into linear least squares: the unknowns are still the coefficients.
- **Ridge regression** adds a penalty and changes the normal equations to $(\mathbf{A}^\top\mathbf{A} + \lambda\mathbf{I})\mathbf{x} = \mathbf{A}^\top\mathbf{b}$, which stays solvable even when the columns are dependent.
- **Fitting inside bigger algorithms.** Least-squares solves are the inner step of many iterative methods, such as Gauss-Newton for non-linear curve fitting.

## Summary

- When $\mathbf{A}\mathbf{x} = \mathbf{b}$ has no solution, minimise $\|\mathbf{A}\mathbf{x} - \mathbf{b}\|_2^2$. The minimiser makes $\mathbf{A}\hat{\mathbf{x}}$ the projection of $\mathbf{b}$ onto $\operatorname{col}(\mathbf{A})$.
- The residual is orthogonal to every column, giving the normal equations $\mathbf{A}^\top\mathbf{A}\hat{\mathbf{x}} = \mathbf{A}^\top\mathbf{b}$.
- With independent columns the solution is unique; with dependent columns there are many, differing by null-space vectors.
- Via QR the system is $\mathbf{R}\hat{\mathbf{x}} = \mathbf{Q}^\top\mathbf{b}$. This avoids squaring the condition number.
