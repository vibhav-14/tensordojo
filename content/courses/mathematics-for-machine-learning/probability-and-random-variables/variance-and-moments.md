---
slug: variance-and-moments
title: "Variance, standard deviation and moments"
summary: "Measure spread with variance and standard deviation, use the identity Var(X) = E[X^2] - E[X]^2, apply scaling and shifting rules, standardise variables, and describe shape with skewness, kurtosis and moments."
estimated_minutes: 15
prerequisites: [expectation]
problems: [min-max-normalize]
notation: [variance, standard-deviation, raw-moment, moment-generating-function, population-mean]
---

Two models can have the same average error and very different reliability: one is nearly always close to its average, the other swings wildly. The mean says where a distribution is centred; **variance** says how far values typically stray from it.

## Variance and standard deviation

With $\mu = \mathbb{E}[X]$, the **variance** is the expected squared deviation from the mean:

$$\operatorname{Var}(X) = \mathbb{E}\big[(X - \mu)^2\big]$$

Squaring makes all deviations count positively and punishes large ones more. The variance is in squared units (squared dollars, squared milliseconds), so we usually quote its square root, the **standard deviation** $\sigma = \sqrt{\operatorname{Var}(X)}$, which has the units of $X$. The variance is written $\sigma^2$.

Expanding the square and using linearity gives the **computational formula**

$$\operatorname{Var}(X) = \mathbb{E}[X^2] - \mathbb{E}[X]^2$$

Since a variance is an expectation of a square it is never negative, so $\mathbb{E}[X^2] \ge \mathbb{E}[X]^2$ always, with equality exactly when $X$ is constant.

**Example.** For the bandit reward $R$ of the previous lesson ($0$, $1$, $5$ with probabilities $0.7$, $0.2$, $0.1$), we found $\mathbb{E}[R] = 0.7$ and $\mathbb{E}[R^2] = 2.7$. So

$$\operatorname{Var}(R) = 2.7 - 0.7^2 = 2.21, \qquad \sigma = \sqrt{2.21} \approx 1.49$$

The standard deviation is twice the mean: a rare large payout dominates the spread.

**Another check.** For the number of correct answers $X$ out of three, $\mathbb{E}[X^2] = 0.096 + 4(0.384) + 9(0.512) = 6.24$, and $\operatorname{Var}(X) = 6.24 - 2.4^2 = 0.48$.

```check
question: 'A variable has $\mathbb{E}[X] = 3$ and $\mathbb{E}[X^2] = 13$. What is its standard deviation?'
answer: "2"
accept: ["2.0"]
explanation: '$\operatorname{Var}(X) = 13 - 3^2 = 4$, so $\sigma = \sqrt{4} = 2$.'
```

## Scaling and shifting

Adding a constant moves the distribution without changing its spread; multiplying by $a$ stretches deviations by $a$ and so multiplies the variance by $a^2$:

$$\operatorname{Var}(aX + b) = a^2\operatorname{Var}(X), \qquad \sigma_{aX+b} = |a|\,\sigma_X$$

Converting a temperature from Celsius to Fahrenheit, $F = 1.8C + 32$, multiplies the standard deviation by $1.8$ and ignores the $32$.

### Standardisation

Choose $a = 1/\sigma$ and $b = -\mu/\sigma$ to get the **standardised** variable

$$Z = \frac{X - \mu}{\sigma}, \qquad \mathbb{E}[Z] = 0, \qquad \operatorname{Var}(Z) = 1$$

Its values are counted in standard deviations from the mean, which makes features with different units comparable. Take a feature with values $3, 5, 5, 7, 10$: mean $6$, squared deviations $9, 1, 1, 1, 16$ add to $28$, so variance $28/5 = 5.6$ (dividing by $n$, the population convention) and $\sigma \approx 2.37$. The standardised values are about $-1.27, -0.42, -0.42, 0.42, 1.69$.

**Min-max scaling** is a different transformation, $x \mapsto (x - \min)/(\max - \min)$, which squeezes the data into $[0, 1]$. Both are affine maps (a scale and a shift), but their behaviour differs. Min-max output has an exactly fixed range but no fixed mean or variance, and the range is decided by just two values. Append an outlier $100$ to the feature above: min-max gives the original five points the values $0, 0.021, 0.021, 0.041, 0.072$, all crowded into the bottom $7\%$ of the interval. Standardising, whose scale comes from every point's deviation, would report the outlier as $2.2$ standard deviations out. Neither is magic: an extreme value distorts both, but standardisation guarantees mean $0$ and variance $1$ and tells you *how unusual* a point is. The practice problem on min-max normalisation implements the first of the two; compare it with a standardising version.

```check
question: '$X$ has variance $2$. What is $\operatorname{Var}(3X + 1)$?'
answer: "18"
accept: ["18.0"]
explanation: 'The shift by $1$ does nothing; the factor $3$ multiplies the variance by $3^2 = 9$. So the variance is $9 \cdot 2 = 18$.'
```

## Moments and shape

The $k$-th **moment** of $X$ is $\mathbb{E}[X^k]$, and the $k$-th **central moment** is $\mathbb{E}[(X - \mu)^k]$. The second central moment is the variance. Standardised higher moments describe the shape:

- **Skewness** $\mathbb{E}[Z^3]$ measures asymmetry. It is $0$ for symmetric distributions and positive when a long tail points right. The reward $R$ above has skewness about $2.35$: most payouts are $0$ with rare big ones.
- **Kurtosis** $\mathbb{E}[Z^4]$ measures how much of the variance comes from rare, extreme values. The normal distribution has kurtosis $3$; larger values mean heavier tails. $R$ has kurtosis about $7.0$.

**Heavy tails** matter in practice. When values far from the mean are common enough, sample statistics are dominated by a few points, and high moments may not even exist, as in the previous lesson. Per-example losses and gradient norms are sometimes heavy-tailed, so it is wise to look at quantiles, not only at means.

### Moment generating functions, in outline

The **moment generating function** $M_X(t) = \mathbb{E}[e^{tX}]$, when it is finite for $t$ near $0$, stores all the moments at once: differentiating $k$ times at $t = 0$ gives $\mathbb{E}[X^k]$. For a variable that is $1$ with probability $p$ and $0$ otherwise, $M_X(t) = 1 - p + p\,e^t$, so $M_X'(0) = p$, the mean. Two distributions with the same MGF (finite near $0$) are the same, and the MGF of a sum of independent variables is the product of their MGFs, which makes it a standard tool for proving results such as the central limit theorem. You will not need to compute with MGFs here; knowing what they are is enough.

### Variance in data versus in a distribution

$\sigma^2$ is a property of a distribution. For a dataset, the corresponding quantity divides the sum of squared deviations by $n$ or by $n - 1$, depending on whether we describe the data themselves or use them to estimate an unknown variance. Dividing by $n - 1$ makes the estimate of an unknown variance unbiased, because deviations are measured from the sample mean, which sits closer to the data than the true mean does.

```check
question: 'A feature contains $50$ values between $0$ and $1$ and one value equal to $1000$. After min-max scaling, what happens to the $50$ ordinary values?'
choices:
  - 'They are spread evenly over $[0, 1]$.'
  - 'They are all squeezed into a tiny interval near $0$.'
  - 'They are unchanged, because they were already in $[0, 1]$.'
  - 'They are mapped to the same value, $0.5$.'
answer: 1
explanation: 'Min-max scaling divides by the range, which the outlier makes about $1000$. The ordinary values, all between $0$ and $1$, land in $[0, 0.001]$ and become nearly indistinguishable.'
```
