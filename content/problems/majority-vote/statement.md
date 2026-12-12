Combine the hard predictions of several classifiers. A plurality vote can identify a winner even when no label has more than half of the votes.

## Formula

1. For each query, count one vote from each classifier. Repeated prediction rows are distinct votes.
2. Select the label with the highest count. If several labels share that count, choose the smallest integer among them.
3. With no classifiers or no queries, return `[]`.

## Input

- `predictions` — One row per classifier and one column per query.

## Output

A list with one winning integer label per query in the original column order.

## Examples

```text
predictions = [[8, 3], [5, 2], [8, 7]]
Output: [8, 2]
```

The first column gives two votes to 8. In the second column every label occurs once, so the smallest wins.

```text
predictions = [[7, -2], [4, -9]]
Output: [4, -9]
```

Each column is a tie. Compare the labels numerically, including negative labels.

## Constraints

- There are 0 to 500 classifiers. Every row has the same length, from 0 to 1,000 queries.
- Labels are integers between `-1000000` and `1000000`. The judge compares integer labels exactly.
