A courier service is revising its proposed depot locations. Group delivery addresses around the current depots, then move each depot to the mean of its group. Perform exactly one iteration.

## Formula

1. For each point $\mathbf{x}$ choose the initial centroid $\boldsymbol{\mu}_k$ minimising $\sum_j(x_j-\mu_{kj})^2$. Break ties by the smallest input index, starting at zero.
2. After assigning **every** point, replace each nonempty cluster centre with the arithmetic mean of its members, coordinate by coordinate. Count duplicates separately and keep fractional coordinates.
3. Keep the original coordinates of an empty centre. If there are no points, keep all centres. Return the assignments from step one without assigning again.

## Input

- `points` — Observations, one coordinate vector per row.
- `centres` — Initial centroids in cluster index order.

## Output

A dictionary with `labels` (one zero-based integer per observation) and `centres` (one updated vector per original centre, in original order).

## Examples

```text
points = [[1, 4], [2, 2], [9, 7]]
centres = [[0, 3], [8, 8]]
Output: {"labels": [0, 0, 1], "centres": [[1.5, 3.0], [9.0, 7.0]]}
```

The first two addresses share centre 0, so it moves to their midpoint.

```text
points = [[0], [4], [8]]
centres = [[0], [8]]
Output: {"labels": [0, 0, 1], "centres": [[2.0], [8.0]]}
```

The middle address is equally close to both centres and joins the earlier one.

## Constraints

- There are 0 to 500 points and 1 to 32 centres, each with the same 1 to 16 coordinates.
- Every coordinate is an integer of magnitude at most $10^6$.
- Numeric answers use relative tolerance `1e-6` and absolute tolerance `1e-8`.
