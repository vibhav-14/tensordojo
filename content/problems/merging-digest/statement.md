The 99th percentile of the response time is a common way to judge a service. Computing it exactly means keeping every measurement, and percentiles from different machines cannot simply be averaged. A t-digest keeps a short list of groups instead, each with a mean and a weight. Groups in the middle may be large, but groups at the ends stay small, so extreme percentiles remain accurate. Stripe's Veneur, a program that collects measurements from many servers, uses this structure.

Build a digest from batches of values and estimate some quantiles.

## Formula

For compression $\delta$, a quantile $q$ has the index

$$k(q) = \delta \left( \frac{\arcsin(2q - 1)}{\pi} + \frac{1}{2} \right)$$

It runs from 0 to $\delta$, fast near both ends and slowly in the middle. Groups are joined only while the result covers at most 1 on this scale.

## Input

- `batches`: lists of values, in order of arrival.
- `compression`: $\delta$.
- `quantiles`: the quantiles to estimate.

## Output

A dictionary:

- `centroids`: the groups after the last batch, from the smallest mean to the largest, each as `[mean, weight]`.
- `quantiles`: one estimate per entry of `quantiles`, in the same order.

## Rules

**Merge a batch.** Skip empty batches. For any other:

1. Treat each new value as a group of weight 1. Put the new and the old groups in one list, sorted by mean. If a new and an old group have the same mean, the new one comes first. Old groups with the same mean keep their order.
2. Let $N$ be the total weight, including this batch. Go through the list and build a new list of groups. Keep $D$, the weight handled so far, and $s$, the index where the current group started.
3. For the next group with weight $w$, compute $k((D + w) / N) - s$. If this is **more than 1**, or if the new list is empty, start a new group with this mean and weight and set $s = k(D / N)$. Otherwise join it to the current group: the weights add up, and the mean becomes the weighted mean of the two.
4. Add $w$ to $D$ and continue.

**Estimate a quantile $q$.** Each group is spread evenly between two edges. The edge between two neighbouring groups is half way between their means. The first edge is the smallest value ever seen, and the last edge is the largest.

5. The target is $t = qN$. Find the first group for which $t \le B + w$, where $B$ is the weight of all groups before it.
6. The estimate lies the fraction $(t - B) / w$ of the way from the group's lower edge to its upper edge.

## Examples

```text
batches = [[1, 2, 3, 4, 5, 6]]
compression = 3
quantiles = [0.5, 0.9]
Output: {"centroids": [[1, 1], [2.5, 2], [4.5, 2], [6, 1]], "quantiles": [3.5, 5.550000000000001]}
```

The indexes $k(i/6)$ for $i = 0, \dots, 6$ are about 0, 0.80, 1.18, 1.5, 1.82, 2.20 and 3. The value 1 starts a group at $s = 0$. For 2 the difference is 1.18, so it starts a new group at $s = 0.80$. For 3 it is $1.5 - 0.80$, so 3 joins 2. For 4 it is $1.82 - 0.80 > 1$, a new group, and so on. For $q = 0.5$ the target is 3, the end of the second group, whose upper edge is $(2.5 + 4.5) / 2 = 3.5$.

```text
batches = [[1, 2, 3], [4, 20]]
compression = 3
quantiles = [0.5]
Output: {"centroids": [[1, 1], [2.5, 2], [4, 1], [20, 1]], "quantiles": [2.875]}
```

After the first batch each value is its own group. The second batch adds 4 and 20, and the merge joins 2 and 3. For $q = 0.5$ the target is 2.5, three quarters of the way through the second group, which reaches from 1.75 to 3.25.

## Constraints

- 1 to 50 batches with up to 2,000 values in total, and at least one value.
- `compression` is from 1 to 1,000. `quantiles` are from 0 to 1, and the list may be empty.
- Weights are whole numbers. Answers are compared with a relative tolerance of $10^{-6}$.
- No comparison in the tests is close enough for rounding to matter.

## Source

Stripe · [`merging_digest.go` in Veneur](https://github.com/stripe/veneur/blob/0db558ae5941fd953166648123faf5949f74688b/tdigest/merging_digest.go) · [MIT License](https://github.com/stripe/veneur/blob/0db558ae5941fd953166648123faf5949f74688b/LICENSE)

Copyright (c) 2011- Stripe, Inc. TensorDojo merges after every batch, where the original merges when a buffer is full, gives every value a weight of 1, builds a new list instead of reusing the old one in place, and turns the class into one function. The statement, examples and tests are new. The data structure comes from [Computing Extremely Accurate Quantiles Using t-Digests](https://arxiv.org/abs/1902.04023) by Ted Dunning and Otmar Ertl.
