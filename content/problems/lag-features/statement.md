A shop records the net change in refill orders each hour. To train a one-step forecaster, pair each observed target with selected earlier measurements. Return only the input matrix. A target's own value must stay out of its features.

## Formula

Number the measurements $y_t$ from time zero. A column with lag $j$ contains $y_{t-j}$ for target time $t$.

1. Use each observed target time from the largest requested lag through the last index of `series`, inclusive. Stop at the final observed target even if another row of history could be assembled for a future hour.
2. Keep the order and repetitions in `lags`. Do not include the target time or value in the row.
3. With no lags every observed target has an empty feature row. With no eligible targets return `[]`.

## Input

- `series` — Measurements in chronological order.
- `lags` — Positive time offsets in the requested column order.

## Output

One row per observed target with enough history, in time order.

## Examples

```text
series = [7, 4, 9, 6, 8]
lags = [1, 3]
Output: [[9, 7], [6, 4]]
```

The first target is at index 3. Its inputs come from indices 2 and 0. The target at index 4 uses indices 3 and 1.

```text
series = [5, 2]
lags = [2]
Output: []
```

The earliest eligible index would be 2, just beyond the series.

```text
series = [3, 8]
lags = []
Output: [[], []]
```

Both target times remain and neither row has any columns.

## Constraints

- From 0 to 80 integer measurements, each with magnitude at most $10^9$. A negative value represents a net cancellation.
- From 0 to 8 lags, each an integer from 1 to 100.
- All row lengths, values and ordering must match exactly.
