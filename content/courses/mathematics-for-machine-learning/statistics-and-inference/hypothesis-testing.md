---
slug: hypothesis-testing
title: "Hypothesis tests and p-values"
summary: "Set up null and alternative hypotheses, compute test statistics and p-values for z, t, chi-squared and permutation tests, reason about type I and type II errors and power, and avoid the standard misreadings of a p-value."
estimated_minutes: 25
prerequisites: [confidence-intervals]
notation: [null-hypothesis, alternative-hypothesis, significance-level, type-ii-error-rate, p-value, student-t-quantile, sample-mean]
---

A new model scores a little higher than the old one. Is that an improvement or a lucky test set? A hypothesis test is a disciplined way to ask how surprising the data would be if nothing had changed. It does not tell you the probability that the model is better. It tells you how well the data fit the claim of no difference, and that distinction drives everything in this lesson.

## The ingredients

A test starts with two competing claims about the world.

- The **null hypothesis** $H_0$ is the default, usually "no effect" or "no difference": the new model has the same accuracy as the baseline.
- The **alternative hypothesis** $H_1$ is what you would conclude if $H_0$ is rejected. It is **two-sided** if it allows a difference in either direction ($\text{accuracy} \ne 0.80$) and **one-sided** if it names a direction ($\text{accuracy} > 0.80$). Choose before you look at the data.

Next comes a **test statistic**, a number computed from the data that measures how far they are from what $H_0$ predicts, whose distribution under $H_0$ is known or can be simulated. The **p-value** is then

$$p = P(\text{a test statistic at least as extreme as the observed one} \mid H_0 \text{ is true}).$$

Small values mean the data would be rare in a world where $H_0$ holds. A pre-chosen **significance level** $\alpha$ (often $0.05$) turns this into a rule: reject $H_0$ if $p \le \alpha$.

## A first test: one proportion

A baseline classifier has accuracy $0.80$. A new classifier is correct on $88$ of $100$ fresh test examples. Treat $0.80$ as a fixed benchmark, and let $H_0: p = 0.80$ against $H_1: p \ne 0.80$. Under $H_0$ the sample accuracy has mean $0.80$ and standard error $\sqrt{0.8 \cdot 0.2 / 100} = 0.04$. The **z statistic** counts standard errors from the null value:

$$z = \frac{\hat{p} - p_0}{\sqrt{p_0(1 - p_0)/n}} = \frac{0.88 - 0.80}{0.04} = 2.0.$$

For a standard normal, $P(|Z| \ge 2) = 0.0455$. So $p = 0.0455$ (two-sided), which is below $0.05$, and we reject $H_0$. The one-sided p-value for $H_1: p > 0.80$ is half, $0.0228$. The exact binomial test (which uses the binomial distribution: the number of correct answers in $n$ independent trials, each correct with probability $p_0$) gives $0.0453$, nearly the same. Note how borderline this is: one fewer correct answer would give $z = 1.75$ and $p = 0.080$. A p-value does not separate "real" from "not real"; it is a continuous measure of evidence.

```check
question: 'A model scores $64$ correct out of $100$ and the null hypothesis says the accuracy is $0.50$. What is the z statistic $\frac{\hat{p} - p_0}{\sqrt{p_0(1-p_0)/n}}$?'
answer: "2.8"
accept: ["2.80"]
explanation: 'The standard error under $H_0$ is $\sqrt{0.5 \cdot 0.5 / 100} = 0.05$, and the observed difference is $0.64 - 0.50 = 0.14$, so $z = 0.14 / 0.05 = 2.8$.'
```

## Comparing two groups: the t test

Suppose two serving configurations are timed on $8$ requests each, in milliseconds. Configuration A: $23, 25, 21, 27, 24, 22, 26, 25$ (mean $24.125$). Configuration B: $27, 29, 26, 31, 28, 30, 25, 29$ (mean $28.125$). $H_0$: the true means are equal.

The observed difference is $4.0$ ms. Both groups have sample variance $4.125$, so the pooled standard error of the difference is $\sqrt{4.125 \cdot (\frac18 + \frac18)} = 1.0155$ and

$$t = \frac{28.125 - 24.125}{1.0155} = 3.94, \qquad \text{df} = 8 + 8 - 2 = 14.$$

The two-sided p-value from the $t_{14}$ distribution is $0.0015$. The matching $95\%$ confidence interval for the true difference is $(1.82, 6.18)$ ms. Report the interval as well as the p-value: it shows both that zero is implausible and how large the effect plausibly is. (With equal group sizes and variances, the unequal-variance Welch version of the test gives the same numbers here; Welch is the safer default when the two variances differ.)

## A test with fewer assumptions: permutation

The $t$ test assumes roughly normal data. A **permutation test** assumes only what $H_0$ implies: if the configurations make no difference, the group labels are arbitrary, so shuffling them should give differences like the observed one.

Pool the $16$ values and consider every way of splitting them into two groups of $8$: there are $\binom{16}{8} = 12{,}870$. For each split compute the difference of group means, and count how many are at least as large in absolute value as $4.0$. The count is $42$, so

$$p = \frac{42}{12{,}870} \approx 0.0033.$$

