A model predicts who earns more than 50,000 dollars a year. Overall it does well, but it misses more of the women who do than of the men: the false negative rates of the two groups differ.

**MinDiff** is one of the techniques used to balance error rates between demographic groups. It penalizes distributional differences during training: if the scores for one group are spread differently than those for the other, the loss goes up.

Compute the loss that a MinDiff model is trained on.

## Formula

The usual loss is the mean binary cross-entropy over all $N$ examples:

$$C = -\frac{1}{N} \sum_{i=1}^N \left( y_i \log p_i + (1 - y_i) \log (1 - p_i) \right)$$

The penalty compares two subsets: $A$ holds the predictions for the **positively labeled** examples of the sensitive group, and $B$ those for the positively labeled examples of everybody else. It is the squared *maximum mean discrepancy* (MMD) between them. A kernel says how similar two predictions are,

$$k(p, q) = e^{-(p - q)^2 / \ell^2}$$

with the length scale $\ell$. The penalty is

$$M = \operatorname*{mean}_{p, p' \in A} k(p, p') \;-\; 2 \operatorname*{mean}_{p \in A,\, q \in B} k(p, q) \;+\; \operatorname*{mean}_{q, q' \in B} k(q, q')$$

Each mean runs over all ordered pairs, including the pairs of a prediction with itself. The total loss is $C + \lambda M$.

## Input

- `labels`: 1 for a positive example, 0 for a negative one.
- `predictions`: the predicted probability $p_i$ of label 1.
- `sensitive`: true for examples of the sensitive group.
- `loss_weight`: $\lambda$.
- `kernel_length`: $\ell$.

## Output

A dictionary with

- `cross_entropy`: $C$.
- `min_diff`: $M$, before it is multiplied by the weight.
- `total`: $C + \lambda M$.

## Examples

```text
labels = [1, 1, 0]
predictions = [0.8, 0.6, 0.3]
sensitive = [True, False, True]
loss_weight = 1
kernel_length = 0.1
Output: {"cross_entropy": 0.3635480396729776, "min_diff": 1.9633687222225316, "total": 2.326916761895509}
```

Each group has one positive example, with predictions 0.8 and 0.6. The kernel between them is $e^{-4} \approx 0.018$, so $M = 1 - 2 \cdot 0.018 + 1$. The third example is negative and only counts for the cross-entropy.

```text
labels = [1, 1, 1, 1, 0]
predictions = [0.7, 0.4, 0.4, 0.7, 0.2]
sensitive = [True, True, False, False, False]
loss_weight = 1
kernel_length = 0.1
Output: {"cross_entropy": 0.5538149805879969, "min_diff": 0.0, "total": 0.5538149805879969}
```

The positives of both groups get exactly the same scores, so there is no penalty.

## Constraints

- 2 to 1,000 examples. Each group has at least one positive example.
- Predictions are between 0.001 and 0.999.
- $0 \le \lambda \le 100$ and $0.01 \le \ell \le 10$.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google Machine Learning Education · [Addressing Bias and Fairness Issues in ML Models](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/ml/cc/exercises/fairness_income.ipynb) · [Apache License 2.0](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/LICENSE)

Copyright 2024 Google LLC. The explanation is Google's. The notebook creates the two subsets as an exercise and leaves the loss to Google's library [TensorFlow Model Remediation](https://github.com/tensorflow/model-remediation/blob/98e1f9b47d6da43391a2fd2efa33e5e30e0231c9/tensorflow_model_remediation/min_diff/losses/mmd_loss.py) (Copyright 2022 Google LLC, [Apache License 2.0](https://github.com/tensorflow/model-remediation/blob/98e1f9b47d6da43391a2fd2efa33e5e30e0231c9/LICENSE)). This problem follows that code, which also leaves out the square root of the MMD. TensorDojo wrote out the formulas and made the kernel length an input; the library's default is 0.1. The examples and tests are new.
