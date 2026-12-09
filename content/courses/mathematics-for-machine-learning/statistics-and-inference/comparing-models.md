---
slug: comparing-models
title: "Comparing models and running experiments"
summary: "Decide whether one model is genuinely better than another with paired tests, effect sizes and corrections for multiple comparisons, account for variation across random seeds, and design an online A/B test that cannot fool you."
estimated_minutes: 24
prerequisites: [hypothesis-testing, bootstrap]
notation: [bonferroni-threshold, effect-size-difference, false-discovery-rate, significance-level, p-value, null-hypothesis]
---

"Model B scores higher than model A" is the most common claim in machine learning, and the most often over-read. Scores come from finite test sets, a specific random seed, and usually many tries before the one that is reported. This lesson uses the tools of the last three to ask how much of a gap is real.

## Paired and unpaired comparisons

If two models are evaluated on the *same* test examples, their results are **paired**: an example that is hard for one is usually hard for the other. Comparing the two accuracies as if they came from independent samples throws that information away and gives a needlessly wide uncertainty. The paired bootstrap in the previous lesson used the pairing; a classical paired test for classifiers is next.

## McNemar's test

Record, for each test example, whether A and B were correct. Only the examples where they **disagree** can separate the models. Let $b$ be the number where A is right and B wrong, and $c$ the number where B is right and A wrong. Examples where both are right or both wrong add nothing to the difference in accuracy, which is $(b - c)/n$.

If the models were equally accurate, a disagreement would be equally likely to favour either, so under $H_0$ the count $b$ among the $b + c$ disagreements follows a **binomial** distribution (the number of successes in $b + c$ independent trials) with success probability $\frac12$. That gives an **exact test**, with p-value the chance of a split at least as lopsided as the one seen. The common approximation compares

$$\chi^2 = \frac{(|b - c| - 1)^2}{b + c}$$

to a chi-squared distribution with $1$ degree of freedom (the $-1$ is a continuity correction).

**Worked example.** On $500$ test examples, A is right and B wrong on $b = 30$, and B is right and A wrong on $c = 14$. A's accuracy is $16/500 = 0.032$ higher. The exact two-sided p-value is $0.0226$, and the approximation gives $\chi^2 = (30 - 14 - 1)^2 / 44 = 5.11$ and $p = 0.0237$. At $\alpha = 0.05$ the data are inconsistent with equal accuracy.

Compare the smaller case from the last lesson: $40$ examples with $b = 7$ and $c = 3$. The exact p-value is $0.344$, in line with the bootstrap interval for the difference, which contained zero. Winning $7$ to $3$ is not enough.

```check
question: 'In McNemar''s test comparing two classifiers on one test set, which examples carry the information about which model is better?'
choices:
  - 'All examples, equally'
  - 'Only the examples that both models get wrong'
  - 'Only the examples on which exactly one of the two models is correct'
  - 'Only the examples that both models get right'
answer: 2
explanation: 'Examples where both models are right or both are wrong contribute equally to the two accuracies, so they cancel in the difference. The difference in accuracy is $(b - c)/n$, determined entirely by the discordant examples.'
```

## Effect size

A p-value answers "is there a difference?" and not "how big?". The **effect size** reports the magnitude, such as the absolute accuracy gap $\Delta = 0.032$, or a standardised difference. For two means, **Cohen's $d$** divides the difference by the pooled standard deviation; for the serving-time example in the last lesson, $d = 4.0 / 2.03 \approx 1.97$, a very large effect. The usual labels of $0.2$ small, $0.5$ medium and $0.8$ large are rough conventions, not laws.

Significance and importance are different. With ten million test examples a gap of $0.0005$ can have $p < 0.001$ and still be irrelevant for the product; with $40$ examples a gap of $0.10$ was not significant but could matter a lot. Report $\Delta$ with a confidence interval, then decide.

```check
question: 'On a test set of ten million examples, model B beats model A by $0.0004$ in accuracy with $p < 0.001$. What is the best summary?'
choices:
  - 'B is practically much better because $p$ is tiny'
  - 'The difference is statistically distinguishable from zero but tiny, so whether it matters depends on the application'
  - 'The result is a false positive'
  - 'The p-value must be wrong, since a difference this small cannot be significant'
answer: 1
explanation: 'With enough data, even tiny differences are detectable. The p-value measures evidence against equality, not the size or value of the gap, so look at the effect size and at what an improvement of that size is worth.'
```

## Variation across random seeds

Most of the noise in deep learning comparisons comes from training, not testing. Five seeds of each model on the same data and splits gave accuracies $0.842, 0.851, 0.836, 0.847, 0.839$ for A (mean $0.843$, standard deviation $0.0060$) and $0.848, 0.846, 0.845, 0.855, 0.841$ for B (mean $0.847$, standard deviation $0.0051$). The gap in means is $0.004$, smaller than either model's seed-to-seed spread. A paired $t$ test over seeds (valid when the seed fixes the shared data order and splits) gives $p = 0.19$; an unpaired one gives $0.29$. The honest conclusion is "not distinguishable with five seeds". Report mean and spread over several seeds, and do not compare a lucky run of one model with an average run of another.

