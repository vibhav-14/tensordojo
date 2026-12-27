How do you find unusual accounts without any examples of bad ones? An isolation forest splits the data at random values again and again. A point far from the others is soon alone in its part, while a point in a crowd needs many splits. So a short path through the trees means an outlier. LinkedIn published its version of the method, which runs on large clusters.

Score new points with trees that are already trained.

## Formula

A leaf can still hold several training points. The extra splits that would separate $n$ points are estimated by

$$c(n) = 2\,(\ln(n - 1) + \gamma) - \frac{2(n - 1)}{n} \quad \text{for } n \ge 2, \qquad c(0) = c(1) = 0$$

with Euler's constant $\gamma \approx 0.5772156649$. With $\bar h$ the mean path length of a point over all trees, and $S$ = `num_samples`, the score is

$$\text{score} = 2^{-\bar h / c(S)}$$

A score near 1 is an outlier. A point with an average path gets 0.5.

## Input

- `trees`: a list of nested dictionaries.
  - A split is `{"feature": f, "value": v, "left": ..., "right": ...}`, where `left` and `right` are trees.
  - A leaf is `{"size": n}`, where `n` is the number of training points that ended there.
- `points`: the points to score. `point[f]` is feature `f`.
- `num_samples`: the number of training points used for each tree.

## Output

A list with the score of each point.

## Rules

1. At a split, go left if the feature is **less than** the value, and right otherwise.
2. The path length in one tree is the number of splits passed plus $c(n)$ for the leaf reached.
3. Average the path lengths over the trees first, then compute the score.

## Examples

```text
trees = [{"feature": 0, "value": 5, "left": {"size": 7}, "right": {"size": 1}}]
points = [[3], [9]]
num_samples = 8
Output: [0.429080778118934, 0.8103545144490715]
```

The first point goes left: 1 split plus $c(7) \approx 3.024$ gives 4.024. With $c(8) \approx 3.296$ the score is $2^{-4.024 / 3.296} \approx 0.429$. The second point is alone after a single split, so its score is much higher.

```text
trees = [{"feature": 0, "value": 5, "left": {"feature": 1, "value": 2, "left": {"size": 1}, "right": {"size": 6}}, "right": {"size": 1}}, {"feature": 1, "value": 7, "left": {"size": 7}, "right": {"size": 1}}]
points = [[1, 4], [9, 8]]
num_samples = 8
Output: [0.39934908161982197, 0.8103545144490715]
```

In the first tree the point $(1, 4)$ passes 2 splits and reaches a leaf of 6: $2 + c(6) \approx 4.707$. In the second it passes 1 split and reaches a leaf of 7: about 4.024. The mean is 4.365.

## Constraints

- 1 to 100 trees with at most 20 splits on any path, and up to 500 points.
- `num_samples` is at least 2.
- A leaf may have size 0. Every feature number used in a tree exists in every point.
- Answers are compared with a relative tolerance of $10^{-6}$.

## Source

LinkedIn · [`IsolationForestModel.scala`](https://github.com/linkedin/isolation-forest/blob/171eaf5ef5d08b294174c47f308010ba32464e72/isolation-forest/src/main/scala/com/linkedin/relevance/isolationforest/IsolationForestModel.scala#L128) and [`Utils.scala`](https://github.com/linkedin/isolation-forest/blob/171eaf5ef5d08b294174c47f308010ba32464e72/isolation-forest/src/main/scala/com/linkedin/relevance/isolationforest/core/Utils.scala#L85) in isolation-forest · [BSD 2-Clause License](https://github.com/linkedin/isolation-forest/blob/171eaf5ef5d08b294174c47f308010ba32464e72/LICENSE)

Copyright 2019 LinkedIn Corporation. All Rights Reserved. TensorDojo writes the trees as plain dictionaries, scores a list of points without Spark and calculates in double precision. The statement, examples and tests are new. The method comes from [Isolation Forest](https://doi.org/10.1109/ICDM.2008.17) by Fei Tony Liu, Kai Ming Ting and Zhi-Hua Zhou.
