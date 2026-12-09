---
slug: limit-theorems
title: "The law of large numbers and the central limit theorem"
summary: "State the law of large numbers and the central limit theorem, use them to justify empirical averages and approximate their uncertainty with the standard error, and see how heavy tails and dependence break them."
estimated_minutes: 18
prerequisites: [sums-of-random-variables, continuous-distributions]
notation: [sample-mean-of-random-variables, convergence-in-probability, convergence-in-distribution, standard-normal-functions]
---

We estimate a model's accuracy from a test set, a loss from a mini-batch, an average reward from a few episodes. Why should an average of a sample resemble the thing it estimates, how close should it be, and what does its error look like? Two theorems answer these questions, and they are the reason empirical machine learning works at all.

## The sample mean is random

Let $X_1, \dots, X_n$ be i.i.d. with mean $\mu$ and variance $\sigma^2$, and let $\bar{X}_n = \frac1n\sum_{i=1}^n X_i$. From the previous lessons,

$$\mathbb{E}[\bar{X}_n] = \mu, \qquad \operatorname{Var}(\bar{X}_n) = \frac{\sigma^2}{n}, \qquad \operatorname{SE}(\bar{X}_n) = \frac{\sigma}{\sqrt{n}}$$

The standard deviation of the sample mean is called the **standard error**. The average is centred on the right value and its spread shrinks as data accumulates. Two questions remain: does it converge to $\mu$, and what shape does the error take?

## The law of large numbers

The **weak law of large numbers** says that for every tolerance $\varepsilon > 0$,

$$P\big(|\bar{X}_n - \mu| > \varepsilon\big) \to 0 \quad\text{as } n \to \infty, \qquad\text{written } \bar{X}_n \xrightarrow{p} \mu$$

read "converges in probability". The sample mean ends up as close as you like to $\mu$ with a probability as close to $1$ as you like. When the variance is finite the reason is already visible: the spread $\sigma^2/n$ is squeezed to zero, so the distribution of $\bar{X}_n$ collapses onto $\mu$. (The next lesson turns this into an explicit bound.) A stronger version, the strong law, says that for a single infinite sequence the running average converges to $\mu$ with probability $1$.

This is what justifies using a **frequency** as a probability: take $X_i = \mathbb{1}[\text{event occurs in trial } i]$ and $\bar{X}_n$ is the observed fraction of occurrences, which converges to $P(\text{event})$. It also justifies replacing an expectation by an empirical average, the idea behind every training loss.

**How fast?** Suppose a classifier's true accuracy is $0.8$, so each test example is a Bernoulli variable with $\sigma^2 = 0.8 \cdot 0.2 = 0.16$. The standard error of the measured accuracy is $\sqrt{0.16/n}$:

| test examples $n$ | standard error |
|---|---|
| 100 | 0.040 |
| 400 | 0.020 |
| 2500 | 0.008 |

Measuring accuracy to within a fraction of a percentage point takes thousands of examples, and four times as much data buys only half the error.

```check
question: 'A reward has standard deviation $\sigma = 5$. An agent averages $n = 100$ independent episodes. What is the standard error of the average reward?'
answer: "0.5"
accept: [".5", "1/2"]
explanation: '$\sigma/\sqrt{n} = 5/\sqrt{100} = 0.5$. To reduce it to $0.25$ you would need $400$ episodes.'
```

## The central limit theorem

The law says *where* the average ends up. The **central limit theorem** (CLT) says what its fluctuations look like. For i.i.d. variables with finite variance $\sigma^2 > 0$,

$$\sqrt{n}\,(\bar{X}_n - \mu) \xrightarrow{d} \mathcal{N}(0, \sigma^2)$$

where $\xrightarrow{d}$, "converges in distribution", means that the CDF of the left side approaches the normal CDF at every point. Equivalently, for large $n$,

$$\bar{X}_n \;\approx\; \mathcal{N}\!\left(\mu, \frac{\sigma^2}{n}\right)$$

Whatever the original distribution, the average becomes normal: discrete or continuous, skewed or symmetric. This is why the bell curve is everywhere: a quantity that is the sum of many small independent contributions is approximately normal.

