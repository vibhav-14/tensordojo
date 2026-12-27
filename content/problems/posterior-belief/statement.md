We observe a data point $x$, which could have come from either of two data sources. Source 1 generates similar samples with probability $p(x|z=1)=0.3$, source 2 rarely ever produces $x$ with that value, $p(x|z=2)=0.01$. However, source 2 is much more active than source 1, it produces 100x more data. What should be our posterior belief about how our data point was generated? What is the likelihood of our data point?

Write a function that answers this for any number of sources.

## Formula

Before seeing $x$, our **prior** belief $\pi_k$ in source $k$ is its share of all the data. After seeing $x$, Bayes' theorem gives the **posterior** belief

$$P(z=k|x) = \frac{\pi_k\, p(x|z=k)}{\sum_j \pi_j\, p(x|z=j)}$$

The denominator is the likelihood of the data point, $p(x)$. It makes sure that the posterior belief sums to 1.

## Input

- `activity`: how much data each source produces. The numbers need not sum to 1.
- `likelihoods`: $p(x|z=k)$ for each source, in the same order.

## Output

A dictionary with

- `posterior`: the belief in each source, in the same order.
- `likelihood`: $p(x)$.

## Examples

```text
activity = [1, 100]
likelihoods = [0.3, 0.01]
Output: {"posterior": [0.23076923076923075, 0.7692307692307692], "likelihood": 0.012871287128712872}
```

The prior is $(1/101, 100/101)$. Source 2 explains this sample badly, but it is so active that it is still the better guess, with a belief of about 77%.

```text
activity = [5, 5, 5]
likelihoods = [0.2, 0.6, 0]
Output: {"posterior": [0.25, 0.75, 0.0], "likelihood": 0.26666666666666666}
```

All three sources are equally active, so only the likelihoods matter. The last source can never produce this sample.

## Constraints

- 1 to 1,000 sources. Activities are positive and at most $10^9$.
- Likelihoods are between 0 and 1, and at least one is positive. Positive likelihoods are at least $10^{-12}$.
- Answers are compared with a relative tolerance of $10^{-6}$.

## Source

Google DeepMind · [Introduction to Unsupervised Learning](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/colabs/summer_schools/intro_to_unsupervised_learning.ipynb) · [Apache License 2.0](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/LICENSE)

Copyright 2021 DeepMind Technologies Limited. The question and the numbers of the first example are DeepMind's own, from a task in the notebook. TensorDojo extended it from two sources to any number. The other examples and the tests are new. The notebook's printed solution gives the likelihood as about .13; the exact value is 1.3/101, about 0.0129.
