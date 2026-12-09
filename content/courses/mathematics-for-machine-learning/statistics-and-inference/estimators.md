---
slug: estimators
title: "Estimators and sampling distributions"
summary: "Treat a statistic as a random variable with a sampling distribution, judge estimators by bias, variance, mean squared error and consistency, and see exactly why the sample variance divides by n minus one."
estimated_minutes: 22
prerequisites: [descriptive-statistics, limit-theorems]
notation: [estimator-hat, estimator-bias, estimator-mse, standard-error, sample-mean, sample-variance]
---

A dataset is one draw from a process that could have produced a different dataset. Your mean, your accuracy and your fitted weights would all have come out a little differently. Statistics is the study of how much, and of how to build summaries that are reliably close to the truth. This lesson sets up the vocabulary the rest of the module uses.

Two terms from probability are used throughout, recalled briefly. A **random variable** is a quantity whose value depends on chance. Its **expectation** $\mathbb{E}[\cdot]$ is its long-run average over many repetitions, and its **variance** $\operatorname{Var}$ is the expected squared distance from that average. Draws are **independent and identically distributed** (i.i.d.) when each comes from the same distribution and none influences another.

## Population, sample, parameter, statistic

The **population** is the process or collection you want to know about; a **parameter** $\theta$ is a fixed number describing it, such as its mean $\mu$ or variance $\sigma^2$. You cannot see the population. You see a **sample** $x_1, \dots, x_n$ drawn from it, and compute a **statistic**, any function of the sample. An **estimator** $\hat{\theta}$ is a statistic designed to be close to $\theta$; the number it gives on one dataset is an **estimate**.

The key move: before the data arrive, $\hat{\theta}$ is a random variable, because the sample is random. Its distribution over all the samples you might have drawn is its **sampling distribution**. The sample mean is the standard example:

$$\bar{x} = \frac{1}{n}\sum_{i=1}^{n} x_i, \qquad \mathbb{E}[\bar{x}] = \mu, \qquad \operatorname{Var}(\bar{x}) = \frac{\sigma^2}{n}.$$

The first equation is linearity of expectation. The second uses independence: variances of independent terms add, and dividing by $n$ divides the variance by $n^2$. The standard deviation of the sampling distribution is called the **standard error**,

$$\operatorname{SE}(\bar{x}) = \frac{\sigma}{\sqrt{n}},$$

estimated in practice by $s / \sqrt{n}$. A simulation shows it. Draw $20{,}000$ samples from a population with $\mu = 50$ and $\sigma = 10$ and record each sample's mean:

| $n$ | observed spread of $\bar{x}$ | $\sigma/\sqrt{n}$ |
|---|---|---|
| 5 | 4.48 | 4.47 |
| 20 | 2.22 | 2.24 |
| 100 | 1.00 | 1.00 |
| 1000 | 0.315 | 0.316 |

The standard error shrinks like $1/\sqrt{n}$: to halve it you need four times the data. For one concrete dataset $4.1, 5.3, 3.8, 6.0, 4.8$ we get $\bar{x} = 4.8$, $s \approx 0.892$ and $\widehat{\operatorname{SE}} = s/\sqrt{5} \approx 0.399$.

```check
question: 'A population has $\sigma = 12$. What is the standard error of the mean of $n = 36$ independent draws?'
answer: "2"
accept: ["2.0"]
explanation: 'Compute $\sigma / \sqrt{n} = 12 / 6 = 2$.'
```

## Bias, variance and mean squared error

Two things can go wrong with an estimator. It can be centred in the wrong place, or it can be too noisy. The **bias** measures the first,

$$\operatorname{Bias}(\hat{\theta}) = \mathbb{E}[\hat{\theta}] - \theta,$$

and the variance $\operatorname{Var}(\hat{\theta})$ the second. An estimator with zero bias is **unbiased**: $\bar{x}$ is unbiased for $\mu$. The **mean squared error** combines them:

$$\operatorname{MSE}(\hat{\theta}) = \mathbb{E}\big[(\hat{\theta} - \theta)^2\big] = \operatorname{Bias}(\hat{\theta})^2 + \operatorname{Var}(\hat{\theta}).$$

To see this, write $\hat{\theta} - \theta = (\hat{\theta} - \mathbb{E}[\hat{\theta}]) + (\mathbb{E}[\hat{\theta}] - \theta)$ and square. The cross term has expectation zero, because $\mathbb{E}[\hat{\theta} - \mathbb{E}[\hat{\theta}]] = 0$ and the second bracket is a constant. What remains is the variance plus the squared bias.

```check
question: 'An estimator has bias $0.5$ and variance $2$. What is its MSE?'
answer: "2.25"
accept: ["9/4", "2.250"]
explanation: 'MSE is squared bias plus variance: $0.5^2 + 2 = 0.25 + 2 = 2.25$. Adding the bias without squaring it is the common slip.'
```

## Why the sample variance divides by $n - 1$

The population variance is the average squared distance from the true mean. A natural estimator averages squared distances from the sample mean instead:

