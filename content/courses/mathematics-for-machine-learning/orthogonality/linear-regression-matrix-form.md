---
slug: linear-regression-matrix-form
title: "Regression as a matrix problem"
summary: "Set up linear regression with a design matrix and a bias column, derive the closed-form solution, compare it with gradient descent, and interpret coefficients, residuals and fitted values as a projection."
estimated_minutes: 25
prerequisites: [least-squares, data-as-matrices]
problems: [mean-squared-error, linear-regression-gd-step]
notation: [design-matrix, label-vector, weight-vector, prediction-hat, hat-matrix, normal-equations]
---

Linear regression is the first model most people train, and it is nothing more than the least-squares problem of the previous lesson wearing data-science clothes. This lesson writes it in matrix form, derives its closed-form solution, compares that with gradient descent, and reads the fitted values and residuals geometrically.

## The model in matrix form

We have $n$ samples with $d$ features each. The design matrix $\mathbf{X}$ has one sample per row, and the label vector $\mathbf{y} \in \mathbb{R}^n$ holds the targets. A linear model with weight vector $\mathbf{w} \in \mathbb{R}^d$ predicts

$$\hat{\mathbf{y}} = \mathbf{X}\mathbf{w}, \qquad \hat{y}_i = \mathbf{x}^{(i)} \cdot \mathbf{w},$$

where $\mathbf{x}^{(i)}$ is row $i$ of $\mathbf{X}$.

A model that is a bare weighted sum always predicts $0$ when every feature is $0$. To allow an offset, the **bias** $b$, append a column of ones to $\mathbf{X}$ and let its weight be $b$. The prediction for sample $i$ becomes $b + \sum_j w_j x_{ij}$, and the bias is treated just like any other weight. From here on $\mathbf{X}$ includes the ones column when a bias is wanted, and then $\mathbf{w}$ has $d + 1$ entries.

The standard loss is the **mean squared error**:

$$L(\mathbf{w}) = \frac1n\|\mathbf{X}\mathbf{w} - \mathbf{y}\|_2^2 = \frac1n\sum_{i=1}^n (\hat{y}_i - y_i)^2.$$

This is the least-squares objective divided by $n$, which does not change where the minimum is. So the weights that minimise it solve the normal equations.

## The closed-form solution

If the columns of $\mathbf{X}$ are independent, the normal equations give

$$\mathbf{X}^\top\mathbf{X}\,\mathbf{w} = \mathbf{X}^\top\mathbf{y} \quad\Longrightarrow\quad \mathbf{w}^\star = (\mathbf{X}^\top\mathbf{X})^{-1}\mathbf{X}^\top\mathbf{y}.$$

In code, never form the inverse. Solve the system, or better call a least-squares routine such as `numpy.linalg.lstsq`, which uses an orthogonal factorisation.

### Worked example

Four samples with one feature $x$ and targets $y$:

| $x$ | $1$ | $2$ | $4$ | $5$ |
|---|---|---|---|---|
| $y$ | $2$ | $5$ | $6$ | $10$ |

With the ones column,

$$\mathbf{X} = \begin{pmatrix} 1 & 1 \\ 1 & 2 \\ 1 & 4 \\ 1 & 5 \end{pmatrix}, \qquad \mathbf{X}^\top\mathbf{X} = \begin{pmatrix} 4 & 12 \\ 12 & 46 \end{pmatrix}, \qquad \mathbf{X}^\top\mathbf{y} = \begin{pmatrix} 23 \\ 86 \end{pmatrix}.$$

The determinant of $\mathbf{X}^\top\mathbf{X}$ is $4 \cdot 46 - 144 = 40$, and the solution of the normal equations is $\mathbf{w}^\star = (b, w) = (0.65,\ 1.7)$. Check both equations: $4(0.65) + 12(1.7) = 23$ and $12(0.65) + 46(1.7) = 86$.

Read the result: the fitted line is $\hat{y} = 0.65 + 1.7\,x$. The coefficient $1.7$ says the prediction rises by $1.7$ for each extra unit of $x$ (with several features, "holding the others fixed"). The bias $0.65$ is the prediction at $x = 0$, which may lie far outside the data and mean little by itself.

- Fitted values: $\hat{\mathbf{y}} = (2.35,\ 4.05,\ 7.45,\ 9.15)$.
- Residuals: $\mathbf{y} - \hat{\mathbf{y}} = (-0.35,\ 0.95,\ -1.45,\ 0.85)$. They sum to $0$ (orthogonal to the ones column) and are orthogonal to the $x$ column: $-0.35 + 1.9 - 5.8 + 4.25 = 0$.
- Squared error $0.1225 + 0.9025 + 2.1025 + 0.7225 = 3.85$, so the MSE is $3.85/4 = 0.9625$.