**Application: how sure are we of an accuracy?** A model is measured at $0.84$ on $n = 400$ test examples. Using the observed value to estimate the variance, $\hat\sigma^2 = 0.84 \cdot 0.16 = 0.1344$ and the standard error is $\sqrt{0.1344/400} \approx 0.0183$. About $95\%$ of a normal's mass lies within $1.96$ standard errors, so a plausible range for the true accuracy is $0.84 \pm 1.96 \cdot 0.0183 \approx 0.84 \pm 0.036$, that is $[0.80, 0.88]$. Reporting $0.84$ without such a range overstates what $400$ examples can tell you; such a range is called a confidence interval.

**A probability.** If the true accuracy is $0.8$ and $n = 400$, the standard error is $0.02$. The chance of measuring $0.84$ or more is, by the CLT, $P(Z \ge (0.84 - 0.80)/0.02) = P(Z \ge 2) \approx 0.0228$. The exact binomial probability is $0.0241$, so the approximation is good here.

```check
question: 'The true accuracy is $0.8$ and a test set has $n = 400$ examples, so the standard error of the measured accuracy is $0.02$. Using the CLT, about how likely is a measured accuracy between $0.76$ and $0.84$?'
choices:
  - 'About $68\%$.'
  - 'About $95\%$.'
  - 'About $99.7\%$.'
  - 'About $50\%$.'
answer: 1
explanation: 'The range runs from $0.04$ below to $0.04$ above the true value, which is $-2$ to $+2$ standard errors, and $P(|Z| \le 2) \approx 0.954$. One standard error either side would give about $68\%$, three would give $99.7\%$.'
```

## How fast is "large $n$"?

The CLT is a limit, and the quality of the approximation depends on the distribution being averaged. For a symmetric distribution $n = 10$ or $20$ can already look normal. A skewed one needs more: the mean of $n = 30$ draws from $\operatorname{Exp}(1)$ has standard deviation $1/\sqrt{30} \approx 0.183$ as predicted, but about $3.3\%$ of simulated averages land more than $1.96$ standard errors above $1$, compared with $2.5\%$ for a normal. The tails converge more slowly than the centre. Use the normal approximation for central probabilities and treat extreme tail probabilities with caution.

## Where the theorems fail

- **Infinite variance.** The CLT needs a finite variance, and the law of large numbers needs a mean. The Cauchy distribution has neither, and the average of $n$ Cauchy draws has the same Cauchy distribution as a single draw: averaging does not help at all. Heavy-tailed data with a power-law tail can have a mean but an infinite variance, where averages converge much more slowly than $1/\sqrt{n}$ and the normal approximation breaks down.
- **Dependence.** Correlated samples carry less information than the same number of independent ones. With a common correlation $\rho$ between terms, the variance of the average does not go to zero (earlier formula). Time series, data from the same user or image augmentations of the same photo violate independence.
- **Distribution shift.** If test data differ from the distribution the examples were drawn from, the average converges to the wrong mean.

## Why mini-batch gradients look Gaussian

A mini-batch gradient is an average of $B$ per-example gradients, $\mathbf{g}_B = \frac1B\sum_{i=1}^{B}\nabla\ell_i$, where $\nabla\ell_i$ is the gradient of example $i$'s loss, the vector of partial derivatives with respect to the parameters. When examples are drawn independently, it is an unbiased estimate of the full gradient, with covariance $\boldsymbol{\Sigma}/B$ where $\boldsymbol{\Sigma}$ is the covariance of the per-example gradients. By the CLT it is approximately Gaussian around the true gradient, and doubling the batch size cuts the noise standard deviation by a factor $\sqrt{2}$, not $2$. Many analyses of stochastic gradient descent model the noise as Gaussian for exactly this reason, a useful approximation but one that is poorer when the per-example gradients are heavy-tailed.

```check
question: 'Averages of $n$ independent Cauchy draws are used to estimate the centre of a Cauchy distribution. What happens as $n$ grows?'
choices:
  - 'The average converges to the centre, but slowly.'
  - 'The average is exactly normal for every $n \ge 30$.'
  - 'The average never settles: it has the same Cauchy distribution for every $n$, so more data does not help.'
  - 'The standard error is $\sigma/\sqrt{n}$ with $\sigma$ the sample standard deviation.'
answer: 2
explanation: 'The Cauchy distribution has no mean or variance, so neither the law of large numbers nor the CLT applies. The mean of $n$ Cauchy variables has the same distribution as one of them. Robust alternatives, such as the median, do converge.'
```
