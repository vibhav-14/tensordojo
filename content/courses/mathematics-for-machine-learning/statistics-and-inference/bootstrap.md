---
slug: bootstrap
title: "The bootstrap"
summary: "Estimate standard errors and confidence intervals for any statistic by resampling the data with replacement, compare two models with a paired bootstrap, and recognise when the bootstrap is unreliable."
estimated_minutes: 20
prerequisites: [confidence-intervals]
notation: [bootstrap-dataset, bootstrap-replicate, bootstrap-count, standard-error]
---

The formulas in the last lesson work for means and proportions. What is the standard error of a median, of an F1 score, of the difference between two models' accuracies, or of the 99th-percentile latency? Deriving a formula for each statistic is hard or impossible. The **bootstrap** replaces algebra with computation, using one idea: your sample is the best available picture of the population, so resample from it.

## The idea

A sampling distribution describes what the statistic would do across many datasets drawn from the population. You cannot draw new datasets, but you can draw new datasets from the sample itself. A **bootstrap dataset** $\mathcal{D}^{*b}$ is built by drawing $n$ examples from the original $n$, **with replacement**: each draw picks any original example with probability $\frac1n$, so some examples appear several times and others not at all. Computing the statistic on each gives a **bootstrap replicate** $\hat{\theta}^{*b}$.

The recipe, for a number of resamples $B$ (thousands is typical):

1. For $b = 1, \dots, B$: draw $n$ indices uniformly with replacement, form $\mathcal{D}^{*b}$, and compute $\hat{\theta}^{*b}$.
2. The **bootstrap standard error** is the standard deviation of $\hat{\theta}^{*1}, \dots, \hat{\theta}^{*B}$.
3. A **percentile interval** at $95\%$ is the range from the $2.5\%$ to the $97.5\%$ quantile of the replicates.

The spread of the replicates around $\hat{\theta}$ stands in for the spread of $\hat{\theta}$ around $\theta$. No formula for the statistic is needed, only the ability to compute it.

## Worked example: a median

Use the nine request times from the first lesson: $12, 14, 15, 15, 17, 18, 20, 22, 95$ ms, with median $17$ and mean $25.33$. One resample drawn with a seeded generator contains $12, 14, 15, 17, 17, 20, 22, 95, 95$: the $17$ and the $95$ each appear twice, while the $18$ and one of the $15$s are missing. Its median is $17$. Another resample gives a median of $15$, another $17$.

Repeating $B = 10{,}000$ times with a fixed seed:

| statistic | observed | bootstrap SE | $95\%$ percentile interval |
|---|---|---|---|
| median | 17 | 3.46 | $(14, 22)$ |
| mean | 25.33 | 8.26 | $(15.1, 43.2)$ |

