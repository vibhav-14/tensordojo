---
slug: calibration
title: "Calibration of predicted probabilities"
summary: "Measure reliability, score probability forecasts and fit a calibration map on held-out data."
estimated_minutes: 20
prerequisites: [roc-and-pr-curves, mathematics-for-machine-learning/cross-entropy]
problems: [binary-cross-entropy, expected-calibration-error]
notation: [ml-ece, ml-temperature, ml-brier]
---

A community theatre predicts whether each reserved seat will go unused. The box office plans to release extra standby tickets based on the expected number of empty seats. If forty reservations each have a forecast of 0.25, their predicted total is ten empty seats. The arithmetic uses linearity of expectation and works even when families arrive together. But if only two of those seats typically go unused, the box office will invite too many people.

A good ranking could still make this error. Squaring every forecast in the interval from zero to one preserves order and ties, so ROC AUC stays fixed. It also turns each forecast of 0.25 into 0.0625. The implied total for the forty reservations falls from ten to two and a half. To plan counts, we need to know what the numbers themselves mean.

## Group comparable forecasts

Let $p$ be the forecast probability of an unused seat and $Y$ its outcome, one for unused and zero for occupied. A **calibrated** forecast satisfies $\Pr(Y=1\mid p)=p$ for the forecast values it issues, up to events of probability zero. In repeated groups receiving a probability near 0.3, about three seats in ten should remain empty.

An exact probability may appear only once. Divide the interval into bins and compare the average probability in each nonempty bin with its observed event fraction. A **reliability diagram** puts the mean forecast on the horizontal axis and the observed fraction on the vertical axis. The diagonal represents agreement. A point below the diagonal means that the model overpredicts the event in that bin. Plot the bin sizes too, since a single vacant seat can move a small group a long way.

The theatre holds out twenty reservations and uses four equal-width bins. Include the left endpoint in each bin and put a forecast of one in the last bin.

| Probability range | Seats | Mean forecast | Unused | Observed fraction |
| --- | --- | --- | --- | --- |
| 0 to below 0.25 | 10 | 0.10 | 2 | 0.20 |
| 0.25 to below 0.50 | 5 | 0.40 | 1 | 0.20 |
| 0.50 to below 0.75 | 0 | — | — | — |
| 0.75 to 1 | 5 | 0.80 | 4 | 0.80 |

The expected number of unused seats from the forecasts is $10(0.1)+5(0.4)+5(0.8)=7$. Exactly seven went unused. Yet the first group had one more empty seat than forecast and the second had one fewer. Combining the groups before checking their gaps hid both errors.

```check
question: 'Where does the second group appear on the reliability diagram?'
choices:
  - 'At (0.2, 0.4)'
  - 'At (0.375, 0.2)'
  - 'At (0.4, 0.2)'
answer: 2
explanation: 'Use the actual mean forecast 0.4 and the observed fraction 0.2. The first option swaps the axes and 0.375 is only the bin midpoint.'
```

## Summarise the gaps

In bin $j$ let $n_j$ count seats, $\bar p_j$ be the mean forecast and $\bar y_j$ the event fraction. Across $N$ seats the binned **expected calibration error** is

$$
\mathrm{ECE}=\sum_{j:n_j>0}\frac{n_j}{N}\lvert\bar p_j-\bar y_j\rvert.
$$

The first two bins contribute 0.05 each and the final bin contributes zero. ECE is 0.10. With a single bin it would be zero. Finer bins can uncover cancellation, but small bins also show large accidental fluctuations. Ten forecasts of 0.1 do not guarantee exactly one empty seat. Report the binning rule, sample size and diagram alongside the number.

A forecast that assigns the same event rate to every reservation can be calibrated in a stable population while giving no help in choosing whom to call. To reward useful differences between seats as well as honest probabilities, score the forecast on individual outcomes.

## Use a proper scoring rule

A **strictly proper** loss has its lowest expected value at the true probability. The binary **Brier score** averages squared probability errors for forecasts $p_i$ and outcomes $y_i$.

$$
\frac1N\sum_i(p_i-y_i)^2.
$$

If the event chance is $q$ and we report $p$, the expected loss is $q(1-p)^2+(1-q)p^2=q(1-q)+(p-q)^2$. Only the second term depends on the report. This proves the unique minimum at the truth.

Binary log loss is also strictly proper. For an unused seat the loss is $-\log p$ and for an occupied one it is $-\log(1-p)$. A confident mistake with forecast 0.01 on an unused seat costs about 4.605 in natural log units. Assigning exactly zero to an event that happens gives infinite loss. When logits are available, use a stable logit-based implementation to avoid accidental zeros from rounding.

```check
question: 'At true probability 0.3, how much extra expected Brier loss comes from reporting 0.5?'
choices:
  - '0.04'
  - '0.21'
  - '0.25'
answer: 0
explanation: 'The excess is the squared gap of 0.2. The optimal loss is 0.21 and the total loss at 0.5 is 0.25.'
```

## Compare two calibrated forecasts

Consider two types of reservation in equal numbers. In the first group a quarter go unused and in the second three quarters go unused. One forecaster predicts 0.5 for everyone. Another recognises the groups and reports the correct rate for each. Both pass a reliability check when observations follow those rates exactly. Among reservations receiving any one forecast, the observed rate equals that forecast.

The first forecaster pays a squared error of 0.25 on every seat. The second pays an average of $0.25(0.75)=0.1875$ in either group. Its lower Brier score reflects the extra separation between groups. The theatre can use that information to concentrate confirmation calls where a seat is more likely to go unused.

Try the same comparison after rounding every forecast to the nearest half. Distinct estimates can collapse into one value, and a reliability diagram of the rounded forecasts may tell a different story. Audit the probabilities that actually reach the box office.

## Fit a map on fresh predictions

A deep classifier can keep increasing its logit gaps after the predicted classes stop changing. If its high-confidence decisions are correct less often than advertised, try **temperature scaling**. For logits $\mathbf z$ and positive scalar $T$, return $\operatorname{softmax}(\mathbf z/T)$. Fit $T$ by minimising log loss on a calibration split with the original network frozen.

For binary logits $(0,\log 9)$ the second class has probability $9/(1+9)=0.9$. Setting $T=2$ changes the odds to $\sqrt{9}=3$ and the probability to 0.75. Every class order within one example stays fixed. A temperature greater than one softens the probabilities, while one below one sharpens them. A single shared temperature cannot correct every kind of error.

**Platt scaling** fits a sigmoid to an affine function of a binary score. The slope changes the spread and the intercept can shift the baseline. **Isotonic regression** learns a nondecreasing, piecewise constant map by pooling neighbouring groups that violate monotonicity. For two consecutive equal-sized groups with event rates 0.6 then 0.4, pooling gives both the rate 0.5. Flexible steps can fit noise with too few calibration examples and can create new score ties.

```check
question: 'Which choice preserves the unique winning class of every finite logit vector with a unique maximum?'
choices:
  - 'Replacing all probabilities by the same constant'
  - 'Dividing all logits by a common positive temperature and applying softmax'
  - 'Swapping the largest and smallest logits in a two-class model'
answer: 1
explanation: 'Positive scaling and softmax preserve strict order. A constant creates ties and the swap reverses a binary decision.'
```

Reserve a final test period after fitting the map. Compare log loss, Brier score and reliability before and after calibration on those same untouched seats. Check groups such as weekday and weekend shows separately. A single overall diagonal can hide persistent errors in opposite directions. For uncertainty estimates, keep bookings from the same party together when resampling.
