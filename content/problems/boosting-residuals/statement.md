Improve a regression model by fitting one decision stump to its residuals. Each leaf contributes a constant correction to every prediction in that leaf.

## Formula

1. Use half squared loss. Each residual is the target minus the current prediction.
2. Try the midpoints between consecutive distinct sorted feature values. Values at or below a threshold go left, and the rest go right. Each leaf predicts its mean residual.
3. Choose the split minimising the sum of squared differences between residuals and fitted leaf means, across all rows, before shrinkage. Break exact ties by the smaller threshold. Exact fractions avoid rounding at ties. When every feature value is identical, use the overall mean residual. An empty batch gives `[]`.
4. Apply $F_m(\mathbf x)=F_{m-1}(\mathbf x)+\nu h_m(\mathbf x)$, where $F_{m-1}$ is the current prediction, $h_m$ is the fitted leaf correction, and $\nu$ is `learning_rate`.

## Input

- `values` — The numerical feature for each row.
- `targets` — The observed regression targets.
- `predictions` — The current numerical predictions in the same order.
- `learning_rate` — The fraction of the fitted correction to add.

## Output

A list of updated predictions in original row order.

## Examples

```text
values = [1, 2, 3, 4]
targets = [2, 4, 8, 10]
predictions = [6, 6, 6, 6]
learning_rate = 0.5
Output: [4.5, 4.5, 7.5, 7.5]
```

The stump splits at 2.5 and predicts corrections of −3 and 3. Half of each correction is added to the corresponding old prediction.

```text
values = [7, 7]
targets = [6, 3]
predictions = [2, 5]
learning_rate = 0.25
Output: [2.25, 5.25]
```

There is only one feature value. Residuals 4 and −2 have mean 1, so each prediction increases by one quarter.

## Constraints

- The three lists have equal length from 0 to 5,000. Every entry in those lists is an integer from `-100000` to `100000`.
- The learning rate is a finite number from zero to one inclusive. Outputs use relative tolerance `1e-6` and absolute tolerance `1e-8`.
