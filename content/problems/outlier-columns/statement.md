A quick look at a few basic statistics can reveal which columns of a dataset contain blatant outliers, which you can then decide to keep in or delete from the dataset. A column might contain outliers when both of these are true:

- the standard deviation is almost as high as the mean;
- the delta between 75% and max is much higher than the delta between min and 25%.

Write a function that applies this test to every column.

## Formula

For one column, let $\bar x$ be the mean, $s$ the **sample** standard deviation, and $q_{25}$ and $q_{75}$ the 25th and 75th percentiles. The column is flagged when

$$s \ge a\, |\bar x| \qquad\text{and}\qquad \max - q_{75} > b\, (q_{25} - \min)$$

where $a$ is `spread_ratio` and $b$ is `tail_ratio`. With $n$ values,

$$s = \sqrt{\frac{1}{n-1} \sum_{i=1}^n (x_i - \bar x)^2}$$

Percentiles interpolate: sort the column and count positions from 0. The $p$-th percentile is at position $\frac{p}{100}(n-1)$. Between two values, take the point that far along the line between them.

## Input

- `rows`: the dataset, one row per example and one column per feature.
- `spread_ratio`: $a$, what "almost as high" means.
- `tail_ratio`: $b$, what "much higher" means.

## Output

A list with one boolean per column.

## Examples

```text
rows = [[1, 5], [2, 6], [3, 7], [4, 8], [90, 9]]
spread_ratio = 0.8
tail_ratio = 3
Output: [True, False]
```

The first column has mean 20 and standard deviation 39.1, and its tails are $90 - 4 = 86$ and $2 - 1 = 1$. In the second column both tails have length 1.

```text
rows = [[100, -40], [101, 8], [102, 9], [103, 10], [110, 11]]
spread_ratio = 0.8
tail_ratio = 3
Output: [False, False]
```

The first column has a long upper tail, but its values are large, so the standard deviation of about 4 is small next to the mean. In the second column the unusual value is at the lower end, which this test does not look for.

## Constraints

- 2 to 5,000 rows and 1 to 20 columns. Values are at most $10^9$ in size and can be negative.
- Both ratios are between 0.1 and 100.
- In every test, the two sides of each comparison are either both exactly 0 or clearly different.

## Source

Google Machine Learning Education · [Numerical data: Statistics on a dataset](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/ml/cc/exercises/numerical_data_stats.ipynb) · [Apache License 2.0](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/LICENSE)

Copyright 2023 Google LLC. The two signs of outliers and most of the introduction are Google's, from the task "Identify possible outliers" and its solution. Google reads them off a table by eye. TensorDojo turned "almost" and "much" into the two ratios. The examples and tests are new.
