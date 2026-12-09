---
slug: confidence-intervals
title: "Confidence intervals"
summary: "Build confidence intervals for means and proportions with normal and t approximations and the Wilson interval, interpret them correctly as statements about a procedure, and plan a sample size for a target width."
estimated_minutes: 22
prerequisites: [estimators, continuous-distributions]
notation: [confidence-interval-mean, student-t-quantile, confidence-level, standard-error, sample-mean, sample-variance]
---

A test accuracy of $0.87$ sounds precise, but it came from one sample of examples. Another sample would give $0.84$ or $0.90$. A point estimate hides this; an interval makes it visible. A confidence interval reports a range of parameter values that the data do not rule out, along with how often the procedure that built it succeeds.

## What a confidence interval means

A **confidence interval** (CI) procedure is a rule that turns a dataset into an interval $[L, U]$. Its **confidence level** $1 - \alpha$ (commonly $0.95$, so $\alpha = 0.05$) is the **coverage**: in repeated sampling, a fraction $1 - \alpha$ of the intervals it produces contain the true parameter.

The randomness is in the interval, not the parameter. Before the data are collected, $L$ and $U$ are random and $\theta$ is fixed. After the data are in, your particular interval either contains $\theta$ or does not, and you do not know which. "95%" describes the long-run reliability of the recipe. This differs from a Bayesian credible interval, which is a probability statement about $\theta$ given the data and a prior.

## The normal-approximation interval for a mean

Recall that $\bar{x}$ has standard error $\sigma / \sqrt{n}$ and, for moderately large $n$, an approximately **normal** sampling distribution (the bell-shaped distribution; the standard normal has mean $0$ and variance $1$) (the central limit theorem from the probability module). A normal variable lies within $1.96$ standard deviations of its mean $95\%$ of the time, so

$$\bar{x} \pm z_{\alpha/2}\,\frac{s}{\sqrt{n}}, \qquad z_{0.025} \approx 1.96,\quad z_{0.05} \approx 1.645,\quad z_{0.005} \approx 2.576,$$

where $z_{\alpha/2}$ cuts off probability $\alpha/2$ in each tail of the standard normal, and $s$ stands in for the unknown $\sigma$. The quantity after the $\pm$ is the **margin of error**. Increasing the confidence level widens the interval; increasing $n$ narrows it, at the rate $1/\sqrt{n}$.

```check
question: 'A sample has $n = 100$, $\bar{x} = 50$ and $s = 15$. What is the margin of error of the $95\%$ normal-approximation interval?'
answer: "2.94"
accept: ["2.9", "1.96*1.5"]
explanation: 'The standard error is $15/\sqrt{100} = 1.5$, so the margin is $1.96 \times 1.5 = 2.94$ and the interval is about $(47.06, 52.94)$.'
```

## Student's $t$ for small samples

Replacing $\sigma$ by $s$ adds uncertainty, because $s$ is itself a noisy estimate, and the normal interval then undercovers. When the data are roughly normal, $(\bar{x} - \mu)/(s/\sqrt{n})$ follows a **Student's $t$** distribution with $n - 1$ degrees of freedom, and the interval becomes

$$\bar{x} \pm t_{n-1,\,\alpha/2}\,\frac{s}{\sqrt{n}}.$$

The $t$ critical values are larger than $1.96$ for small samples and approach it as $n$ grows. For a $95\%$ interval:

| degrees of freedom | 1 | 2 | 5 | 10 | 30 | 100 |
|---|---|---|---|---|---|---|
| $t_{\text{df},\,0.025}$ | 12.71 | 4.30 | 2.571 | 2.228 | 2.042 | 1.984 |

**Worked example.** Eight accuracy measurements from repeated training runs on fresh splits: $0.82, 0.85, 0.79, 0.88, 0.84, 0.81, 0.86, 0.83$. Then $\bar{x} = 0.835$, $s = 0.0288$, and $\operatorname{SE} = 0.0288/\sqrt{8} = 0.0102$. With $t_{7,\,0.025} = 2.365$ the margin is $0.0241$ and the interval is $(0.811, 0.859)$. The normal interval would use $1.96$ and give the narrower $(0.815, 0.855)$, claiming more precision than eight numbers can support. (Cross-validation folds share training data and are not independent, so the method assumes measurements from separate runs; treat the numbers here as an illustration.)

A simulation confirms the difference: from $10{,}000$ normal datasets of size $8$, the $t$ interval covered the true mean in $95.0\%$ of them and the $1.96$ interval in only $91.3\%$.

```check
question: 'Why is the critical value from the $t$ distribution larger than $1.96$ for a sample of size $8$?'
choices:
  - 'Because the confidence level is higher'
  - 'Because the standard deviation is estimated from a small sample, which adds uncertainty the interval must account for'
  - 'Because the mean is biased for small samples'
  - 'Because $t$ intervals are shifted to the right'
answer: 1
explanation: 'The confidence level is the same $95\%$. The extra width compensates for using $s$ in place of the unknown $\sigma$; with large $n$ the estimate $s$ is reliable and $t$ approaches $1.96$. The sample mean is unbiased at any $n$.'
```

