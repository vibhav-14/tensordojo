A binary classifier returns a score between 0 and 1. A **classification threshold** turns the score into a decision: examples with a higher score are predicted positive.

Experiment with different values for the classification threshold. Which value produces the highest accuracy? Relying solely on accuracy, particularly for a class-imbalanced dataset, can be a poor way to judge a classification model, so report precision and recall for that value too.

## Formula

An example is predicted positive when its score is **greater than** the threshold. Then

$$\text{accuracy} = \frac{\text{correct predictions}}{\text{all examples}} \qquad \text{precision} = \frac{TP}{TP + FP} \qquad \text{recall} = \frac{TP}{TP + FN}$$

where $TP$ counts positives predicted positive, $FP$ negatives predicted positive, and $FN$ positives predicted negative.

## Input

- `labels`: 1 for a positive example, 0 for a negative one.
- `scores`: the score of each example, in the same order.
- `thresholds`: the values to try, in any order.

## Output

A dictionary with the best `threshold` and its `accuracy`, `precision` and `recall`.

## Rules

1. If several thresholds reach the highest accuracy, return the lowest of them.
2. If nothing is predicted positive, precision is 0. If there are no positive examples, recall is 0.

## Examples

```text
labels = [0, 0, 1, 1]
scores = [0.1, 0.4, 0.35, 0.8]
thresholds = [0.5, 0.3]
Output: {"threshold": 0.3, "accuracy": 0.75, "precision": 0.6666666666666666, "recall": 1.0}
```

Thresholds 0.3 and 0.5 both classify three of the four examples correctly, so the lower one wins. It finds both positives, with one false alarm.

```text
labels = [0, 0, 0, 1, 0, 0, 0, 0, 0, 0]
scores = [0.2, 0.6, 0.1, 0.3, 0.7, 0.15, 0.05, 0.22, 0.4, 0.12]
thresholds = [0.25, 0.5, 0.8]
Output: {"threshold": 0.8, "accuracy": 0.9, "precision": 0.0, "recall": 0.0}
```

Only one example in ten is positive, and this model ranks it badly. Predicting "negative" for everything is 90% accurate, but the recall of 0 shows that this is worth nothing.

## Constraints

- 1 to 5,000 examples and 1 to 1,000 thresholds.
- Scores and thresholds are between 0 and 1. A score can be equal to a threshold.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google Machine Learning Education · [Binary Classification](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/ml/cc/exercises/binary_classification.ipynb) · [Apache License 2.0](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/LICENSE)

Copyright 2020 Google LLC. The question and most of the introduction are Google's, from tasks 3 and 4 of the notebook. Google trains a model and tries thresholds by hand; TensorDojo starts from the scores. The rules, examples and tests are new.
