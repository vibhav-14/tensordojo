Build deterministic stratified validation folds for a classification dataset. Stratification spreads each class across the folds as evenly as its count allows. Returning indices lets callers select the original rows and their targets together.

## Input

- `labels` is a one-dimensional list of class labels in dataset order. All labels are integers or all are strings.
- `k` is the number of validation folds.

## Output

Return exactly `k` lists of zero-based indices. Output fold 0 first and keep indices in increasing order within each fold. For a cross-validation run, the training rows are the complement of that run's validation indices.

Use this assignment rule:

1. Visit classes in the order each label first appears. For each class, visit its indices in input order.
2. Starting with fold 0, assign each visited index to the current fold. Advance to the next fold after every index, wrapping from fold `k - 1` to fold 0.
3. Carry the fold position across class boundaries. Once all indices are assigned, sort each fold by index.

Each index belongs to one fold. Both the total fold sizes and the counts for any one class differ by at most one across folds.

## Examples

### Interleaved labels

```text
labels = [8, 2, 8, 2, 8, 8]
k = 3
Output: [[0, 5], [1, 2], [3, 4]]
```

The indices for label 8 are 0, 2, 4 and 5, assigned to folds 0, 1, 2 and 0 respectively. The indices for label 2 are 1 and 3, assigned to folds 1 and 2. Sorting each fold gives the output shown.

### String labels

```text
labels = ["new", "old", "old", "new", "old"]
k = 2
Output: [[0, 1, 4], [2, 3]]
```

The two indices for "new" go to folds 0 and 1. The three indices for "old" go to folds 0, 1 and 0.

## Constraints

- `k` and `len(labels)` must each be between 1 and 10,000 inclusive.
- If `k == 1`, return one fold containing every index.
- If `k > len(labels)`, folds `len(labels)` through `k - 1` are empty.
- Integer labels must be in the browser's safe integer range, from $-(2^{53}-1)$ to $2^{53}-1$. Use strings for larger identifiers. String labels are case-sensitive.
- When trying a custom case in the browser editor, keep the combined JSON inputs within 64 KiB (65,536 UTF-8 bytes).
- A class may have fewer than `k` examples, so some folds will omit that class.
- Assume rows are suitable for repartitioning. This routine neither shuffles rows nor accounts for groups or time ordering.
- Outputs are integer indices and are compared exactly.
