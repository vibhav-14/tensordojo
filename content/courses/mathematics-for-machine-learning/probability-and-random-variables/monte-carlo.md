---
slug: monte-carlo
title: "Monte Carlo estimation and sampling methods"
summary: "Estimate expectations and integrals by averaging samples, quantify the error, reduce it with importance sampling and weights, measure effective sample size, and draw from awkward distributions by rejection sampling."
estimated_minutes: 16
prerequisites: [limit-theorems, transforming-random-variables]
notation: [monte-carlo-estimate, importance-weight, expectation-under]
---

Many quantities in ML are expectations we cannot compute exactly: an average over all possible data, a sum over exponentially many configurations, an integral without a closed form. **Monte Carlo** methods replace the exact calculation by an average over random samples, and the theorems of the previous lessons tell us how good it is.

## The Monte Carlo estimator

To estimate $\mu = \mathbb{E}_{x \sim p}[f(x)]$, draw $x_1, \dots, x_n$ independently from $p$ and average:

$$\hat{\mu}_n = \frac1n\sum_{i=1}^{n} f(x_i)$$

This is a sample mean of i.i.d. variables $f(x_i)$, so everything we know applies:

- it is **unbiased**: $\mathbb{E}[\hat{\mu}_n] = \mu$;
- it is **consistent**: $\hat\mu_n \to \mu$ by the law of large numbers;
- its standard error is $\sigma_f/\sqrt{n}$, where $\sigma_f^2 = \operatorname{Var}(f(x))$, and the error is approximately normal by the CLT.

The error shrinks like $1/\sqrt{n}$ **regardless of the dimension** of $x$, which is why sampling beats grid-based integration in high dimensions. Probabilities are expectations of indicators, so they are estimated by frequencies.

**Example.** To estimate $P(Z > 2)$ for a standard normal $Z$ (true value $0.02275$), draw $n = 10\,000$ samples and count the fraction above $2$. Each indicator has variance $0.02275 \cdot 0.97725 \approx 0.0222$, so the standard error is $\sqrt{0.0222/10\,000} \approx 0.0015$, a relative error of about $6.6\%$. Nine out of ten estimates will land between about $0.020$ and $0.025$.

```check
question: 'A Monte Carlo estimate averages $n = 400$ samples of a function $f(x)$ whose standard deviation is $\sigma_f = 2$. What is its standard error?'
answer: "0.1"
accept: [".1", "0.10", "1/10"]
explanation: '$\sigma_f/\sqrt{n} = 2/\sqrt{400} = 2/20 = 0.1$. Quadrupling to $n = 1600$ would halve it to $0.05$.'
```

## Rare events and importance sampling

Plain Monte Carlo struggles with rare events. For $P(Z > 3) = 0.00135$ with $n = 10\,000$ draws we expect only about $13$ hits, and the standard error $\approx 3.7 \times 10^{-4}$ is $27\%$ of the answer.

**Importance sampling** fixes this by drawing from a different **proposal** distribution $q$ that puts more samples where the integrand matters, and correcting by a ratio. For any $q$ that is positive wherever $p\,f$ is non-zero,

$$\mathbb{E}_{x \sim p}[f(x)] = \int f(x)\,p(x)\,dx = \int f(x)\,\frac{p(x)}{q(x)}\,q(x)\,dx = \mathbb{E}_{x \sim q}\big[w(x)\,f(x)\big], \qquad w(x) = \frac{p(x)}{q(x)}$$

so we sample $x_i \sim q$ and average $w(x_i)f(x_i)$. The $w$ are **importance weights**: a sample that is over-represented in $q$ relative to $p$ gets a weight below $1$.

**Example.** Estimate $P(Z > 3)$ with the proposal $q = \mathcal{N}(3, 1)$, centred on the rare region. The weight is $w(x) = \phi(x)/\phi(x - 3) = e^{-3x + 4.5}$. A sample at $x = 3$ has weight $e^{-4.5} \approx 0.0111$ and at $x = 3.5$ only $e^{-6} \approx 0.0025$: samples beyond $3$ are common under $q$ but rare under $p$, so each counts for little. Averaging $\mathbb{1}[x_i > 3]\,w(x_i)$ over $n = 10\,000$ samples gave, in a repeated simulation, a standard error of about $2.5 \times 10^{-5}$ against $3.7 \times 10^{-4}$ for plain sampling: roughly the accuracy of $200$ times more plain samples.

