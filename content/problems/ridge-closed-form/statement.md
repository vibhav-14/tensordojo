Fit ridge regression with an unpenalised intercept. The regulariser shrinks slopes while a constant offset in the observations can still be represented by the intercept.

## Formula

Let $\mathbf X$ be the design matrix, $\mathbf y$ the target vector, $\mathbf w$ the slopes and $b$ the intercept. Here $\mathbf 1$ is a column of ones, and $\lambda$ is the supplied `alpha`. Minimise the **sum** of squared residuals plus $\lambda\|\mathbf w\|_2^2$:

$$
\|\mathbf X\mathbf w+b\mathbf 1-\mathbf y\|_2^2+\lambda\|\mathbf w\|_2^2.
$$

Subtract each feature mean and the target mean to form $\mathbf X_c$ and $\mathbf y_c$. Solve

$$
(\mathbf X_c^\top\mathbf X_c+\lambda\mathbf I)\mathbf w
=\mathbf X_c^\top\mathbf y_c,
$$

where $\mathbf I$ is the feature-sized identity. Recover $b=\bar y-\bar{\mathbf x}^\top\mathbf w$, with $\bar y$ the target mean and $\bar{\mathbf x}$ the vector of feature means. A linear solve avoids explicitly inverting the matrix.

## Input

- `X` is a nonempty rectangular array containing features in columns.
- `y` is a list of observed targets in row order.
- `alpha` is the positive slope penalty.

## Output

Return a dictionary with `weights`, a list of slopes in column order, and `intercept`, the fitted offset.

## Examples

```text
X = [[1], [2], [3]], y = [2, 5, 8], alpha = 2
Output: {"weights": [1.5], "intercept": 2.0}
```

The centred slope is six divided by four. The intercept then makes the prediction at the mean feature value equal to the mean target.

```text
X = [[7, -3]], y = [4], alpha = 1
Output: {"weights": [0.0, 0.0], "intercept": 4.0}
```

The centred row is zero, so the penalty selects zero slopes. The intercept fits the only observation.

## Constraints

- `X` has 1–100 rows and 1–10 columns. `y` has one value per row.
- Features and targets are finite and between -50 and 50 inclusive. `alpha` is between 0.1 and 10,000 inclusive.
- Constant or duplicate columns and underdetermined matrices are valid.
- The relative and absolute tolerances are `1e-6` and `1e-8` respectively.