The formula $s/\sqrt{n} = 8.77$ for the mean's standard error is close to the bootstrap's $8.26$, a useful check. The two differ slightly because the bootstrap resamples from a population whose variance divides by $n$, giving $\sqrt{(n-1)/n}\,s/\sqrt{n} = 8.27$ exactly in the limit of many resamples. The median has no equally simple formula; the bootstrap gives it for free. (Here $B = 400{,}000$ resamples were used to pin the values down. With $B = 10{,}000$ and different seeds the median's SE came out between $3.3$ and $3.6$, since it is driven by the rare resamples that contain few of the middle values; the interval endpoints move too.) The interval for the mean is long and stretched to the right, reflecting the single huge value. With only nine points these intervals deserve little trust, which is a theme of the limits section below.

```check
question: 'What is the probability that a given original example does not appear at all in a bootstrap resample of size $n$ (drawn with replacement) when $n$ is large?'
choices:
  - 'About $0.368$, since $(1 - 1/n)^n \to 1/e$'
  - 'About $0.5$'
  - 'About $0.632$'
  - 'Exactly $1/n$'
answer: 0
explanation: 'Each draw misses the example with probability $1 - 1/n$, and the $n$ draws are independent, so the chance of missing it altogether is $(1 - 1/n)^n$, which tends to $1/e \approx 0.368$. Equivalently, about $63.2\%$ of the original examples appear in any given resample.'
```

## Intervals for evaluation metrics

For a classifier with $41$ correct out of $50$, represent the test set as $41$ ones and $9$ zeros, resample the $50$ outcomes, and recompute the accuracy $B$ times. The bootstrap SE is $0.055$ (the formula $\sqrt{0.82 \cdot 0.18/50} = 0.054$) and the percentile interval is $(0.70, 0.92)$. The Wilson interval for the same data is $(0.69, 0.90)$. The bootstrap agrees with the formula-based answer here, and unlike them it also works for F1, AUC, a perplexity, or any other metric computed from a dataset.

Percentile intervals are only one choice. Refinements (bias-corrected and accelerated, or the bootstrap-$t$) improve coverage for skewed statistics, but the percentile version is the simplest and the one to know.

```check
question: 'You compute $B = 1000$ bootstrap replicates and sort them. Which sorted positions give an approximate $95\%$ percentile interval?'
choices:
  - 'The $25$th and $975$th values'
  - 'The $50$th and $950$th values'
  - 'The $5$th and $995$th values'
  - 'The smallest and largest values'
answer: 0
explanation: 'A $95\%$ interval leaves $2.5\%$ in each tail, which is $25$ of $1000$ replicates on each side. The extremes (the last choice) would give a near $100\%$ interval, and the other pairs leave $5\%$ and $0.5\%$ in each tail: the $50$th and $950$th values give a $90\%$ interval, and the $5$th and $995$th values a $99\%$ interval.'
```

## Comparing two models: the paired bootstrap

Suppose models A and B are tested on the same $40$ examples. The per-example outcomes are: both right on $26$, only A right on $7$, only B right on $3$, both wrong on $4$. Accuracy is $33/40 = 0.825$ for A and $29/40 = 0.725$ for B, so the observed difference is $\Delta = 0.10$.

The **paired bootstrap** resamples examples, keeping both models' outcomes on each drawn example together, and recomputes $\Delta^{*}$. With $B = 10{,}000$ the SE is $0.077$ and the percentile interval is $(-0.05, 0.25)$. About $12\%$ of the replicates had $\Delta^{*} \le 0$. The interval contains $0$: on $40$ examples we cannot tell that A is better, even though it won $7$ examples to $3$.

Resampling the two columns independently, as if the models were tested on different data, gives a wider SE of $0.093$ and interval $(-0.075, 0.275)$. Pairing helps because the same examples are easy or hard for both models, and the difference removes that shared variation. Use the paired version whenever the models were evaluated on the same examples.

## When the bootstrap fails

- **Small samples.** The sample may not resemble the population, and the percentile interval typically undercovers. The nine-point example above is on the border.
- **Dependent data.** Resampling rows assumes they are independent. If each user contributes many rows, or the data form a time series, resample the unit of independence (users, or contiguous blocks of time), otherwise the intervals are too narrow.
- **Extremes and non-smooth statistics.** For the maximum of $30$ uniform draws (observed maximum $0.973$) about $64\%$ of resamples have exactly that same maximum (theory: $1 - (1 - 1/30)^{30} = 0.638$). The bootstrap distribution is a spike at the sample maximum and its interval cannot reach any larger value, though the truth might be larger.
- **Heavy tails.** If the population has no finite variance, the sample mean's sampling distribution is not what the bootstrap imitates.
- **A biased or unrepresentative sample.** It quantifies sampling noise, not systematic error.

```check
question: 'A dataset has $5000$ rows from $200$ users, with many rows per user, and you want an interval for overall accuracy. What should you resample?'
choices:
  - 'Individual rows, with replacement'
  - 'Users, with replacement, taking all of each chosen user''s rows'
  - 'Nothing: the bootstrap cannot be used'
  - 'Only the users with the most rows'
answer: 1
explanation: 'Rows from the same user are correlated, so resampling rows would overstate the amount of independent information and give an interval that is too narrow. Resampling the independent units (users) keeps the dependence inside each cluster.'
```

## Where this shows up

- **Evaluation reports:** an interval on F1, AUC or BLEU from a single test set, often with a few thousand resamples.
- **Model comparison:** the paired bootstrap on a shared test set is a standard way to decide whether a gain is more than noise.
- **Ensembling and bagging:** training each model on a bootstrap dataset is the resampling idea turned into an algorithm, and its out-of-bag examples (about $37\%$ per model) serve as built-in validation data.
- **Uncertainty in fitted parameters:** refit the model on each resample to see how much the weights move.