```check
question: 'A fitted regression model has a bias column. What must be true of its residuals $\mathbf{y} - \hat{\mathbf{y}}$ on the training data?'
choices:
  - 'They sum to zero.'
  - 'They are all non-negative.'
  - 'Each one is smaller than $1$ in absolute value.'
  - 'They are orthogonal to the target vector $\mathbf{y}$.'
answer: 0
explanation: 'The residual is orthogonal to every column of $\mathbf{X}$, including the column of ones, and orthogonality to the ones column is the statement that the entries sum to zero. They cannot all be non-negative unless all are zero, since they sum to zero. Nothing bounds their size by $1$. And the residual is orthogonal to the fitted values, not to $\mathbf{y}$ itself: in the example $\mathbf{r} \cdot \mathbf{y} = 3.85 \neq 0$.'
```

## Fitted values are a projection

The fitted values are $\hat{\mathbf{y}} = \mathbf{X}\mathbf{w}^\star = \mathbf{X}(\mathbf{X}^\top\mathbf{X})^{-1}\mathbf{X}^\top\mathbf{y} = \mathbf{H}\mathbf{y}$, where

$$\mathbf{H} = \mathbf{X}(\mathbf{X}^\top\mathbf{X})^{-1}\mathbf{X}^\top$$

is the **hat matrix**, so named because it puts the hat on $\mathbf{y}$. It is the projection matrix onto $\operatorname{col}(\mathbf{X})$ from the projection lesson, so $\mathbf{H}^2 = \mathbf{H}$, $\mathbf{H}^\top = \mathbf{H}$, the residual is $(\mathbf{I} - \mathbf{H})\mathbf{y}$, and $\|\mathbf{y}\|^2 = \|\hat{\mathbf{y}}\|^2 + \|\mathbf{y} - \hat{\mathbf{y}}\|^2$.

For the worked example,

$$\mathbf{H} = \frac{1}{40}\begin{pmatrix} 26 & 18 & 2 & -6 \\ 18 & 14 & 6 & 2 \\ 2 & 6 & 14 & 18 \\ -6 & 2 & 18 & 26 \end{pmatrix}.$$

Check the first fitted value: $\tfrac{1}{40}(26 \cdot 2 + 18 \cdot 5 + 2 \cdot 6 - 6 \cdot 10) = \tfrac{94}{40} = 2.35$. The trace of $\mathbf{H}$ is $(26 + 14 + 14 + 26)/40 = 2$, the number of columns, as for any projection matrix.

