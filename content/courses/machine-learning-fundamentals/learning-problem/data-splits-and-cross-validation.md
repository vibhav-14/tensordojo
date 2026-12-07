---
slug: data-splits-and-cross-validation
title: "Train, validation and test splits"
summary: "Separate fitting, model selection and final evaluation, and choose folds that respect the data."
estimated_minutes: 20
prerequisites: [generalisation-and-overfitting]
problems: [kfold-indices]
notation: [ml-fold-count, ml-dataset-splits]
---

A repair service predicts whether a customer's first report should be escalated. It has 240 labelled reports. Before choosing a model, the team must decide which records it can use to build the predictor and which it can use to judge its work. Reserve data according to the decisions it will support.

## Give each split a job

Write $\mathcal{D}_{\text{train}}$, $\mathcal{D}_{\text{val}}$ and $\mathcal{D}_{\text{test}}$ for the training, validation and test sets. Use training data to learn parameters and fit preprocessing. Use validation data to choose the family, complexity, features or decision threshold. Use test data to estimate the performance of the pipeline chosen through those decisions.

For independent reports from the same period and population, a possible hold-out is 144 training rows, 48 validation rows and 48 test rows. You also need enough positive cases to make the selected metric useful. In a study of rare defects, splitting 48 rows off at random could leave very few positive cases for testing. Think about the number of relevant events per split and the uncertainty of a score before settling on a ratio.

Suppose models with five and fifteen neighbours both train on the first partition, then score 38 and 42 correct classifications respectively out of the 48 validation rows. Their accuracies are about 79.2% and 87.5%. Choose the fifteen-neighbour pipeline if validation accuracy was the selection criterion. You can refit that pipeline on train and validation combined before running it once on the test set. Keep choices such as the feature set and the procedure for setting a threshold fixed at this point. If you use the test score to redesign the model, a fresh evaluation set is needed for a similarly independent estimate.

## Rotate the validation subset

When one validation set is too small for a stable comparison, use **$k$-fold cross-validation** within the data available for development. Here $k$ is the number of folds. In the basic scheme, assign each row to one fold. For every candidate pipeline, hold out fold 0 and fit a fresh copy to all other folds. Score it on fold 0. Repeat with each of the remaining folds as validation. Each row gets one prediction from a model fitted without it.

Take six reports with class labels in row order $[8,2,8,2,8,8]$. For $k=3$, the exercise linked below assigns these zero-based indices:

| Run | Validation rows | Training rows |
| --- | --- | --- |
| 1 | 0, 5 | 1, 2, 3, 4 |
| 2 | 1, 2 | 0, 3, 4, 5 |
| 3 | 3, 4 | 0, 1, 2, 5 |

Suppose the validation accuracies are $1/2$, $2/2$ and $1/2$. Since the folds are equally sized, the mean fold accuracy is $2/3$, which also equals the pooled fraction correct. For unequal folds, pooled accuracy weights by validation count, while an unweighted mean gives each fold equal influence. Record which aggregation answers your question. Metrics based on cross-row comparisons, such as area under a ranking curve, can behave differently when pooled across fitted models.

**Stratification** distributes class labels across folds so each fold gets a similar share of each class when possible. With only two rows of class 2 in the example, at least one fold lacks that class. A metric that requires both classes cannot be computed on every fold. Consider fewer folds or collect more examples, while keeping the design aligned to your application.

**Leave-one-out** uses one held-out row per run. It trains on almost the whole dataset each time and can require many fits. Estimates from strongly overlapping training sets are correlated. A one-row fold cannot support metrics that require variation in the validation labels. Consider it for very small, independent datasets with a cheap model and a measure you can compute across the resulting predictions.

```check
question: "Using validation folds $[0,5]$, $[1,2]$ and $[3,4]$, which rows train the third model?"
choices:
  - "$[3,4]$"
  - "$[0,1,2,5]$"
  - "$[0,1,2,3,4,5]$"
answer: 1
explanation: "The third run holds out rows 3 and 4. The first choice uses only validation rows, and the last reveals them during training."
```

## Respect groups and time

Use a **grouped split** when related observations should stay together. If one customer sends multiple updates about a single incident, assigning whole incidents to folds prevents the model from learning the same event in training and validation. If deployment means predicting for customers never seen before, group by customer. Stratification can be useful alongside grouping, although keeping groups intact may prevent perfectly even class counts.

Use a **temporal split** for forecasting. Fit on earlier dates and validate on later dates. In a rolling evaluation, validation windows move forward and each fit uses data available before its window. An expanding training window keeps earlier observations. A sliding window retains a fixed history. Leave a gap when it takes time for labels to mature or when an outcome window would overlap the validation start. Simulate what the team knows when it issues a prediction.

## Separate tuning and scoring with nested cross-validation

When there is no separate test set and you want to assess a tuning procedure, use **nested cross-validation**. The outer split reserves assessment rows. Within the outer training rows, an inner cross-validation selects a configuration. Refit that configuration on the entire outer training partition and score on its outer hold-out. Repeat on every outer fold. The outer scores evaluate the workflow, including how it tunes. Different outer runs can choose different configurations. Once you have reported the outer estimate, you can tune again on the full dataset to train a final model.

```check
question: "The same compressor contributes several near-duplicate readings. The model will be used on unseen compressors. What should determine fold membership?"
choices:
  - "The compressor identity, assigning all its readings together."
  - "The individual reading's row number after shuffling."
  - "The outer hold-out score, after looking at several candidate partitions."
answer: 0
explanation: "A compressor-level split matches the intended use. Shuffling rows can mix nearly identical readings from one compressor across folds. Choosing partitions by outer score uses those assessment results for a selection decision."
```
