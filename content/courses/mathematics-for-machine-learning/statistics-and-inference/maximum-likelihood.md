---
slug: maximum-likelihood
title: "Maximum likelihood estimation"
summary: "Write the likelihood and log-likelihood of a dataset, maximise it analytically for Bernoulli, categorical and Gaussian models, and see mean squared error and cross-entropy as negative log-likelihoods."
estimated_minutes: 25
prerequisites: [estimators, exp-log-and-sigmoid, gradients-of-ml-functions]
problems: [binary-cross-entropy, mean-squared-error]
notation: [likelihood-function, log-likelihood, mle-estimate, negative-log-likelihood, sample-variance, summation, product, natural-log]
---

The previous lesson asked how good an estimator is. This one answers where estimators come from. Maximum likelihood is the most widely used recipe: choose the parameters under which the data you actually saw would have been most probable. It is also the hidden source of the standard losses of machine learning: minimise squared error or cross-entropy and you are doing maximum likelihood, whether or not you said so.

## The likelihood function

A **model** is a family of distributions $p(x \mid \theta)$ indexed by a parameter $\theta$. Given the observed dataset $\mathcal{D} = \{x_1, \dots, x_n\}$, the **likelihood** is the probability (for continuous data, the density) that the model with parameter $\theta$ assigns to that dataset. If the samples are independent and identically distributed, probabilities multiply:

$$\mathcal{L}(\theta; \mathcal{D}) = \prod_{i=1}^{n} p(x_i \mid \theta).$$

Read it carefully: the data are fixed and $\theta$ varies. The likelihood is a function of $\theta$, and it is **not** a probability distribution over $\theta$: it does not need to sum or integrate to $1$ across values of $\theta$. The **maximum likelihood estimate** (MLE) is the parameter value with the highest likelihood:

$$\hat{\theta}_{\text{MLE}} = \arg\max_\theta \mathcal{L}(\theta; \mathcal{D}).$$

## The log-likelihood

Products of many numbers below $1$ underflow: a thousand factors of $0.7$ multiply to about $10^{-155}$, and a few thousand more falls below the smallest floating-point number. Products are also awkward to differentiate. Taking logs fixes both. The **log-likelihood** is

$$\ell(\theta) = \log \mathcal{L}(\theta; \mathcal{D}) = \sum_{i=1}^{n} \log p(x_i \mid \theta).$$

Since $\log$ is strictly increasing, the maximiser of $\ell$ is the maximiser of $\mathcal{L}$. Dropping the sign gives the **negative log-likelihood** $\text{NLL}(\theta) = -\ell(\theta)$, the quantity that optimisers minimise.

```check
question: 'Why is the log-likelihood used instead of the likelihood itself?'
choices:
  - 'It has a different maximiser, which is easier to find'
  - 'It turns a product of many small numbers into a sum, which is numerically stable and easy to differentiate, while keeping the same maximiser'
  - 'It makes the likelihood integrate to $1$ over $\theta$'
  - 'It removes the need for the samples to be independent'
answer: 1
explanation: 'Because $\log$ is increasing, the maximiser is unchanged. The sum is stable and simple to differentiate. The log-likelihood does not integrate to $1$ over $\theta$, and the independence assumption is what lets the likelihood factorise in the first place.'
```

## Worked example: a Bernoulli model

Flip a coin $10$ times and see $7$ heads. Model each flip as Bernoulli with $P(\text{heads}) = p$, so a single flip $x \in \{0, 1\}$ has probability $p^x(1-p)^{1-x}$. With $k = 7$ heads and $3$ tails,

$$\mathcal{L}(p) = p^{7}(1-p)^{3}, \qquad \ell(p) = 7\log p + 3\log(1-p).$$

Evaluating on a few values:

