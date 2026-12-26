---
slug: classification-metrics
title: "Accuracy, precision, recall and F1"
summary: "Read a confusion matrix, choose a denominator and compare ways to average scores across classes."
estimated_minutes: 25
prerequisites: [softmax-regression]
problems: [accuracy-score, precision-recall-f1]
labs: [threshold-and-roc]
notation: [ml-confusion-counts, ml-precision, ml-recall, ml-f-beta]
---

A repair shop photographs returned bicycle lights. Some have cracked seals and will fail in rain. A classifier flags suspicious photographs so that a technician can open those units before resale. The manager asks how often the model is right. The technician asks how often opening a flagged unit turns up a crack. The warranty team asks how many cracks escape. One batch of inspections can answer all three questions if we keep the counts behind the score.

## Count outcomes before choosing a metric

Call a cracked seal positive. A positive prediction sends a light for inspection. Open **every** light in a trial batch of 200, even the ones cleared by the model. Checking only the flagged lights would leave us unable to count cracks that slipped through. Put the actual state in the rows and the prediction in the columns of a **confusion matrix**.

| Actual state | Flagged | Cleared | Total |
| --- | --- | --- | --- |
| Cracked | 12 | 4 | 16 |
| Intact | 8 | 176 | 184 |
| Total | 20 | 180 | 200 |

A true positive ($\mathrm{TP}$) is a correctly flagged crack. A false positive ($\mathrm{FP}$) is a false alarm. A true negative ($\mathrm{TN}$) is a correctly cleared intact unit. A false negative ($\mathrm{FN}$) is a missed crack. In this order the counts are 12, 8, 176 and 4. Read the word positive as the prediction and the word true as agreement with the inspection.

Accuracy counts the diagonal and divides by the grand total. Here the model gets $(12+176)/200=94\%$ right. A policy of clearing every light would already get $184/200=92\%$ right and would allow every cracked light through. The two percentage point gain hides a substantial change in which units reach a customer. It also hides the extra work of twenty inspections.

## Which group is in the denominator?

Imagine drawing a light at random from the technician's tray. Only flagged lights are eligible. **Precision** $P$ is the probability of finding a crack in that tray, estimated by

$$
P=\frac{\mathrm{TP}}{\mathrm{TP}+\mathrm{FP}}=\frac{12}{20}=0.6.
$$

Now assemble the lights that really have cracks, regardless of what the model said. **Recall** $R$, also called sensitivity, measures the share of these that reached the technician.

$$
R=\frac{\mathrm{TP}}{\mathrm{TP}+\mathrm{FN}}=\frac{12}{16}=0.75.
$$

For intact units, **specificity** measures the share correctly cleared. It equals $176/184$, about 95.65 percent. A false alarm rate of about 4.35 percent among intact units still puts eight intact lights into a tray of twenty. This explains how high specificity can coexist with modest precision.

```check
question: 'A second policy flags 30 lights including 15 of the same 16 cracked ones. What is its recall?'
choices:
  - '$15/30$'
  - '$15/16$'
  - '$15/200$'
answer: 1
explanation: 'Recall uses all 16 actual cracks. Dividing by 30 gives precision and dividing by 200 gives the share of the whole batch correctly flagged.'
```

## Combine precision and recall deliberately

The **F1 score** is their harmonic mean. For this batch,

$$
F_1=\frac{2PR}{P+R}
=\frac{2\mathrm{TP}}{2\mathrm{TP}+\mathrm{FP}+\mathrm{FN}}
=\frac{24}{36}=\frac23.
$$

An arithmetic average would give 0.675. The harmonic mean responds more strongly to the smaller input. At perfect precision and recall of one tenth, for example, F1 is only $2/11$, even though the arithmetic mean is 0.55. Adding more correctly cleared intact lights leaves F1 unchanged because the count of true negatives never enters the expression.

Choose a positive parameter $\beta$ to adjust the relative emphasis. The **F-beta score** is

$$
F_\beta=\frac{(1+\beta^2)PR}{\beta^2P+R}
=\frac{(1+\beta^2)\mathrm{TP}}
{(1+\beta^2)\mathrm{TP}+\beta^2\mathrm{FN}+\mathrm{FP}}.
$$

