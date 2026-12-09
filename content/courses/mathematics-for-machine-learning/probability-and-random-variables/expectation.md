---
slug: expectation
title: "Expected value"
summary: "Compute expectations of discrete and continuous random variables and of functions of them, use linearity and indicators to simplify problems, recognise when an expectation does not exist, and read subscripted expectations such as the ones in ML objectives."
estimated_minutes: 15
prerequisites: [random-variables]
problems: [mean-squared-error]
notation: [expectation, expectation-under, population-mean, indicator-function]
---

A distribution holds a lot of information; often we want one number that says where it is centred. The **expected value** is the probability-weighted average of the outcomes, the number a long run of repetitions will average out to. Training losses, rewards and risks are all expectations, so reading them fluently is a core skill.

## Definition

For a discrete random variable $X$ with PMF $p_X$, and for a continuous one with density $f_X$,

$$\mathbb{E}[X] = \sum_x x\,p_X(x), \qquad \mathbb{E}[X] = \int_{-\infty}^{\infty} x\,f_X(x)\,dx$$

The value is often called the **mean** and written $\mu$. It is a weighted average with the probabilities as weights, and it is also the balance point of the distribution: place the masses on a beam and $\mu$ is where it balances.

**Discrete example.** Three queries, each answered correctly with probability $0.8$, give a count $X$ with masses $0.008, 0.096, 0.384, 0.512$ on $0, 1, 2, 3$:

$$\mathbb{E}[X] = 0 \cdot 0.008 + 1 \cdot 0.096 + 2 \cdot 0.384 + 3 \cdot 0.512 = 2.4$$

The expected count need not be a possible value: no run gets exactly $2.4$ answers right, but the average over many runs approaches it.

**Continuous example.** For the error-rate density $f_X(x) = 3(1-x)^2$ on $[0, 1]$:

$$\mathbb{E}[X] = \int_0^1 x \cdot 3(1-x)^2\,dx = 3\int_0^1 (x - 2x^2 + x^3)\,dx = 3\left(\tfrac12 - \tfrac23 + \tfrac14\right) = \tfrac14$$

The mean error is $0.25$, noticeably above the median $0.206$ found earlier: the long tail towards large errors pulls the mean up.

## Expectation of a function

Often we need $\mathbb{E}[g(X)]$ for a function $g$, such as a squared error. We do not have to find the distribution of $g(X)$ first. The **law of the unconscious statistician** (LOTUS) says to apply $g$ to the values and keep the same weights:

$$\mathbb{E}[g(X)] = \sum_x g(x)\,p_X(x), \qquad \mathbb{E}[g(X)] = \int g(x)\,f_X(x)\,dx$$

**Example.** A bandit arm pays reward $R = 0$ with probability $0.7$, $R = 1$ with probability $0.2$ and $R = 5$ with probability $0.1$. Then

$$\mathbb{E}[R] = 0.2 + 0.5 = 0.7, \qquad \mathbb{E}[R^2] = 1 \cdot 0.2 + 25 \cdot 0.1 = 2.7$$

Notice $\mathbb{E}[R^2] = 2.7$ is not $\mathbb{E}[R]^2 = 0.49$. In general $\mathbb{E}[g(X)] \ne g(\mathbb{E}[X])$ unless $g$ is affine (of the form $ax + b$). Confusing the two is one of the most common mistakes in probability.

```check
question: 'With the reward $R$ above ($0$ w.p. $0.7$, $1$ w.p. $0.2$, $5$ w.p. $0.1$), what is $\mathbb{E}[2R - 3]$?'
answer: "-1.6"
accept: ["-1.60", "−1.6"]
explanation: 'Linearity gives $2\,\mathbb{E}[R] - 3 = 2 \cdot 0.7 - 3 = -1.6$. (LOTUS gives the same value: $0.7(-3) + 0.2(-1) + 0.1(7) = -2.1 - 0.2 + 0.7 = -1.6$.)'
```

## Linearity

The most useful property of expectation is that, for any random variables and constants,