## Intervals for proportions

For a classifier that gets $k$ of $n$ test examples right, $\hat{p} = k/n$ is a sample mean of $0/1$ outcomes with variance $p(1-p)$. The **Wald** interval plugs in $\hat{p}$:

$$\hat{p} \pm z_{\alpha/2}\sqrt{\frac{\hat{p}(1-\hat{p})}{n}}.$$

For $87$ correct out of $100$ it gives $(0.804, 0.936)$. It fails near $0$ and $1$ and for small $n$. With $19$ of $20$ correct it gives $(0.854, 1.046)$, a probability above $1$; with $20$ of $20$ its width is exactly $0$, claiming certainty.

The **Wilson** interval collects every $p$ for which $\hat{p}$ lies within $z$ standard errors computed at $p$ itself, rather than at $\hat{p}$. Solving that condition gives:

$$\frac{\hat{p} + \frac{z^2}{2n} \pm z\sqrt{\frac{\hat{p}(1-\hat{p})}{n} + \frac{z^2}{4n^2}}}{1 + \frac{z^2}{n}}.$$

It stays inside $[0, 1]$ and recentres toward $\frac12$. For $87/100$ it is $(0.790, 0.922)$; for $19/20$ it is $(0.764, 0.991)$; for $0/20$ it is $(0, 0.161)$. The coverage difference is large. If the true accuracy is $0.95$ and $n = 20$, summing exact binomial probabilities shows that the Wald interval covers the truth in only $63.9\%$ of datasets and the Wilson interval in $92.5\%$. At $n = 100$ the figures are $87.7\%$ and $96.6\%$. Prefer Wilson (or an exact interval) for accuracies near the extremes or for small test sets.

## Planning the sample size

Because the margin is $z\sqrt{p(1-p)/n}$, you can solve for the $n$ that achieves a target margin $m$:

$$n \ge \frac{z^2\,p(1-p)}{m^2}.$$

If $p$ is unknown, use the worst case $p = 0.5$, where $p(1-p) = 0.25$. For a $95\%$ interval with margin $\pm 0.02$ this gives $n \ge 1.96^2 \cdot 0.25 / 0.02^2 \approx 2401$. If you already expect accuracy near $0.87$, $n \ge 1086.2$, so $1087$ examples. Halving the margin to $\pm 0.01$ needs four times as many: $9604$. For a mean the analogue is $n \ge (z\sigma / m)^2$, where $\sigma$ must come from a pilot study or an educated guess.

```check
question: 'Using the worst case $p = 0.5$ and $z = 1.96$, what is the smallest whole number of test examples that gives a $95\%$ interval for accuracy with margin of error at most $0.03$?'
answer: "1068"
accept: ["1,068"]
explanation: 'Compute $\frac{1.96^2 \times 0.25}{0.03^2} = \frac{0.9604}{0.0009} \approx 1067.1$. Round up, since $1067$ examples would give a margin slightly larger than $0.03$.'
```

## Misreadings to avoid

- **"There is a $95\%$ probability that $\theta$ lies in $(0.811, 0.859)$."** Under the frequentist reading, this specific interval either covers $\theta$ or not. The $95\%$ belongs to the method.
- **"$95\%$ of the data lie in the interval."** The interval concerns the parameter, not individual observations; a data range would be far wider ($s$ rather than $s/\sqrt{n}$).
- **"A new sample's estimate falls in the interval with probability $95\%$."** It does not: a new estimate varies around the true value, not around your sample's estimate.
- **"Overlapping intervals mean no difference."** Two overlapping $95\%$ intervals can still correspond to a real difference; compare models with a method built for the difference, as in the lessons that follow.
- **A narrow interval means a correct answer.** An interval only reflects sampling noise. A biased estimate from an unrepresentative test set can be tightly wrong.

```check
question: 'A $95\%$ confidence interval for a model''s accuracy is $(0.84, 0.90)$. Which statement is the correct reading?'
choices:
  - 'The true accuracy lies in $(0.84, 0.90)$ with probability $0.95$'
  - 'Intervals built this way from repeated test sets would contain the true accuracy about $95\%$ of the time'
  - '$95\%$ of future predictions will be correct'
  - 'The true accuracy is $0.87$ with probability $0.95$'
answer: 1
explanation: 'Coverage is a property of the procedure over repeated samples. The first choice treats the fixed parameter as random, which is the credible-interval reading and requires a prior. The third and fourth confuse the interval with predictions and point values.'
```

## Where this shows up

- **Reporting evaluation metrics:** a test accuracy or error rate should come with an interval, especially for small test sets.
- **Choosing test-set size:** the sample-size formula says how many labelled examples a metric needs before differences of a given size can be seen.
- **Comparing models and experiments:** intervals for a difference and the bootstrap in the next lesson extend these ideas to metrics with no simple formula.
- **Averaging over seeds:** the $t$ interval is the standard summary of a handful of training runs.
