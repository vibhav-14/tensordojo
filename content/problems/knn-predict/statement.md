Classify each query from its nearest labelled training rows. Selecting neighbours and choosing the winning label each have a tie rule.

## Formula

For query $\mathbf x$ and training row $\mathbf x_i$, the squared Euclidean distance is $\|\mathbf x-\mathbf x_i\|_2^2$, the sum of squared coordinate differences. To form $\mathcal N_k(\mathbf x)$, sort rows by increasing distance and break a distance tie by the earlier original training index. Take exactly the first `k` rows. Each selected row casts one vote for its label. Choose the label with the most votes and break a vote tie by the smallest integer label.

## Input

- `train_points` gives the training vectors in their original order.
- `train_labels` gives the integer label of each corresponding row.
- `queries` gives the vectors to classify. They have the same number of coordinates as the training vectors.
- `k` gives the number of voters for each query.

## Output

Return one integer class label per query in the same order. If `queries` is empty, return `[]`.

## Examples

```text
train_points = [[0, 0], [2, 0], [0, 3], [3, 1]]
train_labels = [4, 8, 4, 8]
queries = [[1, 0], [0, 3]]
k = 3
output = [8, 4]
```

For the first query the nearest rows have labels 4, 8 and 8. For the second query the nearest rows have labels 4, 4 and 8.

```text
train_points = [[-1], [1], [2]]
train_labels = [9, 2, 4]
queries = [[0], [1.5]]
k = 2
output = [2, 2]
```

The two nearest rows to the first query have labels 9 and 2, so label 2 wins the vote tie. For the second query, labels 2 and 4 tie and label 2 wins again.

## Constraints

- There are 1 to 2,000 training rows, with 1 to 64 coordinates per row.
- There are 0 to 100 queries. Every coordinate is finite and has absolute value at most `1e6`.
- `train_labels` has the same length as `train_points`. Each label is an integer in `[-1000000, 1000000]`.
- `1 <= k <= len(train_points)`. Duplicate training vectors count as separate votes when selected.