Shuffling $10{,}000$ random relabellings gives about $0.004$, close to the exact value. The permutation p-value differs from the $t$ test's $0.0015$ because it makes no normality assumption, and both support the same conclusion. For larger datasets one samples random permutations instead of enumerating them. The idea extends to any statistic, such as a difference in AUC.

## Chi-squared tests in outline

For counts in categories, the **chi-squared test** compares observed counts $O$ with the counts $E$ expected under $H_0$, using $\chi^2 = \sum (O - E)^2 / E$. Suppose $100$ users saw page A and $30$ clicked, while $100$ saw page B and $45$ clicked. Under $H_0$ (same click rate), the pooled rate is $0.375$, giving expected clicks of $37.5$ and expected non-clicks of $62.5$ in each group. Summing $(O - E)^2/E$ over all four cells gives $2 \times \frac{7.5^2}{37.5} + 2 \times \frac{7.5^2}{62.5} = 3 + 1.8$, so $\chi^2 = 4.8$ with $1$ degree of freedom and $p = 0.028$. This is the same test as the two-proportion $z$ test, since $z^2 = \chi^2$.

## Errors, power and sample size

A test can be wrong in two ways.

| | $H_0$ true | $H_1$ true |
|---|---|---|
| reject $H_0$ | **type I error**, probability $\alpha$ | correct, probability $1 - \beta$ (**power**) |
| do not reject $H_0$ | correct | **type II error**, probability $\beta$ |

The significance level $\alpha$ is the type I error rate you choose. The type II error rate $\beta$ depends on how large the true effect is, how noisy the data are, $n$, and $\alpha$. **Power** $1 - \beta$ is the probability of detecting an effect that really exists.

Take a two-group comparison where the true difference is half a standard deviation (an effect of $d = 0.5$). Simulating $20{,}000$ experiments with $t$ tests at $\alpha = 0.05$ gives power $0.15$ with $8$ per group, $0.48$ with $30$ per group, and $0.81$ with $64$ per group. When the true difference is zero, the test rejected in $4.8\%$ of simulated experiments with $30$ per group, matching $\alpha$. A normal-approximation formula for the group size needed for power $0.8$ is

$$n \approx \frac{2\,(z_{\alpha/2} + z_{\beta})^2}{d^2} = \frac{2\,(1.96 + 0.84)^2}{0.25} \approx 63,$$

very close to the simulated $64$. An underpowered test that fails to reject proves very little, since it would have missed a real effect most of the time.

```check
question: 'With $\alpha = 0.05$ and $H_0$ actually true, what is the probability that a correctly performed test rejects $H_0$?'
choices:
  - '$0.05$'
  - '$0.95$'
  - '$0.80$, the usual power'
  - 'It depends on the sample size'
answer: 0
explanation: 'The significance level is by construction the probability of rejecting a true null hypothesis. A larger sample does not change it; it changes the power against a false null. The value $0.95$ is the probability of not rejecting a true null.'
```

```check
question: 'Which change increases the power of a two-sample test, other things equal?'
choices:
  - 'A larger sample in each group'
  - 'A smaller true effect'
  - 'Noisier measurements'
  - 'A smaller significance level $\alpha$'
answer: 0
explanation: 'More data reduces the standard error and makes the effect easier to see. A smaller effect or noisier data make it harder to see, and lowering $\alpha$ makes the rejection rule stricter, which trades fewer type I errors for more type II errors.'
```

## What a p-value is not

- **It is not the probability that $H_0$ is true.** It is computed assuming $H_0$ is true. The probability of a hypothesis given the data needs a prior and a Bayesian analysis.
- **It is not the probability that the result is due to chance**, and it does not give the chance that you would replicate it.
- **It is not the size or importance of the effect.** With enough data a trivial difference gets $p < 0.001$; with little data a large effect gets $p = 0.2$.
- **$p > \alpha$ does not show that $H_0$ is true.** It may simply mean the test lacked power. Say "no evidence of a difference at this sample size", and look at the interval.
- **Many comparisons and data-dependent choices break the guarantee.** If you test $20$ comparisons in which nothing is going on, the chance of at least one $p < 0.05$ is $1 - 0.95^{20} \approx 0.64$. Choosing the test or the subgroup after seeing the data inflates false positives in the same way.

```check
question: 'A test returns $p = 0.03$. Which reading is correct?'
choices:
  - 'There is a $3\%$ probability that $H_0$ is true'
  - 'If $H_0$ were true, data at least this extreme would occur about $3\%$ of the time'
  - 'The effect is large enough to matter in practice'
  - 'There is a $97\%$ chance that the result will replicate'
answer: 1
explanation: 'A p-value is a probability about the data computed under $H_0$. It says nothing directly about the probability of $H_0$ itself, the practical size of the effect, or replication.'
```

## Where this shows up

- **Model comparison:** deciding whether a gain on a benchmark is more than test-set noise, covered next with paired tests.
- **A/B tests** of ranking, recommendation or UI changes, where power and sample size must be planned before launch.
- **Feature selection and ablations:** many tests at once, which brings the multiple-comparison problem of the next lesson.
- **Data and drift monitoring:** a two-sample test between training and production feature distributions flags drift, though with large samples almost anything becomes "significant", so effect size matters.