$$\hat{\sigma}^2_n = \frac{1}{n}\sum_{i=1}^n (x_i - \bar{x})^2.$$

This is biased low, and a small exact example shows why. Take a population of three equally likely values, $1, 3, 8$. Its mean is $\mu = 4$ and its variance is $\frac{(1-4)^2 + (3-4)^2 + (8-4)^2}{3} = \frac{26}{3} \approx 8.667$. Draw samples of size $n = 2$ with replacement. There are $9$ equally likely samples, and the pairs $(1, 3)$ and $(3, 1)$ give the divide-by-$n$ variance $\frac{(1-2)^2 + (3-2)^2}{2} = 1$; the pairs with $(1, 8)$ give $12.25$, those with $(3, 8)$ give $6.25$, and the three repeated pairs give $0$. Averaging all nine:

$$\frac{0 + 1 + 1 + 12.25 + 12.25 + 6.25 + 6.25 + 0 + 0}{9} = \frac{39}{9} \approx 4.333.$$

That is exactly half of $8.667$. Dividing by $n - 1 = 1$ instead doubles each value, and the average becomes $8.667$: right on target.

The reason is general. The sample mean is, by construction, the point closest to the sample (it minimises the sum of squared distances), so distances from $\bar{x}$ are systematically smaller than distances from the true $\mu$. Precisely, $\sum (x_i - \mu)^2 = \sum (x_i - \bar{x})^2 + n(\bar{x} - \mu)^2$, and taking expectations gives $\mathbb{E}\big[\sum(x_i - \bar{x})^2\big] = n\sigma^2 - \sigma^2 = (n - 1)\sigma^2$. Hence $\mathbb{E}[\hat{\sigma}^2_n] = \frac{n-1}{n}\sigma^2$, and **Bessel's correction**, dividing by $n - 1$, makes the estimator $s^2$ unbiased. One degree of freedom was spent on estimating the mean.

## Unbiased is not the same as best

Take $n = 5$ values from a **normal** (bell-curve) population with $\sigma^2 = 100$ and compare three divisors for the variance estimate. The numbers below are theory, with a $200{,}000$-sample simulation agreeing within about a percent:

| divisor | bias | variance | MSE |
|---|---|---|---|
| $n - 1 = 4$ | $0$ | $5000$ | $5000$ |
| $n = 5$ | $-20$ | $3200$ | $3600$ |
| $n + 1 = 6$ | $-33.3$ | $2222$ | $3333$ |

The unbiased choice has the largest MSE of the three. Accepting a little bias bought a large reduction in variance, which is the same trade that regularisation makes in model fitting. Unbiasedness is a convenient property, not a goal in itself, and with large $n$ the three divisors barely differ.

```check
question: 'Which statement about an unbiased estimator is correct?'
choices:
  - 'It always has a smaller MSE than any biased estimator'
  - 'Its expected value over repeated samples equals the true parameter, but a biased estimator with lower variance can still have lower MSE'
  - 'Its estimate on any single dataset equals the true parameter'
  - 'It must be consistent'
answer: 1
explanation: 'Unbiased is a statement about the average over repeated samples, not about one dataset. The table above shows a biased variance estimator with smaller MSE. Using only the first observation $x_1$ to estimate $\mu$ is unbiased but not consistent, which rules out the last choice.'
```

## Consistency

An estimator $\hat{\theta}_n$ is **consistent** if it converges to $\theta$ in probability as $n$ grows: for any tolerance, the chance of being farther than the tolerance from $\theta$ tends to $0$. For the mean with $\sigma = 10$, the chance that $\bar{x}$ misses $\mu$ by more than $1$ falls from about $0.82$ at $n = 5$ to $0.48$ at $n = 50$ and $0.025$ at $n = 500$. The sample mean is consistent, as is $s^2$ and also the biased $\hat{\sigma}^2_n$, whose bias $-\sigma^2/n$ vanishes. A biased estimator can be consistent, and an unbiased one need not be: $x_1$ alone is unbiased for $\mu$ and never improves.

## Comparing estimators

Different estimators of the same parameter can be compared by their standard errors. For normal data with $n = 25$, the sample median has a spread of about $0.249$ versus $0.200$ for the sample mean (unit variance, simulated): the mean is about a quarter more precise (a smaller spread by a factor of $0.80$). For heavy-tailed or contaminated data the order reverses, which is the robustness trade-off from the previous lesson, now measured.

## Where this shows up

- **Mini-batch gradients** are estimators of the full-data gradient: unbiased, with variance that shrinks as the batch size grows, exactly like $\sigma^2/n$.
- **A test-set accuracy** is an estimate with a standard error; reporting it without one hides how much of a difference between two models is noise.
- **Variance of fitted models:** retraining on a different sample gives different weights, and the bias and variance of predictions behave the same way as in the decomposition above.
- **Batch-norm and standardisation statistics** are estimates from a finite batch, and whether to divide by $n$ or $n - 1$ is an explicit option in numerical libraries (the `ddof` argument in NumPy).
