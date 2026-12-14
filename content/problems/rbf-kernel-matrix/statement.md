A kernel predictor compares each incoming point with each stored point. Build the rectangular matrix of Gaussian radial basis function similarities.

## Formula

For each row $\mathbf x$ of `left` and row $\mathbf z$ of `right`, calculate $\exp(-\gamma\|\mathbf x-\mathbf z\|_2^2)$. The squared distance sums the squared coordinate differences. Use differences directly to preserve small separations between large coordinates. At $\gamma=0$ every pair has similarity one.

Keep both input orders, including duplicates. An empty left list gives `[]`. If only the right list is empty, emit one empty row per left vector.

## Input

- `left` — Vectors indexing the output rows.
- `right` — Vectors indexing the output columns.
- `gamma` — A nonnegative inverse scale for squared distances.

## Output

A matrix with `len(left)` rows and `len(right)` columns, represented by a list of rows.

## Examples

```text
left = [[0], [1]]
right = [[0], [2]]
gamma = 0.5
Output: [[1.0, 0.1353352832366127], [0.6065306597126334, 0.6065306597126334]]
```

The first row compares distances zero and two. The second point lies one unit from either stored point.

```text
left = [[1, 3]]
right = [[4, -8], [2, 9]]
gamma = 0.0
Output: [[1.0, 1.0]]
```

A zero scale makes even distant pairs equally similar.

## Constraints

- Each list holds 0 to 500 vectors. Every vector has the same width, from 1 to 64.
- Coordinates are finite and lie in `[-1e9, 1e9]`. The finite scale `gamma` lies in `[0, 1e4]`.
- Exponentials may underflow to zero. Entries use relative tolerance `1e-6` and absolute tolerance `1e-8`.
