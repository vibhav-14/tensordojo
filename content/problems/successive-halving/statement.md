You can afford short runs of many training configurations but long runs of only a few. Reconstruct which candidates survive each cut in a search for low validation loss.

## Formula

1. Start with all hyperparameter configurations $\boldsymbol{\lambda}_i$. Their IDs are zero-based row indices. Process columns left to right, starting at zero.
2. At each checkpoint rank only remaining configurations by their current validation losses $\hat R_{\text{val}}(\boldsymbol{\lambda}_i)$, smallest first. Break equal losses by smaller **original** ID, independent of previous ordering.
3. From $m$ candidates retain the first $\lceil m/\text{factor}\rceil$, rounding **up**. Record these IDs in rank order after the cut. Eliminated candidates never return.
4. Stop after recording a single survivor or exhausting the columns, whichever comes first. With one initial row and at least one column record `[[0]]`. Without rows or columns return `[]`.

## Input

- `losses` — One learning curve per configuration. Each column is a successive checkpoint.
- `factor` — Reduction factor for the surviving pool.

## Output

A list of survivor lists, one per evaluated checkpoint, ordered by increasing loss then original ID.

## Examples

```text
losses = [[5, 0], [2, 3], [1, 3], [6, 1]]
factor = 2
Output: [[2, 1], [1]]
```

The first checkpoint keeps IDs 2 and 1. The next losses tie, so ID 1 wins.

```text
losses = [[4], [2], [3]]
factor = 2
Output: [[1, 2]]
```

One column permits just one cut. Rounding up keeps two candidates.

## Constraints

- The rectangular input has 0 to 5,000 rows and 0 to 50 columns. Entries are finite with magnitude at most $10^{9}$. The factor is an integer from 2 to 10.
- Numeric answers use relative tolerance `1e-6` and absolute tolerance `1e-8`.
