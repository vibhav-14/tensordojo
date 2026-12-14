A binary margin classifier pays a penalty for examples on the wrong side or too close to the boundary. Compute its mean hinge loss and a subgradient for one optimisation step.

## Formula

1. For each feature vector $\mathbf x$ and signed label $y$, calculate the score $f(\mathbf x)=\mathbf w^\top\mathbf x+b$ using weights $\mathbf w$ and intercept $b$. The row loss is $\max(0,1-yf(\mathbf x))$.
2. For a margin $yf(\mathbf x)<1$, add $-y\mathbf x$ to the weight subgradient and $-y$ to the intercept subgradient. At exactly one, choose the zero subgradient. Above one the contribution is also zero.
3. Average the losses and each subgradient component over **all** rows. Exclude any regularisation term.

## Input

- `features` — One training vector per row.
- `labels` — One signed class label per row.
- `weights` — One weight per feature column.
- `intercept` — The constant added to every linear score.

## Output

A dictionary with the mean `loss`, the list `weight_gradient` in feature order and the scalar `intercept_gradient`.

## Examples

```text
features = [[2], [1], [0]]
labels = [1, 1, 1]
weights = [1]
intercept = 0
Output: {"loss": 0.3333333333333333, "weight_gradient": [0.0], "intercept_gradient": -0.3333333333333333}
```

Margins are 2, 1 and 0. Only the final positive example contributes. Its loss and its negative intercept slope are divided by three.

```text
features = [[1, 2], [1, -2]]
labels = [-1, 1]
weights = [0, 0]
intercept = 0
Output: {"loss": 1.0, "weight_gradient": [0.0, 2.0], "intercept_gradient": 0.0}
```

Both examples have zero margin. Their intercept slopes cancel, while the slope for the second feature is positive.

## Constraints

- Between 1 and 2,000 rows, all of the same width from 1 to 64. The number of weights equals that width.
- Labels are `-1` or `1`. All features, weights and the intercept are integers from `-10_000` to `10_000`.
- Numeric outputs use relative tolerance `1e-6` and absolute tolerance `1e-8`.
