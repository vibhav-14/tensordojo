Build the polynomial feature rows for a one-dimensional input. A linear model can use these rows to fit a curve in the original input.

## Formula

For one value $x_i$, the basis feature vector is $\boldsymbol{\phi}(x_i)=(1,x_i,x_i^2,\ldots,x_i^d)^\top$, where $d$ is `degree`. Read the vector as one row in the output.

## Input

- `x` is a list of input values, one per sample.
- `degree` is the largest power to include.

## Output

Return one row per input in the original order. Each row contains `degree + 1` entries in ascending order of exponent. The degree-zero column is one, including when the input value is zero.

## Examples

```text
x = [-2, 0, 3], degree = 2
Output: [[1.0, -2.0, 4.0], [1.0, 0.0, 0.0], [1.0, 3.0, 9.0]]
```

Each row has the constant term, the original input and its square.

```text
x = [3.5, -2, 0], degree = 0
Output: [[1.0], [1.0], [1.0]]
```

Degree zero keeps only the constant column.

## Constraints

- `x` has at most 1,000 entries, each finite and between -10 and 10 inclusive. Empty input returns `[]`.
- `degree` is an integer from 0 through 10.
- The relative and absolute tolerances are `1e-6` and `1e-8` respectively.
