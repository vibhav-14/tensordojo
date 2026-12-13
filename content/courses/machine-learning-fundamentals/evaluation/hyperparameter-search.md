---
slug: hyperparameter-search
title: "Hyperparameter search"
summary: "Allocate a fixed training budget across candidate models and measure the performance of the selection procedure."
estimated_minutes: 25
prerequisites: [data-splits-and-cross-validation, boosting]
problems: [successive-halving]
notation: [ml-hyperparameters, ml-validation-selection]
---

A small weather station forecasts the next hour's solar output. Its engineer has an overnight allowance of 120 training epochs on one machine. She can try a handful of models thoroughly or give many models a short trial. One appealing curve might be ahead after two epochs because its learning rate is large, then flatten while slower curves continue improving. What exactly should the search buy with those 120 epochs?

## Specify the experiment

Training a network changes weights and biases. These are **parameters** fitted from the training data. The learning rate, hidden width and regularisation strength are **hyperparameters** chosen around that fit. Collect the settings for one run in a vector $\boldsymbol{\lambda}$. Include any preprocessing choices under consideration, since changing them also changes the predictor being evaluated.

Fix a validation period later than the training period. Use the same forecast horizon, available features and evaluation hours for each candidate. Let $\hat R_{\text{val}}(\boldsymbol{\lambda})$ denote its mean absolute error on the validation period after a specified training budget. Within a set of tried configurations at that budget, choose

$$
\hat{\boldsymbol{\lambda}}=\arg\min_{\boldsymbol{\lambda}}\hat R_{\text{val}}(\boldsymbol{\lambda}).
$$

Decide in advance how to break ties, perhaps favouring smaller models. Lock away a later test period. A search that repeatedly reads that period will eventually make decisions tuned to its particular weather.

An epoch is a pass through the training set. For this example assume all passes cost the same. A wider network may take much longer per pass in practice. When the hard constraint is machine time, record elapsed training and evaluation time and charge both to the search. A short pilot can reveal whether some candidates will consume most of the budget by themselves.

## Spend twelve trials on a grid or a sample

With ten epochs per candidate, 120 epochs buy twelve complete fits. A **grid search** might cross three learning rates with four regularisation strengths. It covers each chosen combination once. If regularisation has little effect in this range, the engineer has spent the whole budget exploring only three distinct learning rates.

A **random search** could draw both settings independently from continuous ranges twelve times. It almost surely visits twelve distinct learning rates. Suppose a useful band covers one fifth of the probability assigned by the sampling rule. Each independent draw misses with probability 0.8. The chance that at least one hits the band is

$$
1-0.8^{12}\approx 0.9313.
$$

This calculation concerns hitting the band only. It cannot guarantee that validation noise lets us recognise the good trial. Random search is especially attractive when few settings matter and their identities are unknown. A small grid can be easier to interpret when the goal is to compare specific settings across all levels of another variable.

```check
question: 'If the useful band has sampling probability 0.2, what is the probability that three independent draws all miss?'
choices:
  - '0.008'
  - '0.512'
  - '0.488'
answer: 1
explanation: 'Each miss has probability 0.8, so three misses give 0.512. The other values describe three hits and at least one hit respectively.'
```

For a positive learning rate spanning $10^{-5}$ to $10^{-1}$, a uniform draw on the original interval puts most of its mass in the largest decade. To give each factor-of-ten interval equal probability, draw $u$ uniformly from $[-5,-1]$ and set the rate to $10^u$. Each decade then receives a quarter of the draws in expectation. A value of exactly zero cannot be reached on this scale. Test zero separately when disabling a penalty is meaningful.

## Let earlier runs suggest the next one

**Bayesian optimisation** fits a surrogate model of validation loss as a function of the settings. Start with several different trials. Use their measured losses to estimate both a promising region and the uncertainty elsewhere. An acquisition rule proposes a setting, the expensive training run supplies a real observation, and the surrogate is updated.

For example, consider a rule that minimises predicted loss minus twice the predicted standard deviation. Candidate A has estimated loss 4.0 and uncertainty 0.1. Candidate B has estimated loss 4.3 and uncertainty 0.4. Their acquisition values are 3.8 and 3.5. The rule explores B because its uncertainty leaves room for a better result. A rule using the estimated mean alone would exploit A instead.

These estimates depend on the surrogate's assumptions. If related configurations have unrelated performance or the uncertainty estimates are poor, the extra machinery can waste trials. Independent random trials also run easily in parallel. Compare methods under the same total cost and include the time spent choosing configurations.

## Eliminate candidates in rounds

A bandit-style scheduler allocates more resources to promising runs. In **successive halving**, evaluate every active candidate at a common checkpoint, keep a fixed fraction and resume only those survivors. Use a reduction factor of two, round survivor counts up and break ties by smaller original ID. Here are five hypothetical curves of validation loss. A real scheduler would never need to compute the eliminated entries.

| ID | Epoch 2 | Epoch 6 | Epoch 12 |
| --- | --- | --- | --- |
| 0 | 5 | 3 | 2 |
| 1 | 3 | 4 | 3 |
| 2 | 4 | 2 | 1.8 |
| 3 | 2 | 4 | 1.5 |
| 4 | 6 | 2 | 1 |

At epoch two retain 3, 1 and 2. At epoch six, ID 2 leads. IDs 1 and 3 tie for the second spot, so keep 1. At epoch twelve choose 2. The winner beats the other finalist, yet the hypothetical full table shows how a late improver such as 4 can be lost forever.

```check
question: 'How many training epochs are spent if every survivor resumes from its checkpoint?'
choices:
  - '34'
  - '52'
  - '60'
answer: 0
explanation: 'The rounds cost 5 times 2, 3 times 4 and 2 times 6. Restarting at every round would cost 52. Training all five to twelve epochs would cost 60.'
```

Restore optimiser state as well as model weights when resuming. Otherwise a run may follow a different learning curve after the checkpoint. If pilot runs show poor agreement between early and late rankings, delay the first cut or reserve some full trials for slow starters. Three independent searches costing 34 epochs each would leave eighteen of the original 120 epochs for a planned follow-up.

## Evaluate the search procedure

The best measured validation score benefits from many chances to get lucky. **Nested validation** estimates how the complete selection procedure travels to new data. In each outer split, set aside the outer evaluation rows. Run the entire search on inner splits of the remaining rows. Refit the selected configuration on the outer training data and measure it once on the outer evaluation rows.

```check
question: 'Which information may the inner search use to choose when to stop a candidate?'
choices:
  - 'Losses on the outer evaluation period'
  - 'The final test score'
  - 'Losses on the inner validation periods'
answer: 2
explanation: 'Inner validation controls stopping. Using outer losses would tune the procedure to its evaluation rows, and reading the final test score would consume the independent check.'
```

For the station, use forward time splits at both levels so that every forecast uses only earlier observations. Budget each repetition of the search explicitly. Four outer runs of the 34-epoch scheduler alone would cost 136 epochs before refitting. With a single overnight allowance, a fixed validation period followed by one untouched test period may be more practical. Record the candidate list, seeds, checkpoints and decision rule so another engineer can reproduce the result.