The diagonal entry $H_{ii}$ says how much the prediction at sample $i$ depends on its own label $y_i$ (this is called the sample's leverage). Here the two extreme inputs $x = 1$ and $x = 5$ have leverage $0.65$ and the middle ones $0.35$: a point far from the others pulls the line towards itself.

## Gradient descent on the same problem

The closed form needs a matrix solve, which costs roughly cubic time in the number of features and is awkward when the data do not fit in memory. Gradient descent is the alternative and is how larger models are trained. The gradient of the MSE is

$$\nabla L(\mathbf{w}) = \frac2n\mathbf{X}^\top(\mathbf{X}\mathbf{w} - \mathbf{y}),$$

and one step with learning rate $\eta$ is $\mathbf{w} \leftarrow \mathbf{w} - \eta\nabla L(\mathbf{w})$. (Calculus gives this gradient formally; here it is the normal equations in disguise: the gradient vanishes exactly when $\mathbf{X}^\top$ times the residual is zero.) The practice problem below computes one such step, with the bias kept as a separate parameter instead of a ones column; the two are equivalent.

On the worked example, start at $\mathbf{w} = (0, 0)$ and take $\eta = 0.02$:

- At $\mathbf{w} = \mathbf{0}$ the residual is $-\mathbf{y}$ and $\nabla L = -\tfrac24\mathbf{X}^\top\mathbf{y} = (-11.5,\ -43)$, so $\mathbf{w}_1 = (0.23,\ 0.86)$. The loss is $41.25$ before the step.
- The next two steps give $\mathbf{w}_2 \approx (0.348,\ 1.297)$ and $\mathbf{w}_3 \approx (0.408,\ 1.519)$, with losses $11.37$ and then $3.66$ at the start of those steps.

The path is heading for $(0.65,\ 1.7)$ but has not arrived. It moves fastest along the direction with the larger curvature, here the slope, and slowest along the intercept. This unevenness is the same ill-conditioning discussed in the least-squares lesson: the more stretched $\mathbf{X}^\top\mathbf{X}$ is, the more steps gradient descent needs, which is why features are centred and scaled before training with it. Both methods find the same answer when run to convergence, since the loss has a single minimum.

```check
question: 'With $\mathbf{X} = \begin{pmatrix} 1 & 1 \\ 1 & 2 \\ 1 & 4 \\ 1 & 5 \end{pmatrix}$, $\mathbf{y} = (2, 5, 6, 10)$ and $\mathbf{w} = (0, 0)$, what is $\mathbf{X}^\top\mathbf{y}$, the vector that determines the first gradient step?'
choices:
  - '$(23,\ 86)$'
  - '$(4,\ 12)$'
  - '$(86,\ 23)$'
  - '$(23,\ 12)$'
answer: 0
explanation: 'The first entry is the sum of the targets, $2 + 5 + 6 + 10 = 23$. The second is $\sum x_i y_i = 2 + 10 + 24 + 50 = 86$. The second option is the first row of $\mathbf{X}^\top\mathbf{X}$, and the third swaps the entries.'
```

## When the closed form fails

The formula needs $\mathbf{X}^\top\mathbf{X}$ to be invertible, which holds exactly when the columns of $\mathbf{X}$ are independent. Several things break that:

- **Duplicated or redundant features.** Suppose we add a column holding $2x$, perhaps the same quantity in different units. The columns of $\mathbf{X}$ are $\mathbf{1}$, $\mathbf{x}$, $2\mathbf{x}$, of rank $2$. The weights $(0.65, 1.7, 0)$ and $(0.65, 0, 0.85)$ both give exactly the fitted values above, so the data cannot choose between them, and so do infinitely many others. Their differences are null-space vectors of $\mathbf{X}$.
- **More features than samples** ($d > n$) always forces dependent columns.
- **Near-collinearity.** Columns that are almost dependent make $\mathbf{X}^\top\mathbf{X}$ invertible but extremely ill-conditioned: tiny changes in the data move the weights a lot, and the fit looks fine while the individual coefficients are meaningless.

The remedies are to drop or combine redundant features, to add a penalty (ridge regression adds $\lambda\mathbf{I}$ to $\mathbf{X}^\top\mathbf{X}$, which makes it invertible), or to use `numpy.linalg.lstsq`, which returns the shortest solution when there are many. On the extended example, `lstsq` picks about $(0.65, 0.34, 0.68)$, which fits identically and has the smallest length among all the solutions.

```check
question: 'A design matrix has $50$ samples and $60$ features. Which statement is correct?'
choices:
  - 'The columns must be dependent, so $\mathbf{X}^\top\mathbf{X}$ is not invertible and the least-squares solution is not unique.'
  - 'The closed-form solution exists and is unique because there are many features.'
  - 'The model cannot fit any data.'
  - 'The columns are independent as long as no two features are equal.'
answer: 0
explanation: 'Sixty vectors in $\mathbb{R}^{50}$ cannot be independent: the rank is at most $50$, so $\mathbf{X}^\top\mathbf{X}$ ($60 \times 60$) has rank at most $50$. In fact such a model can usually fit the training targets exactly, which is a warning sign of overfitting. Dependence among columns does not require two of them to be equal.'
```

## Summary

- Linear regression is least squares: $\hat{\mathbf{y}} = \mathbf{X}\mathbf{w}$, with a column of ones for the bias, and loss $\frac1n\|\mathbf{X}\mathbf{w} - \mathbf{y}\|^2$.
- With independent columns, $\mathbf{w}^\star = (\mathbf{X}^\top\mathbf{X})^{-1}\mathbf{X}^\top\mathbf{y}$, computed by a least-squares routine rather than an explicit inverse.
- Fitted values are $\mathbf{H}\mathbf{y}$ for the projection (hat) matrix $\mathbf{H}$; the residual is orthogonal to every column of $\mathbf{X}$, so with a bias the residuals sum to zero.
- Gradient descent uses $\frac2n\mathbf{X}^\top(\mathbf{X}\mathbf{w} - \mathbf{y})$ and reaches the same minimum, slowly when features are badly scaled.
- Dependent columns break the closed form and leave infinitely many solutions; penalties or the minimum-norm solution fix that.