| $p$ | $\mathcal{L}(p)$ | $\ell(p)$ |
|---|---|---|
| 0.5 | 0.000977 | $-6.931$ |
| 0.6 | 0.001792 | $-6.325$ |
| 0.7 | 0.002224 | $-6.109$ |
| 0.8 | 0.001678 | $-6.390$ |

The peak is near $0.7$. To find it exactly, differentiate and set the derivative to zero:

$$\ell'(p) = \frac{7}{p} - \frac{3}{1 - p} = 0 \;\Longrightarrow\; 7(1 - p) = 3p \;\Longrightarrow\; \hat{p} = \frac{7}{10}.$$

The log-likelihood is concave in $p$ (its second derivative $-\frac{7}{p^2} - \frac{3}{(1-p)^2}$ is negative), so this stationary point is the maximum. In general $\hat{p}_{\text{MLE}} = k/n$: the observed frequency, which is also what intuition suggests.

```check
question: 'A coin lands heads $3$ times in $8$ flips. What is the maximum likelihood estimate of $P(\text{heads})$?'
answer: "0.375"
accept: ["3/8", ".375"]
explanation: 'For a Bernoulli model the MLE is the observed fraction of successes, $k/n = 3/8 = 0.375$.'
```

## Gaussian and categorical models

For data from a normal distribution with mean $\mu$ and variance $\sigma^2$, the density is $p(x \mid \mu, \sigma^2) = \frac{1}{\sqrt{2\pi\sigma^2}} \exp\!\big(-\frac{(x-\mu)^2}{2\sigma^2}\big)$, so

$$\ell(\mu, \sigma^2) = -\frac{n}{2}\log(2\pi\sigma^2) - \frac{1}{2\sigma^2}\sum_{i=1}^n (x_i - \mu)^2.$$

Differentiating with respect to $\mu$ gives $\frac{1}{\sigma^2}\sum(x_i - \mu) = 0$, so $\hat{\mu} = \bar{x}$. Setting the derivative with respect to $\sigma^2$ to zero and substituting $\hat{\mu}$ gives

$$\hat{\sigma}^2_{\text{MLE}} = \frac{1}{n}\sum_{i=1}^n (x_i - \bar{x})^2.$$

This is the divide-by-$n$ variance from the last lesson: the MLE is biased, but consistent, and the bias vanishes as $n$ grows.

A numerical check on $2.1, 3.4, 2.9, 4.0, 3.1, 2.5$: the mean is $3.0$ and the squared deviations sum to $2.24$, so $\hat{\sigma}^2 = 2.24/6 \approx 0.373$ (while the unbiased $s^2 = 0.448$). The log-likelihood at the MLE is $-5.558$. Moving away lowers it: with $\mu = 3.0$ and $\sigma^2 = 1.0$ it is $-6.634$, and with $\sigma^2 = 0.56$ (one and a half times the MLE) it is $-5.774$.

```check
question: 'For the data $2, 4, 6$ modelled as normal, what is the maximum likelihood estimate of the variance $\sigma^2$?'
answer: "8/3"
accept: ["2.67", "2.667", "2.6667", "2.666"]
explanation: 'The MLE mean is $4$. The squared deviations are $4, 0, 4$, which sum to $8$, and the MLE divides by $n = 3$, giving $8/3 \approx 2.667$. Dividing by $n - 1$ would give $4$, the unbiased estimate rather than the MLE.'
```

For a **categorical** model with $K$ classes and probabilities $p_1, \dots, p_K$ summing to $1$, observing counts $c_1, \dots, c_K$ gives $\ell(p) = \sum_k c_k \log p_k$. The maximiser is again the observed frequency, $\hat{p}_k = c_k / n$. With counts $(5, 3, 2)$ out of $10$ the MLE is $(0.5, 0.3, 0.2)$ and $\ell = -10.297$; the uniform guess $(\frac13, \frac13, \frac13)$ gives $-10.986$, which is lower, as it must be.

## Losses are negative log-likelihoods

