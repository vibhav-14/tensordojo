A document sorter can do well on common topics while missing a small one entirely. Give every topic equal influence on the final scores.

## Formula

1. Treat each class as positive in turn. Let $h$ count correct predictions of it, $m$ count all predictions of it and $n$ count its true occurrences.
2. Compute precision $h/m$, recall $h/n$ and $F_1=2h/(n+m)$. This is the $F_\beta$ score with $\beta=1$. Set each score with a zero denominator to zero.
3. Take the arithmetic mean of each column over **all** class IDs, including those absent from both lists. Average the individual F1 scores directly.

## Input

- `y_true` — True class IDs.
- `y_pred` — Predicted IDs in the same order.
- `classes` — Number of class IDs, starting at zero.

## Output

One row of [precision, recall, F1] per class in increasing ID order, followed by the three macro averages. The result has classes + 1 rows and three columns.

## Examples

```text
y_true = [0, 0, 1, 0]
y_pred = [0, 1, 1, 0]
classes = 2
Output: [[1.0, 0.6666666666666666, 0.8], [0.5, 1.0, 0.6666666666666666], [0.75, 0.8333333333333333, 0.7333333333333334]]
```

Class 0 has two hits from two predictions and three occurrences. Class 1 has one hit from two predictions and one occurrence.

```text
y_true = [0]
y_pred = [0]
classes = 2
Output: [[1.0, 1.0, 1.0], [0.0, 0.0, 0.0], [0.5, 0.5, 0.5]]
```

The second class contributes three zeros even though no row mentions it.

## Constraints

- The lists have equal length from 0 to 100,000. With 1 to 1,000 classes, each ID lies in `[0, classes - 1]`. Empty lists give zeros throughout.
- Numeric answers use relative tolerance `1e-6` and absolute tolerance `1e-8`.
