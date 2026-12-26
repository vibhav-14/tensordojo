A gradient-boosting model adds one small tree at a time, and each tree normally looks at every row. Rows that the model already predicts well have tiny gradients and teach the next tree little. Microsoft's LightGBM can keep every row with a large gradient and only a random sample of the rest. The sampled rows then count for more, so that the totals stay about right.

Choose the rows for one round.

## Formula

Row $i$ has the score $|g_i h_i|$. The threshold is the `top_k`-th largest score. With $n$ rows, a sampled row gets the weight

$$\frac{n - \text{top\_k}}{\text{other\_k}}$$

## Input

- `gradients`: the gradient $g_i$ of each row.
- `hessians`: the second derivative $h_i$ of each row.
- `top_k`: how many rows with the largest scores to keep.
- `other_k`: how many of the other rows to sample.
- `draws`: one random number per row.

## Output

A dictionary with two lists of the same length:

- `rows`: the kept row numbers, counted from 0, in increasing order.
- `weights`: the weight of each kept row.

## Rules

Go through the rows once, in order. For row $i$:

1. If its score is **at least** the threshold, it is a large row. Keep it with weight 1. With equal scores there can be more than `top_k` large rows.
2. Otherwise it is a small row:
   - $\text{needed}$ is `other_k` minus the small rows kept so far.
   - $\text{remaining} = (n - i) - (\text{top\_k} - \text{large rows kept so far})$. This estimates how many small rows are left, counting this one.
   - Keep the row if `draws[i]` is less than $\text{needed} / \text{remaining}$. Its weight is the one in the formula above.

## Examples

```text
gradients = [4.0, -1.0, 0.5, -3.0]
hessians = [1.0, 1.0, 1.0, 1.0]
top_k = 2
other_k = 1
draws = [0.9, 0.7, 0.2, 0.1]
Output: {"rows": [0, 2, 3], "weights": [1.0, 2.0, 1.0]}
```

The threshold is 3, so rows 0 and 3 are large. Row 1 has a chance of $1/2$ and its draw of 0.7 is too high. Row 2 is then the only small row left, so its chance is $1/1$. It stands for both small rows, so its weight is $(4-2)/1 = 2$.

```text
gradients = [1.0, -1.0, 1.0, 0.5]
hessians = [1.0, 1.0, 1.0, 1.0]
top_k = 1
other_k = 1
draws = [0.0, 0.0, 0.0, 0.4]
Output: {"rows": [0, 1, 2], "weights": [1.0, 1.0, 1.0]}
```

Three rows share the largest score, so all three are kept. For row 3, $\text{remaining} = (4-3) - (1-3) = 3$. Its chance is $1/3$, and 0.4 is too high.

## Constraints

- There are 2 to 5,000 rows, and the three lists have the same length.
- `top_k` and `other_k` are at least 1, and `top_k + other_k` is at most $n$.
- Hessians are from 0 to 10, gradients from -1,000 to 1,000, and draws from 0 up to but not including 1.
- Row numbers must match exactly. Weights are compared with a relative tolerance of $10^{-6}$.

## Source

Microsoft · [`goss.hpp` in LightGBM](https://github.com/microsoft/LightGBM/blob/9ec6449d4947d7e010ced668447a0f642545d523/src/boosting/goss.hpp) · [MIT License](https://github.com/microsoft/LightGBM/blob/9ec6449d4947d7e010ced668447a0f642545d523/LICENSE)

Copyright (c) Microsoft Corporation. Copyright (c) The LightGBM developers. TensorDojo takes row counts in place of rates and a given random number for each row, returns weights in place of scaling the gradients and hessians, leaves out the first rounds, in which LightGBM uses every row, and covers one output and one thread. The statement, examples and tests are new.
