---
slug: class-imbalance
title: "Learning from imbalanced data"
summary: "Predict the workload caused by rare events and compare changes to sampling, loss and threshold."
estimated_minutes: 20
prerequisites: [calibration]
problems: [accuracy-score, binary-cross-entropy]
labs: [threshold-and-roc]
notation: [ml-class-weights, ml-focal-loss]
---

A seed supplier photographs packets as they leave a packing line. When a packet has the wrong crop printed on it, an operator must stop it before shipping. Only twenty packets in a typical run of ten thousand are mislabelled. A classifier that clears everything would achieve 99.8 percent accuracy. It would also send all twenty mistakes to customers.

There are two different difficulties here. Training sees few examples of a wide range of printing mistakes. Deployment presents a huge number of opportunities for a false alarm. Changing which examples the learner sees may help it recognise rare patterns. The line operator still needs a decision rule that keeps the inspection queue manageable.

## Translate rates into counts

The **base rate** is the fraction of packets that are actually mislabelled. Call this fraction $\pi$. Suppose validation suggests a true positive rate of 0.9 and a false positive rate of 0.01. At the usual volume we expect eighteen hits and $9980(0.01)=99.8$ false alarms per run. The fractional count is an average over many runs.

The predicted share of alerts that are genuine is about $18/117.8=15.28\%$. We can make the same calculation without fixing the batch size. Let $r$ be the true positive rate and $f$ the false positive rate. Out of a population of size one, positives contribute $\pi r$ alerts and negatives contribute $(1-\pi)f$. Dividing genuine alerts by all alerts gives

$$
\text{precision}=\frac{\pi r}{\pi r+(1-\pi)f}.
$$

A demonstration set with half of each class would show precision $0.9/(0.9+0.01)$, nearly 99 percent, at exactly the same rates. Always ask how a test set was sampled before using its alert rate to schedule staff.

```check
question: 'If the false positive rate falls to 0.001 and recall stays fixed, about how many alerts arrive per typical run?'
choices:
  - '10'
  - '18'
  - '28'
answer: 2
explanation: 'Add 18 genuine alerts to 9.98 expected false alarms. Ten counts only false alarms and eighteen counts only genuine ones.'
```

## Change the training sample carefully

**Oversampling** repeats rare rows. If a training run contains twenty positive packets and we present each fifty times, the learner sees a thousand positive presentations. There are still only twenty distinct errors. A flexible model may memorise the lighting around those errors. Look at validation performance on new print runs to see whether repetition helped.

**Undersampling** keeps a subset of the majority class. Holding on to every positive and one in a hundred negatives can reduce computation substantially. A random subset can also lose examples of unusual but legitimate packet designs. Consider sampling within design families and keeping a record of each sampling probability.

A synthetic minority method can pick two neighbouring positive feature vectors and interpolate between them. For measurements $(2,6)$ and $(6,10)$ a quarter of the way along the segment gives $(3,7)$. The construction assumes that the space between neighbours is meaningful and remains positive. Interpolating between codes for different crops could invent an impossible label. Even valid continuous measurements can straddle a region occupied by ordinary packets.

Split the original data first. Apply any resampling **inside each training fold**. Otherwise a duplicated photograph can appear on both sides of the evaluation boundary, or a synthetic row may contain information from a validation neighbour. Keep validation and test data representative of the line.

## Change the loss instead

Let class $k$ have $n_k$ training examples. Inverse frequency weights $w_k\propto 1/n_k$ give each class equal total weight. For two classes and $N$ rows, choose $w_k=N/(2n_k)$ so that the average row weight is one. The packet run would assign 250 to a positive and about 0.501 to a negative. Each class contributes a total weight of five thousand.

To adapt binary cross entropy, compute each row's loss, multiply by the weight of its true class, sum and divide by total weight. For two positives with losses 0.2 and 0.6 and one negative with loss 0.3, give each positive weight three and the negative weight one. The weighted average is $(3(0.2+0.6)+0.3)/7=2.7/7$. Multiplying a finished unweighted average by a single number cannot recover that calculation.

```check
question: 'A training fold has 90 negatives and 10 positives. What ratio of positive to negative weight equalises their total weights?'
choices:
  - '9 to 1'
  - '1 to 9'
  - '1 to 1'
answer: 0
explanation: 'Ten positives at weight nine match ninety negatives at weight one. The reverse ratio increases the imbalance and equal weights retain it.'
```

Weighting also affects the meaning of a probability. If the original conditional event chance is $p$, weighting positive log losses by $a$ and negative ones by $b$ changes the ideal fitted probability to $ap/(ap+b(1-p))$. At $p=0.1$ with weights nine and one, this becomes 0.5. A learner that fits the weighted objective perfectly can therefore overstate the ordinary event chance. Recheck calibration on a representative sample before using the forecasts in a cost calculation.

## Check what the sampler already did

Suppose a batch sampler draws ten positive and ten negative packets per update. Each class now receives the same number of presentations. If the training code also multiplies positive losses by the original frequency ratio of 499, each update has positive weight 4,990 and negative weight ten. Before accounting for the size of individual losses, about 99.8 percent of the weight belongs to the rare class. This double correction can produce a much larger inspection queue than intended.

To find the source of a change, start with the same architecture and validation split. Train one model on the original sample, one with the balanced sampler alone and one with class weights alone. Compare recall at a common false alarm budget. Then check the thresholds and probability calibration separately. This separates changes in the quality of the ranking from a simple change in the scale of the scores.

## Focus on difficult examples

For a row let $p_t$ denote the probability assigned to its true class. With focusing exponent $\gamma\ge 0$, **focal loss** for positive $p_t$ is

$$
\mathcal L_{\text{focal}}=-(1-p_t)^\gamma\log p_t.
$$

At exponent zero we recover ordinary log loss. At exponent two, a row with true-class probability 0.9 gets a multiplier of 0.01, while one with probability 0.2 gets 0.64. Many easy negatives now contribute little. Hard negatives receive attention too. Check persistent high-loss examples for annotation errors before insisting that the learner fit them more closely.

## Move the threshold and verify the result

Suppose a false alarm costs one minute and a miss costs the equivalent of 49 minutes, with zero cost for correct decisions. For a calibrated deployment probability $p$, flagging has expected cost $1-p$ and clearing costs $49p$. Flag when $p\ge 1/50$, assigning ties to inspection. If inspection capacity is limited, test the actual constrained policy rather than assuming that a low threshold will fit the shift.

```check
question: 'For a packet with calibrated probability 0.03, which action minimises expected cost under this rule without a capacity limit?'
choices:
  - 'Clear it because the event is unlikely.'
  - 'Flag it because inspection costs less in expectation.'
  - 'Either action costs the same.'
answer: 1
explanation: 'Flagging costs 0.97 in expectation and clearing costs 1.47. Equal costs occur at probability 0.02. A low probability alone ignores the cost of a miss.'
```

Use stratified folds where random splitting is appropriate so each fold includes rare cases in approximately the original proportion. With twenty positives and five equal stratified folds, each validation fold has four positives. One more miss changes its recall by a quarter. Report the denominators with the scores. If future print runs are the target, preserve time order and keep related images together even when that makes class proportions uneven. Collect more runs if too few positive events remain to measure recall reliably.

```lab
key: threshold-and-roc
```
