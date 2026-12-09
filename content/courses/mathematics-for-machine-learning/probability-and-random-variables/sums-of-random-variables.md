---
slug: sums-of-random-variables
title: "Sums and linear combinations of random variables"
summary: "Compute the mean and variance of sums and linear combinations with and without independence, express the variance of a weighted sum with the covariance matrix, find the distribution of a sum by convolution, and apply the rules to averaging, ensembles and weight initialisation."
estimated_minutes: 16
prerequisites: [covariance-and-correlation]
notation: [variance-of-sum, convolution-of-densities, iid, covariance-matrix]
---

A mini-batch loss is an average. A neuron's pre-activation is a weighted sum. An ensemble prediction is an average of models. Whenever we add random quantities, we need the mean and variance of the total, and the rules are short enough to learn once and use everywhere.

## The mean of a sum

For any random variables, dependent or not, and any constants,

$$\mathbb{E}[a_1X_1 + \cdots + a_nX_n] = a_1\mathbb{E}[X_1] + \cdots + a_n\mathbb{E}[X_n]$$

This is linearity of expectation, as before. Nothing is needed beyond each variable's mean.

## The variance of a sum

Variances need more care. For two variables,

$$\operatorname{Var}(X + Y) = \operatorname{Var}(X) + \operatorname{Var}(Y) + 2\operatorname{Cov}(X, Y)$$

and with constants, $\operatorname{Var}(aX + bY) = a^2\operatorname{Var}(X) + b^2\operatorname{Var}(Y) + 2ab\operatorname{Cov}(X, Y)$. The cross term is the covariance: positively related variables add up to something *more* variable than independent ones would, and negatively related ones cancel each other. If $X$ and $Y$ are independent (or merely uncorrelated), the cross term vanishes and **variances add**.

Note that for a difference, $\operatorname{Var}(X - Y) = \operatorname{Var}(X) + \operatorname{Var}(Y) - 2\operatorname{Cov}(X, Y)$; for independent variables the variances still add, never subtract.

**Example: averaging two models.** Two models have prediction errors $E_1$ and $E_2$ with variances $4$ and $9$ and covariance $3$ (a correlation of $0.5$). Averaging them gives the error $\tfrac12E_1 + \tfrac12E_2$ with variance

$$\tfrac14(4) + \tfrac14(9) + 2\cdot\tfrac14\cdot 3 = 1 + 2.25 + 1.5 = 4.75$$

If the errors had been independent, the variance would have been $1 + 2.25 = 3.25$. Shared mistakes limit what averaging can remove.

```check
question: '$X$ and $Y$ have variances $4$ and $1$ and covariance $-1$. What is $\operatorname{Var}(X + Y)$?'
answer: "3"
accept: ["3.0"]
explanation: '$\operatorname{Var}(X + Y) = 4 + 1 + 2(-1) = 3$. The negative covariance reduces the variance of the sum below the independent value $5$.'
```

## Weighted sums and the covariance matrix

For a random vector $\mathbf{X}$ with covariance matrix $\boldsymbol{\Sigma}$ and a fixed weight vector $\mathbf{a}$,

$$\operatorname{Var}(\mathbf{a}^\top\mathbf{X}) = \mathbf{a}^\top\boldsymbol{\Sigma}\,\mathbf{a}$$

This quadratic form packs all the variance and covariance terms of the weighted sum into one expression. It is never negative, which is the reason a covariance matrix is positive semidefinite. For $\boldsymbol{\Sigma} = \begin{pmatrix} 4 & 3 \\ 3 & 9 \end{pmatrix}$ (the two models above) and $\mathbf{a} = (\tfrac12, \tfrac12)$, $\mathbf{a}^\top\boldsymbol{\Sigma}\mathbf{a} = \tfrac14(4 + 3 + 3 + 9) = 4.75$, the same number as before.

## Averages of independent copies

Let $X_1, \dots, X_n$ be **i.i.d.**: independent and identically distributed, each with mean $\mu$ and variance $\sigma^2$. Their sample average $\bar{X}_n = \frac1n\sum_i X_i$ has

$$\mathbb{E}[\bar{X}_n] = \mu, \qquad \operatorname{Var}(\bar{X}_n) = \frac{1}{n^2}\cdot n\sigma^2 = \frac{\sigma^2}{n}$$

