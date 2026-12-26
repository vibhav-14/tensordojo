---
slug: bayesian-inference
title: "Bayesian inference and MAP estimation"
summary: "Combine a prior with a likelihood to get a posterior, use conjugate priors such as beta-binomial and normal-normal, compute MAP estimates and credible intervals, and read L2 and L1 regularisation as Gaussian and Laplace priors."
estimated_minutes: 26
prerequisites: [maximum-likelihood, bayes-rule]
labs: [bayes-updater]
notation: [posterior-density, map-estimate, posterior-predictive, mle-estimate, likelihood-function, log-likelihood]
---

Maximum likelihood treats the parameter as an unknown constant and asks which value best explains the data. Bayesian inference adds a second ingredient: what you believed about the parameter before seeing the data. Beliefs and evidence are combined by Bayes' rule, and the result is a whole distribution over the parameter rather than a single number.

## Bayes' rule for a parameter

Recall Bayes' rule for events: $P(A \mid B) = P(B \mid A)P(A) / P(B)$. Apply it with $A$ a value of the parameter $\theta$ and $B$ the observed dataset $\mathcal{D}$:

$$p(\theta \mid \mathcal{D}) = \frac{p(\mathcal{D} \mid \theta)\,p(\theta)}{p(\mathcal{D})} \;\propto\; p(\mathcal{D} \mid \theta)\,p(\theta).$$

The pieces have names. $p(\theta)$ is the **prior**, your uncertainty about $\theta$ before the data. $p(\mathcal{D} \mid \theta)$ is the **likelihood** from the last lesson. $p(\theta \mid \mathcal{D})$ is the **posterior**, the updated uncertainty. The denominator $p(\mathcal{D})$ does not depend on $\theta$; it only rescales the product so that the posterior integrates to $1$, which is why "proportional to" is usually enough.

In the Bayesian reading, probability measures how strongly the model and prior beliefs support a claim, so a statement like "$\theta$ lies in this range with probability $0.9$" is meaningful once $\theta$ has a distribution. In the frequentist reading used in the earlier lessons, $\theta$ is a fixed unknown number and probabilities describe what repeated sampling would produce. Both are internally consistent. They answer different questions, and we meet the contrast again at the end.

## Beta-binomial: a worked example

Return to the coin, with $\theta = P(\text{heads})$ between $0$ and $1$. A convenient prior is the **beta distribution** $\text{Beta}(a, b)$, whose density is proportional to $\theta^{a-1}(1-\theta)^{b-1}$ on $[0, 1]$. Its mean is $a/(a+b)$. With $a = b = 2$ it is a gentle bump at $\tfrac12$: a belief that the coin is probably close to fair, without being sure.

With $k$ heads in $n$ flips the likelihood is proportional to $\theta^{k}(1-\theta)^{n-k}$. Multiply by the prior and collect powers:

$$p(\theta \mid \mathcal{D}) \propto \theta^{a + k - 1}(1-\theta)^{b + n - k - 1}, \qquad\text{so}\qquad \theta \mid \mathcal{D} \sim \text{Beta}(a + k,\ b + n - k).$$

The posterior is in the same family as the prior. A prior with this property is **conjugate** to the likelihood, which makes the update a matter of adding counts: $a$ and $b$ behave like earlier observations of heads and tails.

For $7$ heads in $10$ flips and a $\text{Beta}(2, 2)$ prior, the posterior is $\text{Beta}(9, 5)$. Several summaries:

- **Posterior mean:** $\frac{9}{9 + 5} = \frac{9}{14} \approx 0.643$.
- **MAP** (the mode, the posterior's highest point): $\frac{9 - 1}{9 + 5 - 2} = \frac{8}{12} \approx 0.667$.
- **MLE** (ignoring the prior): $\frac{7}{10} = 0.7$.
- **95% credible interval** (the central region holding $95\%$ of the posterior): $(0.386, 0.861)$, computed from the $2.5\%$ and $97.5\%$ quantiles of $\text{Beta}(9, 5)$. The posterior standard deviation is $0.124$.

The prior pulls the estimate from $0.7$ toward $0.5$. As data accumulate, the pull fades. With $70$ heads in $100$ flips the posterior is $\text{Beta}(72, 32)$, with mean $0.692$, MAP $0.696$ and a $95\%$ credible interval of $(0.601, 0.777)$; the choice of prior has nearly stopped mattering. With a flat $\text{Beta}(1, 1)$ prior and the first dataset, the posterior is $\text{Beta}(8, 4)$ and its interval $(0.390, 0.891)$ is wider, as it should be.

In the lab, pick **Unknown coin**. It keeps eleven candidate values of $\theta$, so the posterior is a row of bars and each update is a sum instead of an integral. Load the $7$ heads in $10$ flips to get the $\text{Beta}(9, 5)$ posterior, then raise $a$ and $b$ together and watch a stubborn prior hold the bars near $\tfrac12$. With $a = b = 1$, a single head rules out $\theta = 0$ for good.

```lab
key: bayes-updater
```

```check
question: 'A coin has a $\text{Beta}(1, 1)$ (uniform) prior on $P(\text{heads})$. After $4$ heads and $6$ tails, what is the posterior?'
choices:
  - '$\text{Beta}(4, 6)$'
  - '$\text{Beta}(5, 7)$'
  - '$\text{Beta}(6, 4)$'
  - '$\text{Beta}(10, 10)$'
answer: 1
explanation: 'Add the observed counts to the prior parameters: $a + k = 1 + 4 = 5$ and $b + n - k = 1 + 6 = 7$. The first choice forgets the prior counts, the third swaps heads and tails.'
```

```check
question: 'For a $\text{Beta}(9, 5)$ posterior, what is the MAP estimate (the mode), $\frac{a-1}{a+b-2}$?'
answer: "2/3"
accept: ["8/12", "0.667", "0.6667", "0.666", "0.67"]
explanation: 'With $a = 9$ and $b = 5$, the mode is $\frac{8}{12} = \frac{2}{3} \approx 0.667$. The posterior mean, $\frac{9}{14}$, is a different summary.'
```

## Posterior mean, MAP and credible intervals

A posterior can be summarised in several ways. The **posterior mean** minimises expected squared error. The **MAP estimate** $\hat{\theta}_{\text{MAP}}$ is the maximiser of the posterior, and since $p(\mathcal{D})$ does not depend on $\theta$,

$$\hat{\theta}_{\text{MAP}} = \arg\max_\theta \big[\log p(\mathcal{D} \mid \theta) + \log p(\theta)\big] = \arg\max_\theta\, \big[\ell(\theta) + \log p(\theta)\big].$$

This is maximum likelihood plus a penalty from the prior, and it needs no integral. A flat prior makes it the MLE. A **credible interval** holds the posterior mass: a $95\%$ credible interval is a range into which $\theta$ falls with probability $0.95$, given the model, the prior and the data. That is a probability statement about $\theta$, which is not what a confidence interval says (see the next lesson).

```check
question: 'Which statement about a $95\%$ Bayesian credible interval is correct?'
choices:
  - 'Given the model, the prior and the observed data, the parameter lies in the interval with posterior probability $0.95$'
  - '$95\%$ of the data points lie in the interval'
  - 'If the experiment were repeated many times, $95\%$ of datasets would produce the same interval'
  - 'The interval is always the same as the frequentist interval'
answer: 0
explanation: 'A credible interval is a statement about the posterior distribution of the parameter. It is not about data points, and it generally differs from a frequentist interval, particularly when the prior is informative or the sample is small.'
```

## Normal-normal: precision-weighted averaging

Suppose observations are $\mathcal{N}(\mu, \sigma^2)$ with $\sigma^2$ known, and the prior on $\mu$ is $\mathcal{N}(\mu_0, \tau^2)$. Define **precision** as the reciprocal of variance. The posterior is again normal, with

$$\frac{1}{\tau_n^2} = \frac{1}{\tau^2} + \frac{n}{\sigma^2}, \qquad \mu_n = \tau_n^2\left(\frac{\mu_0}{\tau^2} + \frac{n\bar{x}}{\sigma^2}\right).$$

Precisions add, and the posterior mean is an average of the prior mean and the sample mean, weighted by their precisions. Take $\mu_0 = 0$, $\tau^2 = 4$, $\sigma^2 = 9$, and $n = 4$ observations with $\bar{x} = 3$. The posterior precision is $\frac14 + \frac49 = \frac{25}{36}$, so $\tau_n^2 = 1.44$. The data carry weight $\frac{4/9}{25/36} = 0.64$, so $\mu_n = 0.64 \cdot 3 + 0.36 \cdot 0 = 1.92$. The estimate sits between the prior mean $0$ and the data mean $3$, closer to the data because they are more precise, and the posterior variance $1.44$ is smaller than either source alone.

## Regularisation is a prior

Take a linear model $y = wx + \varepsilon$ with Gaussian noise of variance $\sigma^2$ and a Gaussian prior $w \sim \mathcal{N}(0, \tau^2)$ that favours small weights. The negative log-posterior, up to constants, is

$$\frac{1}{2\sigma^2}\sum_i (y_i - w x_i)^2 + \frac{1}{2\tau^2} w^2.$$

Multiplying by $2\sigma^2$ gives the **ridge** objective $\sum_i (y_i - w x_i)^2 + \lambda w^2$ with $\lambda = \sigma^2 / \tau^2$. So **$L_2$ regularisation is MAP estimation under a zero-mean Gaussian prior**, and a stronger belief in small weights (smaller $\tau^2$) means a larger $\lambda$. In one dimension the minimiser is $\hat{w} = \frac{\sum x_i y_i}{\sum x_i^2 + \lambda}$. With the data $(1, 2.2), (2, 3.9), (3, 6.1), (4, 7.8)$, where $\sum xy = 59.5$ and $\sum x^2 = 30$:

| $\lambda$ | $\hat{w}$ |
|---|---|
| 0 (MLE) | 1.983 |
| 1 | 1.919 |
| 10 | 1.488 |
| 30 | 0.992 |

A **Laplace** prior $p(w) \propto e^{-|w|/b}$ has $-\log p(w) = |w|/b + \text{const}$, which gives an absolute-value penalty: **$L_1$ regularisation is MAP under a Laplace prior**, with $\lambda = 2\sigma^2/b$ in the same normalisation. The Laplace prior is sharply peaked at zero, which is why the $L_1$ MAP estimate often has coordinates exactly equal to zero.

Treat this as an interpretation, not a claim that a regularised network is a Bayesian model. MAP is a point estimate; a fully Bayesian analysis would keep the whole posterior.

```check
question: 'Ridge regression ($L_2$ penalty) is the MAP estimate under which prior on the weights?'
choices:
  - 'A zero-mean Gaussian'
  - 'A zero-mean Laplace'
  - 'A uniform prior on the whole real line'
  - 'A beta distribution'
answer: 0
explanation: 'The negative log of a zero-mean Gaussian is proportional to $w^2$, the $L_2$ penalty. A Laplace prior gives the $L_1$ penalty, and a flat prior adds no penalty at all, leaving the MLE.'
```

## Posterior predictive

To predict a new observation $x^*$, a Bayesian averages the model's prediction over the posterior instead of plugging in one parameter:

$$p(x^* \mid \mathcal{D}) = \int p(x^* \mid \theta)\,p(\theta \mid \mathcal{D})\,d\theta.$$

For the coin with posterior $\text{Beta}(9, 5)$ the probability that the next flip is heads is $\mathbb{E}[\theta \mid \mathcal{D}] = 9/14 \approx 0.643$, not the plug-in $0.7$. The difference matters most for small data. After $3$ flips with no heads, the MLE predicts that heads has probability $0$, while a $\text{Beta}(2, 2)$ prior leads to a $\text{Beta}(2, 5)$ posterior and a predictive probability of $2/7 \approx 0.286$. The prior prevents the absurd conclusion that heads is impossible.

## Bayesian and frequentist uncertainty

The two schools put the randomness in different places. A frequentist treats the parameter as fixed and the data as random, and judges a procedure by how it behaves across hypothetical repeated datasets. A Bayesian treats the observed data as fixed and the parameter as uncertain, and reports a posterior. With plenty of data and a mild prior the answers nearly coincide; with little data the prior matters, and a good analysis states it and checks how sensitive the conclusion is to it.

## Where this shows up

- **Weight decay and $L_1$ penalties** are priors in disguise, which explains what the regularisation strength means.
- **Smoothed estimates** such as add-one (Laplace) smoothing in naive Bayes text models are posterior means with a beta prior (for two classes) or its multi-class generalisation, the Dirichlet.
- **Bayesian optimisation** and **Thompson sampling** in bandits maintain a posterior over unknowns and act on samples from it.
- **Calibration of uncertainty:** posterior predictive distributions are the Bayesian answer to "how sure is the model", though approximating them for large networks is an open practical problem.
