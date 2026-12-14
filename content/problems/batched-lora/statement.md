A model server batches requests that share one linear layer but use different low-rank adaptation (LoRA) weights. The shared layer gives a base prediction. Each adapter projects its own input into a space of its own rank and back to the output width, adding a correction to that prediction.

## Formula

1. Treat the input $\mathbf{x}_i$ as a **row vector**. Use the supplied matrices $\mathbf{W}$, $\mathbf{A}_i$ and $\mathbf{B}_i$ in their given orientations. The effective weight correction uses the matrix product $\mathbf{A}_i\mathbf{B}_i$.
2. For each zero-based row index $i$, compute the following projection with $s_i$ equal to `scales[i]`.

$$
\mathbf{y}_i = \mathbf{x}_i\mathbf{W}
  + s_i \bigl(\mathbf{x}_i\mathbf{A}_i\bigr)\mathbf{B}_i.
$$

Apply the scale once to the correction alone. It already includes any rank normalisation. A zero scale leaves the base prediction unchanged and a negative scale reverses the direction of the correction.

The inner dimensions `rank_i` may vary across rows. Computing the two adapter projections in sequence lets you avoid building a full weight matrix per request. There is no bias or activation.

## Input

- `x` — Batch of input row vectors, shape `(batch, width)`.
- `weights` — Shared projection matrix, shape `(width, outputs)`.
- `a` — One down-projection per row. Matrix `a[i]` has shape `(width, rank_i)`.
- `b` — One up-projection per row. Matrix `b[i]` has shape `(rank_i, outputs)`.
- `scales` — One final adapter multiplier per row, in batch order.

## Output

Return a list of numeric rows of shape `(batch, outputs)` in input order. Keep both dimensions when either has size one.

## Examples

### Example 1

**Input**

```json
{"x": [[2, -1], [1, 3]], "weights": [[1, 2], [-1, 0]], "a": [[[1], [1]], [[2], [-1]]], "b": [[[2, -4]], [[1, 2]]], "scales": [0.5, 2]}
```

**Output**

```json
[[4.0, 2.0], [-4.0, -2.0]]
```

Row 0 starts at `[3, 4]`. Its down-projection is `[1]`, giving a scaled correction of `[1, -2]`. Row 1 starts at `[-2, 2]` and projects to `[-1]`, adding `[-2, -4]`.

### Example 2

**Input**

```json
{"x": [[3, 1]], "weights": [[0, 2, 1], [1, -1, 0]], "a": [[[1, 2], [-1, 1]]], "b": [[[2, 0, 1], [-1, 1, 2]]], "scales": [0.25]}
```

**Output**

```json
[[0.25, 6.75, 7.0]]
```

The base is `[1, 5, 3]`. The adapter maps `[3, 1]` to `[2, 7]` and then to `[-3, 7, 16]`. Multiply that correction by one quarter before adding it.

## Constraints

- `1 <= batch, width, outputs <= 32`. Each `rank_i` is between 1 and the smaller of `width` and `outputs`, inclusive. All matrices are rectangular.
- `a`, `b` and `scales` each have length `batch`. All entries and scales are finite real numbers between `-100` and `100`.
- Use floating-point arithmetic without rounding. Answers use relative tolerance `1e-6` and absolute tolerance `1e-8`.
