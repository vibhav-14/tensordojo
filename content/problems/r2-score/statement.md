Compute the coefficient of determination for numeric predictions. It compares squared error with the error from always predicting the mean observed target.

## Formula

For observed targets $y_i$, predictions $\hat y_i$ and mean observed target $\bar y$:

$$
R^2=1-\frac{\sum_i(y_i-\hat y_i)^2}{\sum_i(y_i-\bar y)^2}.
$$

If the targets are all exactly equal, return one for an exact match on every row and zero otherwise. The formula applies to all varying targets in the stated input range.

## Input

- `y_true` is a nonempty list of observed targets.
- `y_pred` contains one prediction for each target in the same order.

## Output

Return the score as a number. Negative scores are valid.

## Examples

```text
y_true = [1, 2, 3], y_pred = [1, 2, 2]
Output: 0.5
```

Squared error is one, while the mean baseline has squared error two.

```text
y_true = [1, 2, 3], y_pred = [5, 5, 5]
Output: -13.5
```

Squared error is 29, so the predictions perform worse than the mean baseline.

## Constraints

- The lists have equal lengths between 1 and 10,000, and all values are finite and between -1,000 and 1,000 inclusive.
- The browser workspace accepts up to 64 KiB of combined JSON inputs when running custom cases.
- If the targets vary, their range is at least `1e-6`. A single observation uses the constant-target rule.
- The relative and absolute tolerances are `1e-6` and `1e-8` respectively.
