---
slug: conditional-expectation
title: "Conditional expectation and variance"
summary: "Compute the mean of one variable given another, treat it as a random variable, apply the laws of total expectation and total variance, and see why the conditional mean is the best predictor under squared error."
estimated_minutes: 16
prerequisites: [covariance-and-correlation]
notation: [conditional-expectation, total-variance]
---

A prediction is a statement about a variable given what we have observed. If the target is a number and we want to be as close as possible on average, what should we predict? The answer is a conditional expectation, and this lesson shows why regression is, at heart, the estimation of one.

## Conditional expectation

The **conditional expectation** of $Y$ given $X = x$ is the mean of $Y$ under the conditional distribution:

$$\mathbb{E}[Y \mid X = x] = \sum_y y\,p(y \mid x) \qquad\text{or}\qquad \int y\,f(y \mid x)\,dy$$

Using the email table, with $Y = 1$ for spam and $0$ for ham, $\mathbb{E}[Y \mid X = x] = P(\text{spam} \mid X = x)$, because the mean of an indicator is a probability:

| length $x$ | $P(X = x)$ | $m(x) = \mathbb{E}[Y \mid X = x]$ |
|---|---|---|
| short | 0.35 | $0.05/0.35 = 1/7 \approx 0.143$ |
| medium | 0.35 | $0.10/0.35 = 2/7 \approx 0.286$ |
| long | 0.30 | $0.20/0.30 = 2/3 \approx 0.667$ |

The function $m(x)$ is the **regression function** of $Y$ on $X$: the average outcome at each value of the input. Plugging the *random* $X$ into it gives the random variable $\mathbb{E}[Y \mid X] = m(X)$. This object is a function of $X$ alone, so it takes one value per value of $X$, with the probabilities of $X$.

```check
question: 'A model is evaluated on two kinds of input. Half of the inputs are easy, with expected accuracy $0.95$ (that is, $\mathbb{E}[\text{correct} \mid \text{easy}] = 0.95$). The other half are hard, with $\mathbb{E}[\text{correct} \mid \text{hard}] = 0.55$. What is the overall accuracy?'
answer: "0.75"
accept: [".75", "75%", "3/4"]
explanation: 'By the law of total expectation (next section), the overall mean is the average of the conditional means weighted by how often each case occurs: $0.5 \cdot 0.95 + 0.5 \cdot 0.55 = 0.75$.'
```

## The law of total expectation

Averaging the conditional means over the distribution of $X$ recovers the overall mean:

$$\mathbb{E}\big[\mathbb{E}[Y \mid X]\big] = \mathbb{E}[Y]$$

For the email example, $0.35 \cdot \tfrac17 + 0.35 \cdot \tfrac27 + 0.30 \cdot \tfrac23 = 0.05 + 0.10 + 0.20 = 0.35$, which is $P(\text{spam})$. This is the law of total probability in its expectation form, and it justifies many "divide and conquer" calculations: compute the mean within each group, then average the groups by size. Two further properties are used constantly: functions of the conditioning variable come out like constants, $\mathbb{E}[g(X)\,Y \mid X] = g(X)\,\mathbb{E}[Y \mid X]$; and if $X$ and $Y$ are independent, $\mathbb{E}[Y \mid X] = \mathbb{E}[Y]$.

## Conditional variance and the law of total variance

Conditioning also has a variance, $\operatorname{Var}(Y \mid X = x) = \mathbb{E}[(Y - m(x))^2 \mid X = x]$. For a spam indicator this is $m(1-m)$:

- short: $\tfrac17 \cdot \tfrac67 = \tfrac{6}{49} \approx 0.122$
- medium: $\tfrac27 \cdot \tfrac57 = \tfrac{10}{49} \approx 0.204$
- long: $\tfrac23 \cdot \tfrac13 = \tfrac29 \approx 0.222$

The **law of total variance** splits the overall variance into two parts:

$$\operatorname{Var}(Y) = \underbrace{\mathbb{E}\big[\operatorname{Var}(Y \mid X)\big]}_{\text{spread left inside each } x} + \underbrace{\operatorname{Var}\big(\mathbb{E}[Y \mid X]\big)}_{\text{spread of the conditional means}}$$

