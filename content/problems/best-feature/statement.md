You have tried several features by trial and error, and none of them predicts house prices well. Let's rely on statistics instead.

A **correlation** indicates how the raw values of a feature relate to the label:

- `1.0`: perfect positive correlation; when one rises, the other rises.
- `-1.0`: perfect negative correlation; when one rises, the other falls.
- `0.0`: no correlation; the two are not linearly related.

In general, the higher the absolute value of a correlation, the greater its predictive power. For example, a correlation of $-0.8$ implies far more predictive power than a correlation of $-0.2$.

Determine which feature appears to be the best candidate.

## Formula

For feature values $x_i$ and labels $y_i$ with means $\bar x$ and $\bar y$,

$$\rho = \frac{\sum_i (x_i - \bar x)(y_i - \bar y)}{\sqrt{\sum_i (x_i - \bar x)^2}\, \sqrt{\sum_i (y_i - \bar y)^2}}$$

## Input

- `rows`: one row per example and one column per feature.
- `labels`: the label of each example.

## Output

A dictionary with

- `correlations`: the correlation of each feature with the label.
- `best`: the index of the feature with the highest absolute correlation.

## Rules

1. A feature that has the same value in every row predicts nothing. Its correlation is 0.

## Examples

```text
rows = [[1, 9], [5, 7], [2, 6], [6, 2]]
labels = [10, 20, 30, 40]
Output: {"correlations": [0.6507913734559685, -0.9647638212377322], "best": 1}
```

The second feature falls almost steadily while the label rises, so it is the better one, although its correlation is negative.

```text
rows = [[7, 1], [7, 3], [7, 2]]
labels = [1, 2, 3]
Output: {"correlations": [0.0, 0.4999999999999999], "best": 1}
```

The first feature never changes.

## Constraints

- 2 to 5,000 rows and 1 to 20 features. Values are at most $10^6$ in size.
- The labels are not all equal, and at least one feature varies.
- In every test, one feature has a clearly higher absolute correlation than all others.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google Machine Learning Education · [Linear Regression with a Real Dataset](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/ml/cc/exercises/linear_regression_with_a_real_dataset.ipynb) · [Apache License 2.0](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/LICENSE)

Copyright 2020 Google LLC. The task and the explanation of correlations are Google's. Google prints the whole correlation matrix of the California Housing Dataset; TensorDojo asks for the correlations with the label. Rule 1, the examples and the tests are new.
