K-means assigns every sample to exactly one cluster. A **mixture of Gaussians** is a probabilistic extension of this approach, which models the beliefs over cluster assignments: we believe that each sample was made by first drawing a cluster $k$ with probability $\pi_k$, and then drawing $x$ from a Gaussian with mean $\mu_k$ and variance $\sigma_k^2$.

The EM algorithm fits such a mixture to data. It repeats two steps and is sure to converge, although it might get stuck in local minima.

## Formula

With the density of cluster $k$

$$p(x|z=k) = \frac{1}{\sqrt{2 \pi \sigma_k^2}}\, e^{-(x - \mu_k)^2 / 2\sigma_k^2}$$

1. **E-step:** compute the posterior over the clusters, also referred to as the *responsibilities*:

   $$r_{nk} = \frac{\pi_k\, p(x_n|z_n=k)}{\sum_j \pi_j\, p(x_n|z_n=j)}$$

2. **M-step:** maximise the likelihood of the data according to the current posterior. With $N_k = \sum_n r_{nk}$ and $N$ the number of all samples:

   $$\mu_k = \frac{1}{N_k} \sum_n r_{nk}\, x_n \qquad \sigma_k^2 = \frac{1}{N_k} \sum_n r_{nk}\, (x_n - \mu_k)^2 \qquad \pi_k = \frac{N_k}{N}$$

The loss is the negative log-likelihood of the data:

$$\mathcal C = - \sum_n \log \sum_k \pi_k\, p(x_n|z_n=k)$$

## Input

- `x`: the data.
- `mu`, `sigma_2`, `pi`: the initial mean, variance and prior of each cluster.
- `num_steps`: how many times to do the E-step and then the M-step.

## Output

A dictionary with the final `mu`, `sigma_2` and `pi`, and the `loss` of these final values.

## Rules

1. The M-step uses the **new** means to compute the variances.
2. Some samples are so far from every cluster that all their densities round to 0. Work with logarithms, so that they still get responsibilities and a finite loss.

## Examples

```text
x = [0, 1, 9, 10]
mu = [0, 10]
sigma_2 = [1, 1]
pi = [0.5, 0.5]
num_steps = 1
Output: {"mu": [0.5, 9.5], "sigma_2": [0.25000000000000017, 0.25000000000000017], "pi": [0.5, 0.5], "loss": 5.675754132818691}
```

The clusters are far apart, so each gets two samples: means 0.5 and 9.5, and a variance of $0.5^2 = 0.25$.

```text
x = [1, 2]
mu = [1, 3]
sigma_2 = [1, 4]
pi = [0.25, 0.75]
num_steps = 0
Output: {"mu": [1.0, 3.0], "sigma_2": [1.0, 4.0], "pi": [0.25, 0.75], "loss": 3.3058063591252997}
```

With no steps the parameters stay as they are, and only the loss is computed.

## Constraints

- 1 to 2,000 samples, 1 to 20 clusters and up to 100 steps.
- Initial variances and priors are positive. In every test, all variances stay above $10^{-6}$ and all priors above $10^{-9}$.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google DeepMind · [Introduction to Unsupervised Learning](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/colabs/summer_schools/intro_to_unsupervised_learning.ipynb) · [Apache License 2.0](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/LICENSE)

Copyright 2021 DeepMind Technologies Limited. The explanation, formulas and steps come from the notebook, from its functions `e_step_gaussian_mixture`, `m_step_gaussian_mixture` and `loss_gaussian_mixture`. Rule 2 is TensorDojo's: the notebook's code divides by zero for such samples. The examples and tests are new.