Supervised learning fits a conditional model $p(y \mid x, \theta)$, and the log-likelihood of a dataset of pairs is $\sum_i \log p(y_i \mid x_i, \theta)$. Minimising the average NLL is maximum likelihood, and several familiar losses fall out of particular choices of $p$.

**Squared error is Gaussian NLL.** Suppose $y = f_\theta(x) + \varepsilon$ with noise $\varepsilon \sim \mathcal{N}(0, \sigma^2)$ and $\sigma$ fixed. Then $-\log p(y \mid x, \theta) = \frac{(y - f_\theta(x))^2}{2\sigma^2} + \text{const}$, so minimising the NLL over $\theta$ is minimising the sum of squared errors. For the line $y = wx$ through the origin and data $(1, 2.2), (2, 3.9), (3, 6.1), (4, 7.8)$, the best slope is $\hat{w} = \frac{\sum x_i y_i}{\sum x_i^2} = \frac{59.5}{30} \approx 1.983$. Its sum of squared errors is $0.092$ (a mean squared error of $0.023$), against $1.10$ at $w = 1.8$ and $1.50$ at $w = 2.2$.

**Cross-entropy is categorical NLL.** If a classifier outputs probabilities $\hat{p}_k(x)$ and the true class is $y$, the per-sample NLL is $-\log \hat{p}_y(x)$. For two classes with $\hat{p} = P(y = 1 \mid x)$ it is the binary cross-entropy $-[y\log \hat{p} + (1-y)\log(1-\hat{p})]$. Take three samples whose true classes get predicted probabilities $0.7$, $0.8$ and $0.4$: the losses are $0.357$, $0.223$ and $0.916$, with average $0.499$. Lower is better because a higher probability on the truth means a higher likelihood.

The assumption is part of the story. Squared error corresponds to Gaussian noise of constant variance; Laplace noise gives absolute error; a model with other noise would give other losses. When data have outliers or the noise varies with $x$, the "default" loss is a modelling choice worth questioning.

```check
question: 'Minimising mean squared error is maximum likelihood under which assumption?'
choices:
  - 'The targets are $y = f_\theta(x) + \varepsilon$ with Gaussian noise $\varepsilon$ of constant variance'
  - 'The targets are binary with $P(y = 1) = f_\theta(x)$'
  - 'The noise has a Laplace distribution'
  - 'The parameter $\theta$ is uniformly distributed'
answer: 0
explanation: 'With Gaussian noise of fixed variance the NLL is a constant plus a multiple of the squared error. Binary targets give cross-entropy, Laplace noise gives absolute error, and a distribution on $\theta$ is a prior, which is the next lesson.'
```

## What to expect from the MLE

Under regularity conditions, the MLE is **consistent**, it is asymptotically **normal** (for large $n$ its sampling distribution is close to a bell curve centred at the truth, with variance shrinking like $1/n$), and among well-behaved estimators it is asymptotically as precise as any can be. It is also invariant under reparametrisation: if $\hat{\theta}$ maximises the likelihood, then $g(\hat{\theta})$ is the MLE of $g(\theta)$.

Its weakness is that it uses nothing but the data. With $3$ flips and no heads the MLE says $\hat{p} = 0$, which means "heads is impossible", and a categorical MLE assigns probability $0$ to any class that has not appeared yet. Adding prior knowledge to avoid such overconfident conclusions is what Bayesian inference does.

## Where this shows up

- **Training losses:** MSE for regression, binary and categorical cross-entropy for classification, and the next-token loss of language models are all average NLLs. The practice problems implement two of them.
- **Perplexity** is the exponential of an average NLL.
- **Logistic regression** is the Bernoulli model with $p = \sigma(w^\top x)$; its gradient has no closed-form root, so the MLE is found iteratively (gradient descent or Newton's method).
- **Fitting simple distributions** (a Gaussian to a feature, a categorical to label frequencies) is a single formula from this lesson.
