---
slug: features-and-preprocessing
title: "Features and preprocessing"
summary: "Turn raw fields into model inputs and learn every preprocessing statistic on training data."
estimated_minutes: 25
prerequisites: [data-splits-and-cross-validation, mathematics-for-machine-learning/descriptive-statistics]
problems: [min-max-normalize]
notation: [ml-min-max-scaling, ml-feature-standardisation, sample-mean]
---

A tool library estimates how soon a returned machine will be ready to lend again. Its intake records contain operating hours, a machine type, the condition selected by a volunteer and a short note. The target is the number of hours until the machine is ready. A **feature** is a value the model receives at prediction time. The raw intake fields need some preparation before a model can use them together.

## Match the transformation to the field

| Field | What the values mean | Possible representation |
| --- | --- | --- |
| Operating hours | Differences are meaningful | A scaled numerical column |
| Machine type | Categories with no natural ranking | One indicator column per known type |
| Intake condition | Ordered categories | Codes for poor, fair and good, with any spacing assumptions checked |
| Volunteer note | Text with words and context | Counts of words learned from the training notes |

An **ordinal encoding** might give poor, fair and good the codes 0, 1 and 2. The ordering is intentional, but using those codes as a linear numerical feature also assumes a move from poor to fair has the same effect as a move from fair to good. For an unordered feature such as machine type, a **one-hot encoding** gives each known category its own column. With learned columns drill, sander and saw, a sander is $[0,1,0]$. Define a policy for unfamiliar categories, for example a dedicated unknown indicator. Apply it consistently in training and later.

For text counts, decide how to split words and which words are eligible for their own columns. Fit that vocabulary on training text. A feature cross combines fields to expose an interaction. For example, crossing a saw indicator with operating hours yields a column that is operating hours for saws and zero otherwise. A linear model can now assign saws a different slope. Many crosses increase the number of columns and the opportunity to fit noise. Use validation data to judge whether the cross helps.

## Impute and scale from the training split

**Imputation** replaces missing inputs using a stated policy. A training median is one option for missing numerical values. For known hours 10, 20 and 30, the median is 20. You could fill a blank with 20 and add a binary column indicating whether the value was missing. This lets the model learn whether missingness conveys information. For categories, use separate indicators if you want to distinguish a blank type field from a machine type the model never saw in training.

For **min-max scaling**, let $a$ and $b$ be the minimum and maximum of one feature in the training data. Map a value $x$ to

$$
x'=\frac{x-a}{b-a}.
$$

With training values 10, 20 and 30, a new value of 15 maps to $0.25$, and 40 maps to $1.5$. Held-out values can fall outside the original range. For a constant training feature where $a=b$, decide explicitly how to handle the zero denominator. For example, drop that feature from all splits. Inspect the exercise's contract for the policy it expects.

**Standardisation** uses the training mean $\mu$, computed as the sample mean $\bar{x}$ of the training values, and the training standard deviation $\sigma$:

$$
z=\frac{x-\mu}{\sigma}.
$$

On the same three values, the mean is 20 and the population-form standard deviation, computed using the mean of the squared deviations, is $\sqrt{200/3}$ or about $8.16$. The new value 15 has standardised value about $-0.61$. Choose a convention for the standard deviation, record it with the fitted transform and handle $\sigma=0$ before dividing.

A long right tail can dominate raw scales. For a non-negative count or duration, $\log(1+x)$, with natural logarithm, preserves the ordering and compresses large gaps. For values 0, 9 and 99, it gives about 0, 2.30 and 4.61. Apply it only where a compressed scale makes sense and use validation to check its effect.

## Try a distance comparison

Use operating hours and damage marks as two features. A new return is $(40,1)$ and two known returns are $A=(43,8)$ and $B=(60,1)$. Compare squared Euclidean distances by summing the squared coordinate differences. On the raw features the distances are 58 for $A$ and 400 for $B$, so $A$ is the nearest. Now suppose the two training ranges are 100 hours and 10 marks. Scale both coordinates by their respective ranges. The squared distances become $0.4909$ for $A$ and $0.04$ for $B$. The neighbour changes because the units set the relative contribution of each field. Subtracting the same fitted minimum from both points cancels in their difference.

Gradient-based fitting can also benefit from comparable scales. A weight update depends on feature values as well as prediction errors. With features of vastly different scales, a single learning rate can make progress uneven across directions. Scaling can improve the geometry of the optimisation problem. Choose scales that respect the model and the task.

```check
question: "A feature's training minimum is 10 and maximum is 30. A validation value is 40. What does the same min-max transform return?"
choices:
  - "$1.5$"
  - "$1$, after refitting the maximum with the validation row"
  - "$0.75$, after dividing the difference from the minimum by 40"
answer: 0
explanation: "Use the fitted training range 20 and subtract its minimum. Refitting introduces validation information, and the denominator is the training range."
```

## Fit in the right place

Partition the raw rows first. For each cross-validation run, fit the imputer, category vocabulary, scales and model on that run's training portion. Apply the fitted preprocessing to validation data before scoring. At deployment, store the fitted statistics and columns with the predictor, including the handling of missing and unseen values. Fitting the transformations on the complete dataset before splitting would give the training pipeline information about the held-out inputs.

```check
question: "A fold holds out Wednesday's reports. Which notes may determine the vocabulary for that fold's model?"
choices:
  - "All notes, since the vocabulary does not need outcome labels."
  - "The training portion of that fold."
  - "Only Wednesday's notes, since those are the ones being scored."
answer: 1
explanation: "The vocabulary is a fitted part of the pipeline. Both other choices use held-out feature information to decide how to represent rows."
```