The average has the same mean but a variance $n$ times smaller, and a standard deviation $\sigma/\sqrt{n}$. This $1/\sqrt{n}$ law governs how fast estimates improve with data: to halve the noise in a mini-batch gradient you need four times the batch size. If a single per-example gradient coordinate has standard deviation $2$, a batch of $64$ has $2/8 = 0.25$.

When the terms are correlated with a common correlation $\rho$ and variance $\sigma^2$, the variance of the average becomes

$$\operatorname{Var}(\bar{X}_n) = \sigma^2\left(\rho + \frac{1-\rho}{n}\right)$$

With $\sigma^2 = 1$ and $\rho = 0.3$, averaging $n = 10$ models gives $0.3 + 0.07 = 0.37$ and even $n = 1000$ models only reach $0.3007$, barely above the floor of $0.3$. Averaging removes the independent part of the error but never the shared part, which is why ensembles work best when their members make *different* mistakes.

```check
question: 'The average of $n$ i.i.d. variables with $\sigma = 3$ is to have a standard deviation of at most $0.1$. What is the smallest $n$ that works?'
answer: "900"
accept: ["900.0"]
explanation: 'The standard deviation of the average is $3/\sqrt{n} \le 0.1$, so $\sqrt{n} \ge 30$ and $n \ge 900$.'
```

## The distribution of a sum: convolution

Means and variances do not give the whole distribution of a sum. For independent discrete $X$ and $Y$, sum over the ways of splitting the total $s$:

$$p_{X+Y}(s) = \sum_x p_X(x)\,p_Y(s - x)$$

This operation is a **convolution**, written $p_X * p_Y$. For continuous variables the sum becomes an integral, $f_{X+Y}(s) = \int f_X(x)\,f_Y(s - x)\,dx$.

**Example.** Let $X$ and $Y$ be independent, each taking the values $0, 1, 2$ with probabilities $0.5, 0.3, 0.2$. Then $S = X + Y$ takes values $0$ to $4$:

- $P(S = 0) = 0.5 \cdot 0.5 = 0.25$
- $P(S = 1) = 2 \cdot 0.5 \cdot 0.3 = 0.30$
- $P(S = 2) = 2 \cdot 0.5 \cdot 0.2 + 0.3^2 = 0.29$
- $P(S = 3) = 2 \cdot 0.3 \cdot 0.2 = 0.12$
- $P(S = 4) = 0.2^2 = 0.04$

These add to $1$. The mean of each variable is $0.7$ and its variance is $0.61$; the mean of $S$ is $1.4$ and its variance is $1.22$, matching the rules above. Convolving repeatedly smooths a distribution out, a first sign of the central limit theorem. Some families are closed under this operation: a sum of independent normals is normal (with the means added and the variances added), a sum of independent Poisson variables is Poisson with the rates added, and a sum of independent binomials with the same $p$ is binomial.

## Application: variance of a neuron's pre-activation

A neuron computes $z = \sum_{i=1}^{n} w_i x_i$. Suppose the $n$ inputs have mean $0$ and variance $1$, the weights are drawn independently with mean $0$ and variance $\sigma_w^2$, and weights and inputs are independent. Then each term has mean $0$ and variance $\mathbb{E}[w_i^2]\mathbb{E}[x_i^2] = \sigma_w^2$, and since the terms are uncorrelated,

$$\operatorname{Var}(z) = n\,\sigma_w^2$$

With $n = 512$ inputs and $\sigma_w^2 = 1$, the pre-activation has variance $512$ (standard deviation $\approx 22.6$), which would saturate a sigmoid and explode through layers. Choosing $\sigma_w^2 = 1/n$ keeps the variance at $1$: for $n = 512$ that is $\sigma_w^2 \approx 0.00195$, a standard deviation of $0.044$. Standard initialisation schemes are variations of this calculation, with an extra factor to compensate for activations such as ReLU. The assumptions (zero means, independence) are idealisations that hold only approximately in a real network.

```check
question: 'A neuron has $n = 100$ inputs with mean $0$ and variance $1$, and independent zero-mean weights with variance $\sigma_w^2$. Which choice makes the pre-activation variance equal to $1$?'
choices:
  - '$\sigma_w^2 = 100$'
  - '$\sigma_w^2 = 10$'
  - '$\sigma_w^2 = 0.01$'
  - '$\sigma_w^2 = 0.1$'
answer: 2
explanation: 'The variance of the sum is $n\sigma_w^2 = 100\,\sigma_w^2$, which equals $1$ when $\sigma_w^2 = 1/100 = 0.01$ (a weight standard deviation of $0.1$, which is the source of the tempting but wrong last option).'
```
