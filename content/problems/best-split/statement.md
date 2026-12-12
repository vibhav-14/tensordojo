Choose a single numerical threshold for a classification tree. A useful split leaves groups with less label mixing than the original node.

## Formula

1. Try every midpoint between consecutive **distinct** feature values in sorted order. Send values at or below the midpoint left and the rest right. Keep all copies of each value together.
2. For class proportions $p_k$ within a node, its Gini impurity is $G=1-\sum_k p_k^2$. Multiply each child impurity by its fraction of the parent rows. The gain is the parent impurity minus the sum of those weighted impurities.
3. Pick the largest gain, even when it is zero. Break exact ties by the smaller midpoint. Compare gains as exact fractions, for example with integer class counts and `fractions.Fraction`.
4. When every feature value is identical there is no candidate. Return `{}` in this case.

## Input

- `values` — A numerical feature value for each training row.
- `labels` — The integer class labels in matching row order.

## Output

A dictionary with `threshold` and `gain` for a valid split, or an empty dictionary when no split exists.

## Examples

```text
values = [1, 2, 4, 6, 8, 9]
labels = [0, 0, 1, 0, 1, 1]
Output: {"threshold": 3.0, "gain": 0.25}
```

The parent impurity is one half. Thresholds 3 and 7 both leave weighted impurity one quarter. Choose 3.

```text
values = [6, 6]
labels = [3, 7]
Output: {}
```

The single feature value cannot separate the two classes.

## Constraints

- Both lists have the same length, from 1 to 5,000. Feature values and labels are integers in `[-100000, 100000]`.
- Numeric outputs use relative tolerance `1e-6` and absolute tolerance `1e-8`.