## Many comparisons

Every extra comparison is another chance to see a fluke. If $20$ comparisons have no real effect, there is a $1 - 0.95^{20} \approx 64\%$ chance of at least one $p < 0.05$. Tuning a model on a validation set against many variants, comparing on many datasets and reporting the best all count as comparisons. Two standard corrections for $m$ tests control the **family-wise error rate**, the chance of any false positive:

- **Bonferroni:** reject test $i$ if $p_i \le \alpha / m$. It is simple and conservative.
- **Holm:** sort the p-values, $p_{(1)} \le \dots \le p_{(m)}$, and reject in order while $p_{(i)} \le \alpha / (m - i + 1)$, stopping at the first failure. It is never less powerful than Bonferroni and has the same guarantee.

A weaker goal is to control the **false discovery rate** (FDR), the expected share of false positives among the rejections. The **Benjamini-Hochberg** procedure finds the largest $i$ with $p_{(i)} \le \frac{i}{m}\alpha$ and rejects the $i$ smallest p-values. It is the standard choice when screening many hypotheses (such as many features) where a few false leads are acceptable. Its guarantee assumes the p-values are independent or positively dependent.

**Worked example.** Six comparisons give p-values $0.004, 0.009, 0.013, 0.041, 0.30, 0.72$, with $\alpha = 0.05$.

| rule | thresholds for the sorted p-values | rejected |
|---|---|---|
| Bonferroni | $0.0083$ for every test | $1$ ($0.004$) |
| Holm | $0.0083,\ 0.010,\ 0.0125,\ \dots$ | $2$ (stops at $0.013 > 0.0125$) |
| Benjamini-Hochberg | $0.0083,\ 0.0167,\ 0.025,\ 0.033,\ \dots$ | $3$ (since $0.013 \le 0.025$, and $0.041 > 0.033$) |

Holm keeps Bonferroni's family-wise guarantee but uses it more efficiently; Benjamini-Hochberg rejects more because it promises less (FDR rather than FWER).

```check
question: 'You run $m = 10$ independent comparisons and want a family-wise error rate of $0.05$ using the Bonferroni correction. What per-test significance threshold do you use?'
answer: "0.005"
accept: [".005", "0.5%", "1/200"]
explanation: 'The Bonferroni threshold is $\alpha / m = 0.05 / 10 = 0.005$.'
```

## Designing an online A/B test

An **A/B test** randomly assigns units (users, sessions) to a control and a treatment and compares an outcome. Randomisation is what lets the difference be read causally, as the last lesson of this module explains. Decide the following before launch:

1. **One primary metric** and a rule to decide, so that a favourable number can't be chosen afterwards.
2. **The smallest effect worth detecting**, then the sample size (worked out below).
3. **The unit of randomisation** matching the unit of analysis, so that correlated rows (many events per user) are not treated as independent.
4. **A fixed stopping rule.**

To detect a rise of a conversion rate from $10\%$ to $11\%$ with $\alpha = 0.05$ (two-sided) and power $0.8$, the sample size per arm is

$$n \approx \frac{(z_{\alpha/2} + z_\beta)^2\,[p_1(1-p_1) + p_2(1-p_2)]}{(p_2 - p_1)^2} = \frac{2.8016^2 \cdot 0.1879}{0.01^2} \approx 14{,}749 \text{ per arm.}$$

**Peeking** breaks the last point. Check the p-value after every batch and stop at the first $p < 0.05$, and the false-positive rate climbs far above $5\%$. In a simulation of $20{,}000$ A/A tests (both arms identical, conversion $10\%$, $2000$ users per arm) with five equally spaced looks, $14.1\%$ were declared significant at some look, against $4.95\%$ for a single look at the end. If you need to stop early, use a method built for sequential monitoring that spends the error budget across looks, not the plain test on repeated data.

```check
question: 'In an A/A test (both arms identical) you check the p-value after each of five batches and stop the first time $p < 0.05$. How does the overall false-positive rate compare with $5\%$?'
choices:
  - 'It is still $5\%$, since each look uses $\alpha = 0.05$'
  - 'It is lower than $5\%$, since several chances to stop give more information'
  - 'It is higher than $5\%$, because several looks give several chances for a fluke'
  - 'It is $0\%$, since the arms are identical'
answer: 2
explanation: 'Each look has about a $5\%$ chance of a false alarm, and the chances accumulate across looks (they are correlated, so the total is below $5 \times 5\% = 25\%$; the simulation above gave $14\%$).'
```

## Where this shows up

- **Benchmark claims:** a leaderboard gap smaller than seed variation or test-set noise is not evidence of a better method; check the paired test or the interval.
- **Hyperparameter search:** picking the best of $50$ configurations by validation score is a multiple-comparison problem, and the winner's score is optimistic. Confirm it on held-out data.
- **Accuracy as a metric:** most of the comparisons above are made on accuracy, whose per-example correctness indicators are what the paired tests consume.
- **Product experimentation:** nearly every ranking, recommendation or interface change at scale goes through an A/B test with a pre-set sample size.