With $\beta=2$, each miss gets four times the denominator weight of a false alarm. The shop gets $60/(60+16+8)=5/7$. This gives recall extra influence. If the shop knows the actual cost of inspection and warranty repair, it can count those costs directly. Maximising a ratio need not minimise a monetary loss.

When the tray is empty, precision has a zero denominator. If the trial contains no cracks, recall has the same problem. Record why a value is undefined. A reporting convention can replace it with zero, as the accompanying exercise does, or omit it with an explicit warning. Those conventions can change which system wins a comparison.

```check
question: 'The shop adds 100 correctly cleared intact lights. Which metric strictly increases for the original model?'
choices:
  - 'Recall'
  - 'F1'
  - 'Accuracy'
answer: 2
explanation: 'Accuracy rises from 188 out of 200 to 288 out of 300. The 12 hits, 8 false alarms and 4 misses stay fixed, preserving both recall and F1.'
```

## Let each class take a turn

Suppose a separate model routes repairs to one of three benches. Each job has exactly one true destination and one predicted destination. Read across each row to see where jobs actually went.

| True bench | Seals | Wiring | Switches |
| --- | --- | --- | --- |
| Seals | 6 | 2 | 0 |
| Wiring | 1 | 3 | 0 |
| Switches | 1 | 1 | 2 |

For each bench, call that bench positive and pool the rest as negative. A diagonal cell counts hits. Its column total counts predictions, and its row total gives the **support**, the number of true examples. For seals these totals both equal eight. Wiring receives six predictions for four true jobs. Switches receives just two predictions, both correct.

| Bench | Support | Precision | Recall | F1 |
| --- | --- | --- | --- | --- |
| Seals | 8 | 3/4 | 3/4 | 3/4 |
| Wiring | 4 | 1/2 | 3/4 | 3/5 |
| Switches | 4 | 1 | 1/2 | 2/3 |

A **macro** average gives each bench one vote. Macro F1 is $(3/4+3/5+2/3)/3=121/180$, about 0.6722. Compute each F1 first. Taking the harmonic mean of the macro precision and macro recall would combine the perfect precision of the switch bench with recall earned elsewhere.

A **weighted** average gives a bench one vote per true job. Weighted F1 comes to $(8(3/4)+4(3/5)+4(2/3))/16=83/120$. This is appropriate when the observed mix of jobs should set the emphasis. A bench with no true jobs has zero support even if many jobs are wrongly routed there.

A **micro** average pools counts before computing a score. Across the benches there are eleven hits. Every misrouted job creates one false positive at its destination and one false negative at the intended bench. That makes five of each. Micro precision, recall and F1 therefore all equal accuracy, $11/16$. The argument depends on counting every class and assigning exactly one label per job. A job that needs several benches breaks that accounting identity.

```check
question: 'Which report gives each bench the same influence even if the seals queue doubles in size?'
choices:
  - 'Macro F1'
  - 'Support-weighted F1'
  - 'Micro F1'
answer: 0
explanation: 'Each bench keeps weight one third in macro F1. Support weights follow queue sizes and pooled counts let larger queues contribute more observations.'
```

## Compare policies on the same jobs

If a new router raises macro F1, look first at which entries moved in the matrix. Suppose one of the switch jobs previously sent to wiring now goes to switches and every other decision stays fixed. Twelve jobs are correct. The wiring bench now receives five jobs, three of them correct, so its precision rises to three fifths even though its recall has stayed fixed. Switch recall rises from one half to three quarters. Correcting a single error can therefore improve two class reports at once.

Keep the bench list fixed when comparing weeks. A quiet week without switches should carry a note about the missing support. Silently dropping the class changes the question being answered.

## When a shortlist is the product

A dispatcher might accept two suggested benches and make the final call. **Top-k accuracy** counts a success if the true bench appears anywhere among the first $k$ suggestions. For a wiring job with probabilities 0.52 for seals, 0.40 for wiring and 0.08 for switches, the first choice misses but the first two include the right answer. Fix a tie rule before scoring, especially at the edge of the list.

With three benches a list of length three always succeeds. Pick the list size from the number of options a dispatcher can actually investigate. Keep the first-choice confusion matrix beside that result so a gain in shortlist coverage can be traced to the jobs it helps.

```lab
key: threshold-and-roc
```