A poor proposal does the opposite. If $q$ has lighter tails than $p$, a rare sample can have an enormous weight and the estimator's variance can be infinite. The proposal should cover the region where $|f|\,p$ is large and have tails at least as heavy as $p$.

```check
question: 'The target is $p(x) = 2e^{-2x}$ (an exponential with rate $2$) and the proposal is $q(x) = e^{-x}$ (rate $1$), for $x \ge 0$. What is the importance weight $w(1) = p(1)/q(1)$, to three decimal places?'
answer: "0.736"
accept: ["0.7358", "0.74", "2/e", "2e^-1"]
explanation: '$w(x) = 2e^{-2x}/e^{-x} = 2e^{-x}$, so $w(1) = 2/e \approx 0.7358$.'
```

### Normalised weights and effective sample size

Often $p$ is known only up to a constant. Then use **self-normalised** importance sampling, dividing by the sum of the weights:

$$\hat\mu = \frac{\sum_i w_i f(x_i)}{\sum_i w_i}$$

It is slightly biased but consistent, and needs only $\tilde{w} \propto p/q$. Its reliability depends on how even the weights are. The **effective sample size**

$$n_{\text{eff}} = \frac{\left(\sum_i w_i\right)^2}{\sum_i w_i^2}$$

equals $n$ when all weights are equal, and falls towards $1$ when one weight dominates. For weights $(4, 0.5, 0.25, 0.25)$, $n_{\text{eff}} = 25/16.375 \approx 1.53$: four samples, but only about one and a half samples' worth of information. A low $n_{\text{eff}}$ is the warning sign that the proposal is a poor match.

## Rejection sampling

To draw exactly from a density $p$ that we can evaluate but not sample, find an easy proposal $q$ and a constant $M$ with $p(x) \le M\,q(x)$ everywhere. Then:

1. draw $x \sim q$ and $u \sim \mathcal{U}(0, 1)$;
2. accept $x$ if $u \le \dfrac{p(x)}{M\,q(x)}$, otherwise discard it and repeat.

The accepted draws have density exactly $p$. The overall acceptance rate is $1/M$, so a tight $M$ matters.

**Example.** The error-rate density $p(x) = 3(1 - x)^2$ on $[0, 1]$ with the uniform proposal $q = 1$ and $M = 3$: accept $x$ with probability $(1-x)^2$. A simulation of $200\,000$ proposals accepted $33.5\%$, close to $1/3$, and the accepted values have mean $0.250$, the true mean. In many dimensions $M$ explodes, so rejection sampling is mostly a building block inside other methods; the next lesson gives a method that scales.

```check
question: 'You sample from a target density $p$ using a proposal $q$ with $p(x) \le 5\,q(x)$ for all $x$ (and this bound is tight). On average, how many proposals are needed per accepted sample?'
answer: "5"
accept: ["5.0", "five"]
explanation: 'The acceptance probability is $1/M = 1/5$, so on average $M = 5$ proposals are needed for each accepted sample.'
```

## Variance reduction, in outline

- **Antithetic variates:** pair each sample with a mirror image (for symmetric $p$, use $x$ and $-x$) so that errors partly cancel.
- **Control variates:** subtract a function $g$ with a known mean that is correlated with $f$: estimate $\mathbb{E}[f - g] + \mathbb{E}[g]$, which has lower variance when $f$ and $g$ move together. Baselines in policy-gradient methods are control variates.
- **Stratification:** split the domain into regions and sample each, removing the between-region variance.

## Importance ratios in reinforcement learning

Off-policy reinforcement learning evaluates one policy using data collected by another. The weight is a ratio of action probabilities, $\pi(a \mid s)/b(a \mid s)$, the same $p/q$ as above, with $\pi$ the policy being evaluated and $b$ the behaviour policy that collected the data. Long trajectories multiply many such ratios, which makes the weights high-variance, and that is exactly the problem that clipping tricks in modern policy optimisation try to tame.
