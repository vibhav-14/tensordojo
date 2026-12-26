A language model predicts the next token from a fixed list of tokens. Amazon's Chronos models use the same idea to forecast numbers such as sales or temperatures. Their first version divides a series by its average size, so that large and small series look alike, and then replaces every value with the number of the bin it falls into. The model reads and writes those bin numbers like words.

Turn one series into tokens.

## Formula

The scale is the mean absolute value of the $m$ values that are not missing:

$$\text{scale} = \frac{1}{m} \sum |x_i|$$

There are $C = \text{n\_tokens} - 3$ bins. Their centres are evenly spaced, and the first and last are `low` and `high`:

$$c_k = \text{low} + k \cdot \frac{\text{high} - \text{low}}{C - 1}, \qquad k = 0, \dots, C - 1$$

## Input

- `values`: the series. A missing value is `None`, shown as `null`.
- `low`, `high`: the first and last bin centres.
- `n_tokens`: the number of token IDs.

## Output

A dictionary:

- `tokens`: a list with one token ID per value.
- `scale`: the scale.

## Rules

1. If every value is missing, or every known value is 0, the scale is 1.
2. Divide each known value by the scale.
3. Find the bin whose centre is closest to the result. Exactly half way between two centres, take the higher one. Values beyond `low` or `high` fall into the first or last bin.
4. The token of bin $k$ is $k + 3$.
5. The token of a missing value is 0. IDs 1 and 2 are not used here.

## Examples

```text
values = [2, -2, 6, null, -6]
low = -4
high = 4
n_tokens = 12
Output: {"tokens": [8, 7, 9, 0, 6], "scale": 4.0}
```

The scale is $(2 + 2 + 6 + 6) / 4 = 4$, and the nine centres are $-4, -3, \dots, 4$. The value 2 becomes 0.5, half way between the centres 0 and 1, so it goes to 1, which is bin 5 and token 8. The value -2 becomes -0.5 and goes up to 0, bin 4 and token 7.

```text
values = [1, 2, 3, 4, 40]
low = -2
high = 2
n_tokens = 8
Output: {"tokens": [5, 5, 5, 5, 7], "scale": 10.0}
```

One large value pulls the scale up to 10. The first four values become 0.1 to 0.4, all closest to the centre 0. The last becomes 4, which is beyond `high`, so it gets the last bin.

## Constraints

- 1 to 1,000 values, with absolute values up to $10^9$.
- `low` < `high`. `n_tokens` is an integer from 5 to 10,000.
- Tokens must match exactly. The scale is compared with a relative tolerance of $10^{-6}$. Apart from exact halves like those in the first example, no scaled value is close enough to a bin edge for rounding to matter.

## Source

Amazon · [`MeanScaleUniformBins` in Chronos](https://github.com/amazon-science/chronos-forecasting/blob/21338bbc48a944d85c7b36bb2a106775d4001716/src/chronos/chronos.py#L154) · [Apache License 2.0](https://github.com/amazon-science/chronos-forecasting/blob/21338bbc48a944d85c7b36bb2a106775d4001716/LICENSE)

Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. TensorDojo takes one series instead of a batch, uses two special tokens with 0 as the padding token, does not cut long series or add an end token, and calculates in double precision. The statement, examples and tests are new.
