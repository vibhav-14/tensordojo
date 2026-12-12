A model stores its weights as signed bytes and a scale for each output channel. Recover the approximate weights and measure the distortion in each channel.

## Formula

1. Treat each row as a separate channel. For its weights $x_j$, let $a=\max_j |x_j|$. Use scale $s=a/127$ if the row contains a nonzero value. For an all-zero row use $s=1$.
2. Divide each weight by its row scale and round to the nearest integer. Round exact halfway cases to the even integer, including for negative values. The symmetric code range is `[-127, 127]`, with zero mapped to zero.
3. Use the decimal input values exactly when deciding ties. For example, `Fraction(str(x))` from Python's `fractions` module lets you compute the ratio before calling `round`. The scale guarantees that the rounded codes stay in range.
4. Reconstruct each weight by multiplying its integer code by the row scale. For each row, average the squared differences between original and reconstructed weights over all columns. Keep the unrounded reconstruction for this calculation.

## Input

- `weights` — Weight matrix with one output channel per row.

## Output

Return a dictionary with `codes` as an integer matrix, `reconstructed` as a float matrix of the same shape as `weights`, and `mse` as one float per channel in row order.

## Examples

### Example 1

**Input**

```json
{"weights": [[254, 3, -5, 0], [-127, 9, 11, -4]]}
```

**Output**

```json
{"codes": [[127, 2, -2, 0], [-127, 9, 11, -4]], "reconstructed": [[254.0, 4.0, -4.0, 0.0], [-127.0, 9.0, 11.0, -4.0]], "mse": [0.5, 0.0]}
```

The first scale is 2. The ratios 1.5 and -2.5 round to 2 and -2, so two entries each incur a squared error of 1. The second scale is 1 and the second row reconstructs exactly.

### Example 2

**Input**

```json
{"weights": [[0, 0, 0], [12.7, 0.25, -0.15]]}
```

**Output**

```json
{"codes": [[0, 0, 0], [127, 2, -2]], "reconstructed": [[0.0, 0.0, 0.0], [12.7, 0.2, -0.2]], "mse": [0.0, 0.0016666666666666668]}
```

The zero row gives only zero codes. The second row uses scale 0.1, so the two remaining ratios are 2.5 and -1.5. Both round to even integers, giving two squared errors of 0.0025.

## Constraints

- The matrix has 1 to 64 rows and 1 to 128 columns. Every row has the same length.
- Each weight lies in `[-10000, 10000]` with at most six decimal places.
- Codes must match exactly. Float outputs use relative tolerance `1e-6` and absolute tolerance `1e-8`.
