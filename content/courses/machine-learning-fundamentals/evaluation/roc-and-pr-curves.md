---
slug: roc-and-pr-curves
title: "Thresholds, ROC and precision-recall curves"
summary: "Trace two curves from one score list, account for ties and price a decision threshold."
estimated_minutes: 25
prerequisites: [classification-metrics]
problems: [roc-auc]
labs: [threshold-and-roc]
notation: [ml-roc-rates, ml-roc-auc, ml-average-precision]
---

A greenhouse camera scores trays for possible mould. A worker can inspect a few trays between watering rounds. On some days an extra worker is available and the list can grow. We want a single ranking that supports both schedules. A confusion matrix at one threshold tells us what happened on one schedule. Moving the threshold through every distinct score shows which trades are actually available.

## Walk down a sorted list

A high score suggests mould. Flag every tray whose score is at least the threshold. On a validation round the grower inspects all eight trays, including the ones with low scores. Use one for a tray with mould and zero for a clean tray.

| Tray | A | B | C | D | E | F | G | H |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Score | 9 | 8 | 7 | 7 | 5 | 4 | 3 | 1 |
| Label | 1 | 0 | 1 | 0 | 1 | 0 | 0 | 0 |

Start above nine and flag nothing. Lowering the threshold to nine admits A and catches a positive. Lowering it to eight adds a false alarm. The move to seven adds C and D **together**. There is no threshold that selects C while excluding D. Ordering these tied trays by their true label would let the evaluator use information unavailable to the worker.

Recall is the true positive rate $\mathrm{TPR}$, the fraction of the three mouldy trays caught. The false positive rate $\mathrm{FPR}$ is the fraction of the five clean trays flagged. It is one minus specificity. Keep a running count of both types of flag. Precision divides the number of hits by all flags so far.

| Threshold | Hits | False alarms | FPR | TPR | Precision |
| --- | --- | --- | --- | --- | --- |
| Above 9 | 0 | 0 | 0 | 0 | Undefined |
| 9 | 1 | 0 | 0 | 1/3 | 1 |
| 8 | 1 | 1 | 1/5 | 1/3 | 1/2 |
| 7 | 2 | 2 | 2/5 | 2/3 | 1/2 |
| 5 | 3 | 2 | 2/5 | 1 | 3/5 |
| 4 | 3 | 3 | 3/5 | 1 | 1/2 |
| 3 | 3 | 4 | 4/5 | 1 | 3/7 |
| 1 | 3 | 5 | 1 | 1 | 3/8 |

```check
question: 'Which point can the score threshold produce with exactly two hits?'
choices:
  - 'One false alarm'
  - 'Two false alarms'
  - 'Three false alarms'
answer: 1
explanation: 'The second hit enters with the second false alarm at seven. The third hit enters at five, before the third false alarm at four.'
```

## Measure the area two ways

Plot FPR horizontally and TPR vertically to draw the **receiver operating characteristic** or ROC curve. Connect successive points with straight segments. A clean tray takes the curve right, a mouldy tray takes it up and a mixed tie makes a diagonal. A point inside a diagonal can be realised in expectation by randomising between its endpoint policies.

The **area under the ROC curve** ($\mathrm{AUC}$) adds each horizontal increment times the mean of the heights at its ends. Vertical steps have no width. The first move to the right has height one third. The diagonal from threshold eight to seven has mean height one half. After five the remaining width is three fifths at full height. Thus

$$
\mathrm{AUC}=\frac15\frac13+\frac15\frac12+\frac35=\frac{23}{30}.
$$

To see why area measures ranking, pick one clean tray. Its contribution to horizontal width is one fifth. The height before its score group counts the fraction of positives strictly above it. The height after the group adds the fraction tied with it. Averaging the heights credits each tied positive with half a win. Summing the widths therefore averages that credit across all clean trays.

Check directly using the three mouldy trays. A beats all five clean ones. C beats three and ties one. E beats three. This gives $5+3.5+3=11.5$ wins from fifteen pairs, again $23/30$. A constant score gets one half when both classes exist. With no positives or no negatives there are no pairs to compare. The coding exercise supplies a return convention for that case.

## Count wins without building pairs

Sort in **ascending** order and give each item its one-based rank. Tied items take the mean of their occupied ranks. The positives E, C and A get ranks 4, 5.5 and 8. Their sum is 17.5. If the three positives filled the bottom three places their ranks would sum to six. Every time a positive passes a negative its rank sum gains one. Swapping two positives changes nothing, and midranks average across possible orders within ties.

For $m$ positives and $n$ negatives subtract $m(m+1)/2$ from the positive rank sum and divide by $mn$. Sorting dominates the work. This is practical even when the number of pairs would make a full comparison table too large to store.

```check
question: 'What happens to ROC AUC if every score is replaced by twice its value plus seven?'
choices:
  - 'It doubles.'
  - 'It becomes one half.'
  - 'It stays fixed.'
answer: 2
explanation: 'The transformation preserves every strict order and tie. The win fraction neither doubles nor falls to the constant-score baseline. Numerical thresholds must move with the scores.'
```

## Inspect the workload with a precision-recall curve

Now put recall on the horizontal axis and precision on the vertical axis. Lowering the threshold may raise or lower precision. At threshold five, adding E improves both precision and recall. Once all positives are caught, further inspections reduce precision without changing recall.

One summary is **average precision** ($\mathrm{AP}$). For each score group $j$ multiply its increase in recall by precision $P_j$ **after** including the group. Start with recall $R_0=0$. Only three groups here increase recall.

$$
\mathrm{AP}=\sum_j(R_j-R_{j-1})P_j
=\frac13\left(1+\frac12+\frac35\right)=0.7.
$$

This step convention differs from drawing straight lines and summing trapezoids in precision-recall space. State which area you report. A plotting convention may put precision one at recall zero for the empty selection. That point contributes no increase in recall by itself.

Imagine the same class-conditional score distributions in a facility with 30 mouldy trays and 970 clean ones. At the rates for threshold five, expect 30 hits and 388 false alarms. Precision falls to $30/418$, about seven percent, while the ROC point stays fixed. Precision-recall curves make the burden of a rare class visible. Compare them on populations with the prevalence expected at deployment.

## Match the part of the curve you will use

The full ROC area includes thresholds at which almost every tray needs inspection. When a worker can check only a handful, take a closer look at the high-score end. Two rankings with equal area can place their mistakes in different places. In the greenhouse, swapping the scores of B and E would bring a second useful hit into the first two inspections. In a longer list, another change farther down could offset a gain like this in total area. Compare the number of positives reached at the same inspection budget, and report the number of tied items at the boundary. A long tie can make the exact ordering inside that group the most important practical choice.

## Pay for the mistakes

Suppose a miss costs three units and a false alarm costs one. On the eight trays, threshold nine costs six, threshold eight costs seven, threshold seven costs five and threshold five costs two. Flagging nothing costs nine. Lower thresholds than five add only false alarms. The cheapest feasible choice on these observations depends on how many trays the worker can inspect.

```check
question: 'With room for at most four inspections, which feasible threshold minimises the stated cost on the eight trays?'
choices:
  - '7'
  - '9'
  - '8'
answer: 0
explanation: 'Seven uses four inspections and costs five. Nine costs six and eight costs seven. Five would require a fifth inspection.'
```

Choose the threshold using validation data, then evaluate the fixed decision rule on untouched examples. If capacity is a strict daily limit, a fixed threshold can overflow it when the score distribution changes. Test an explicit policy that stops at the available capacity and breaks boundary ties using information the worker will have.

```lab
key: threshold-and-roc
```