For the example: the first term is $0.35 \cdot 0.1224 + 0.35 \cdot 0.2041 + 0.30 \cdot 0.2222 \approx 0.1810$. The second is $\mathbb{E}[m(X)^2] - 0.35^2 = 0.35\cdot\tfrac{1}{49} + 0.35\cdot\tfrac{4}{49} + 0.30\cdot\tfrac49 - 0.1225 \approx 0.1690 - 0.1225 = 0.0465$. Their sum is $0.2275$, which is exactly $\operatorname{Var}(Y) = 0.35 \cdot 0.65$. The split reads: of the total variability of the label, $0.0465$ is *explained* by length, and $0.1810$ remains even when length is known.

```check
question: 'In the law of total variance, which term measures how much the average outcome differs between the groups defined by $X$?'
choices:
  - '$\mathbb{E}[\operatorname{Var}(Y \mid X)]$'
  - '$\operatorname{Var}(\mathbb{E}[Y \mid X])$'
  - '$\mathbb{E}[Y]^2$'
  - '$\operatorname{Cov}(X, Y)$'
answer: 1
explanation: '$\mathbb{E}[Y \mid X]$ is the group mean, so its variance across groups measures how much the means differ. The first term is the average within-group variance.'
```

## The best predictor under squared error

Suppose we must predict $Y$ from $X$ with a function $g(X)$ and we pay the squared error $(Y - g(X))^2$. Add and subtract the conditional mean $m(X)$ inside the square:

$$\mathbb{E}\big[(Y - g(X))^2\big] = \mathbb{E}\big[(Y - m(X))^2\big] + \mathbb{E}\big[(m(X) - g(X))^2\big]$$

The cross term vanishes because $\mathbb{E}[Y - m(X) \mid X] = 0$ and $m(X) - g(X)$ is a function of $X$. The second term is never negative and is zero exactly when $g = m$. So **the conditional mean minimises the expected squared error**, and the smallest achievable error is $\mathbb{E}[(Y - m(X))^2] = \mathbb{E}[\operatorname{Var}(Y \mid X)]$, the within-group spread. No model, however flexible, can beat that: it is the noise in the problem, the *irreducible error*.

In the email example the best constant prediction, ignoring length, is $\mathbb{E}[Y] = 0.35$, with mean squared error $\operatorname{Var}(Y) = 0.2275$. Predicting $m(X)$ instead has mean squared error $0.1810$. Length alone cannot reduce the error to zero, but it cuts it by about $20\%$.

## Regression as estimating a conditional mean

Training a regression model with squared error is therefore an attempt to estimate $m(x) = \mathbb{E}[Y \mid X = x]$ from samples. The predictions of a perfectly trained, perfectly flexible model are the conditional means, and the remaining error is the noise. If the true relation is $Y = 3X + \varepsilon$ with noise $\varepsilon$ of mean $0$ independent of $X$, then $m(x) = 3x$. A **classifier's** predicted probability $P(Y = 1 \mid \mathbf{x})$ is the conditional mean of the $0/1$ label, which is why a model trained with squared error or with log-loss can both end up estimating probabilities. Different loss functions pick out different summaries of the conditional distribution: squared error gives the mean, absolute error gives the median.

```check
question: 'Under squared error, what is the best possible prediction of $Y$ given $X = x$, and what is the smallest expected loss at that $x$?'
choices:
  - 'Predict $\mathbb{E}[Y]$; the loss is $\operatorname{Var}(Y)$.'
  - 'Predict the most likely value of $Y$; the loss is $0$.'
  - 'Predict $\mathbb{E}[Y \mid X = x]$; the loss is $\operatorname{Var}(Y \mid X = x)$.'
  - 'Predict the median of $Y$ given $X = x$; the loss is $0$.'
answer: 2
explanation: 'The conditional mean is optimal for squared error, and the expected squared error at $x$ is then exactly the conditional variance, which cannot be removed. Predicting the unconditional mean ignores $x$; modes and medians are optimal for other losses, and none of these predictions reaches zero loss unless $Y$ is determined by $X$.'
```
