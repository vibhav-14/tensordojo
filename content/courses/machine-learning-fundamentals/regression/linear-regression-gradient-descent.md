---
slug: linear-regression-gradient-descent
title: "Linear regression by gradient descent"
summary: "Derive a gradient step, fit a line in batches and check it against least squares."
estimated_minutes: 9
prerequisites: [features-and-preprocessing, mathematics-for-machine-learning/linear-regression-matrix-form]
problems: [linear-regression-gd-step, mean-squared-error]
labs: [gradient-descent-path]
notation: [ml-mse-gradient-update, normal-equations]
---

A pottery studio logs kiln warm-up times at several starting temperatures. A fitted line can give an initial estimate for a new firing, and the residuals can show where the relationship bends. This lesson begins with the straight-line fit and explains what the training loop actually changes.

## Differentiate the loss

Let $\mathbf{X}$ contain one example per row and one feature per column, $\mathbf{y}$ contain the observed targets, and $\mathbf{w}$ contain the slope coefficients. The intercept $b$ is a separate number. For $n$ rows, let $\mathbf{1}$ be a column of $n$ ones. Predictions are $\mathbf{X}\mathbf{w}+b\mathbf{1}$. The residual vector for this derivation is $\mathbf{e}=\mathbf{X}\mathbf{w}+b\mathbf{1}-\mathbf{y}$.

Mean squared error is $\operatorname{MSE}=\frac{1}{n}\sum_i e_i^2$. Changing slope $w_j$ changes residual $e_i$ at rate $X_{ij}$, the feature in row $i$ and column $j$. The chain rule therefore gives $2e_iX_{ij}$ as that row's contribution before dividing by $n$. Stack the results for every feature:

$$
\nabla_{\mathbf{w}}\operatorname{MSE}=\frac{2}{n}\mathbf{X}^\top\mathbf{e},
\qquad
\frac{\partial\operatorname{MSE}}{\partial b}=\frac{2}{n}\sum_i e_i.
$$

The transpose sums contributions per feature. The gradient points in the direction of steepest local increase, so to reduce the loss take $\mathbf{w}\leftarrow\mathbf{w}-\eta\nabla_{\mathbf{w}}\operatorname{MSE}$ with positive learning rate $\eta$. Update $b$ separately from the same residuals. Calling the loss half-MSE would remove the factor of two.

## Work one step

Use inputs $1,3$ and targets $2,6$ in scaled units. Begin at slope and intercept zero, so the predictions are $0,0$ and the residuals are $-2,-6$. The slope gradient is $1(-2)+3(-6)=-20$, and the intercept gradient is $-8$. With $\eta=0.05$, the next slope is $1$ and the intercept is $0.4$. Predictions become $1.4,3.4$. The MSE falls from $20$ to $3.56$.

```check
question: 'Which pair is the first update from zero in the example?'
choices:
  - 'Slope $1$ and intercept $0.4$.'
  - 'Slope $-1$ and intercept $-0.4$.'
  - 'Slope $0.4$ and intercept $1$.'
answer: 0
explanation: 'Subtracting the negative gradients increases both parameters. The feature-weighted gradient is $-20$ and the intercept gradient is $-8$, so swapping them changes the fit.'
```

## Pick batches and check convergence

A full-batch step computes the gradient using every training row. A mini-batch step uses a smaller subset, divides by that batch's size and updates immediately. This makes each step cheaper but the direction can fluctuate. Shuffle training rows between epochs when ordering carries no modelling constraint. One epoch visits each training row once. Evaluate validation loss separately.

In NumPy-style pseudocode, the same loop handles both choices. The feature matrix `X` has samples in rows and the target array `y` has one value per sample. For full-batch training set `batch_size = len(y)`. A smaller positive value gives mini-batch training.

```python
w = np.zeros(X.shape[1])
b = 0.0
for epoch in range(epochs):
    for start in range(0, len(y), batch_size):
        block = slice(start, start + batch_size)
        xb, yb = X[block], y[block]
        residuals = xb @ w + b - yb
        w -= eta * (2 / len(yb)) * (xb.T @ residuals)
        b -= eta * 2 * residuals.mean()
```

The residuals are computed once per batch from the same parameters. Using batches of one on the two-row example, the first update gives slope $0.2$ and intercept $0.2$. At the second row the prediction is $0.8$, so its residual is $-5.2$. The second update gives slope $1.76$ and intercept $0.72$. Compare that trajectory with the one full-batch step above. They use the same data, but the second mini-batch starts from a model already changed by the first.

In the gradient-descent lab, compare a small step with a large one on the same surface. A very small step moves slowly. A large step can overshoot the valley and make the loss grow. If feature scales differ by orders of magnitude, one learning rate may be too large for one slope and too small for another. Fit feature scales on the training split before transforming the other splits, and compare loss curves across learning rates.

```lab
key: gradient-descent-path
```

Stop at a step budget or when loss improvement or gradient size falls below a stated threshold. To check a converged fit, solve least squares with the same design and intercept. Let $\mathbf Z$ be $\mathbf X$ with a column of ones appended and $\boldsymbol{\theta}$ contain the slopes followed by the intercept. The normal equations are $\mathbf Z^\top\mathbf Z\boldsymbol{\theta}=\mathbf Z^\top\mathbf y$. Full column rank gives unique coefficients. A least-squares solver also handles dependent columns. In that case, different coefficients can give the same fitted values, so compare predictions and loss. The two-point example fits exactly with slope $2$ and intercept $0$.

Run the loop for 1,000 full-batch steps at the same learning rate. The slope is within $10^{-6}$ of $2$, the intercept is within $10^{-6}$ of $0$, and the MSE is below $10^{-12}$. Least squares reaches the exact solution without choosing a learning rate. On larger datasets a mini-batch loop can update using a small piece of the training data at a time.

```check
question: 'A mini-batch contains 4 rows from a 100-row training set. What goes in the denominator of its mean squared error?'
choices:
  - '100, the full training set size.'
  - '4, the number of rows in the batch.'
  - 'The number of columns in the feature matrix.'
answer: 1
explanation: 'The batch mean divides by its own number of observations. Using the full size shrinks that step, and the number of features counts parameters rather than observed errors.'
```