$$\mathbb{E}[aX + bY + c] = a\,\mathbb{E}[X] + b\,\mathbb{E}[Y] + c$$

It holds **whether or not $X$ and $Y$ are independent**, which is what makes it so powerful. It follows because both the sum and the integral are linear.

**Indicators.** The indicator of an event, $\mathbb{1}[A]$, is $1$ when $A$ occurs and $0$ otherwise, so $\mathbb{E}[\mathbb{1}[A]] = 1 \cdot P(A) + 0 \cdot P(A^c) = P(A)$. Together with linearity this turns counting problems into addition. A test set has $200$ examples and the model is right on each with probability $0.9$. Let $X = \sum_{i=1}^{200}\mathbb{1}[\text{example } i \text{ correct}]$ be the number of correct predictions. Then

$$\mathbb{E}[X] = \sum_{i=1}^{200} 0.9 = 180$$

and this needs no assumption about whether the examples are related.

```check
question: 'A batch has $64$ examples. Each is a duplicate with probability $0.05$, and duplicates may cluster (the events are not independent). What is the expected number of duplicates?'
answer: "3.2"
accept: ["3.20"]
explanation: 'Write the count as a sum of $64$ indicators, each with expectation $0.05$. By linearity, which does not need independence, the expectation is $64 \cdot 0.05 = 3.2$.'
```

## When the expectation does not exist

An expectation is a sum or integral, and it may fail to converge. Let $X$ take the value $2^k$ with probability $2^{-k}$ for $k = 1, 2, 3, \dots$ These probabilities add to $1$, but

$$\mathbb{E}[X] = \sum_{k=1}^{\infty} 2^k \cdot 2^{-k} = 1 + 1 + 1 + \cdots = \infty$$

Continuous examples exist too: the Cauchy density $\frac{1}{\pi(1+x^2)}$ has no mean, because the tails decay too slowly. Averages of such variables never settle down. A distribution with an infinite mean or heavy tails is a warning that a sample average may be dominated by a few huge values, which is why some reward and loss distributions need clipping or robust statistics.

## Subscripted expectations in ML

In ML papers, the expectation sign carries a subscript naming *which distribution the average is over*:

$$\mathbb{E}_{x \sim p}[f(x)] = \sum_x f(x)\,p(x) \quad\text{or}\quad \int f(x)\,p(x)\,dx$$

Think of it as "draw $x$ from $p$, evaluate $f$, and average over all possible draws". The subscript matters when several distributions appear in one formula. The training objective of a supervised model is usually the **risk**

$$L(\theta) = \mathbb{E}_{(\mathbf{x}, y) \sim p_{\text{data}}}\big[\ell(f_\theta(\mathbf{x}), y)\big]$$

the expected loss over the data-generating distribution $p_{\text{data}}$. We cannot compute it, because we do not know $p_{\text{data}}$. We have a sample $(\mathbf{x}^{(i)}, y^{(i)})$ for $i = 1, \dots, n$ and use the **empirical average**

$$\hat{L}(\theta) = \frac{1}{n}\sum_{i=1}^{n}\ell\big(f_\theta(\mathbf{x}^{(i)}), y^{(i)}\big)$$

as an estimate. Mean squared error is exactly this with $\ell = (\hat y - y)^2$: the practice problem on mean squared error computes the empirical expectation of a squared error. Whether the estimate is close to the true expectation depends on $n$ and on the variance of the loss, which the next lessons quantify.

```check
question: 'In $\mathbb{E}_{x \sim q}[\log p(x)]$, what does the subscript $x \sim q$ tell you?'
choices:
  - 'The average is over draws of $x$ from the distribution $q$, even though the function inside involves $p$.'
  - 'The expression is only defined when $p = q$.'
  - 'The average is over draws from $p$, since $p$ appears inside the logarithm.'
  - '$x$ is a constant and the expectation is $\log p(x)$.'
answer: 0
explanation: 'The subscript names the sampling distribution. The function inside the brackets can mention any other distribution. Such expressions appear whenever we evaluate one model on data produced by another, for example in cross-entropy.'
```
