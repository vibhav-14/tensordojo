---
slug: generalisation-and-overfitting
title: "Generalisation, overfitting and underfitting"
summary: "Diagnose fit by comparing held-out and training errors across model capacities and sample sizes."
estimated_minutes: 20
prerequisites: [supervised-learning-setup]
notation: [ml-split-specific-risk]
labs: [bias-variance-polyfit]
---

A city library uses recorded visits to forecast how many returns are likely at its sorting desk. A model that remembers each training date can predict all past counts exactly. Given a date outside those records, the lookup tells it very little. **Generalisation** is the ability to perform well on new examples from the setting you intend to serve.

## Compare two measurements of the same model

Let $\hat{R}_{\text{train}}$ be mean loss on the rows used for fitting and $\hat{R}_{\text{test}}$ the same kind of mean loss on held-out test rows. Their difference $\hat{R}_{\text{test}}-\hat{R}_{\text{train}}$ is an observed **generalisation gap**. With sufficiently representative test data it helps estimate how much better the model fits the training sample than new examples. The observed gap varies across samples. A tiny gap could mean both errors are low, or both are high. Test loss can be lower by chance or because the test cases are systematically easier.

During development, compare training and **validation** loss so a separate test set stays available for the final performance estimate. A hold-out should represent the intended use. If the library will forecast demand for later weeks, a random split that puts adjacent days on both sides may give an optimistic picture. Events, closures and school schedules can affect several neighbouring days at once.

## Vary capacity while holding the split fixed

**Capacity** describes how varied the relationships a model can represent are. A constant predictor can learn a typical count from the training rows. A model that uses the weekday and whether a closure is scheduled can represent regular variation. A very flexible tree can use many narrow rules that isolate a date or a handful of similar days. Flexibility under a fixed feature set also depends on constraints such as minimum leaf size, which limits how few training observations can share a tree prediction.

Imagine three fitted library models scored in mean absolute error, in returns per day, using the same training and validation periods:

| Model | Training MAE | Validation MAE | Validation minus training |
| --- | --- | --- | --- |
| One constant | 17 | 19 | 2 |
| Weekday and scheduled events | 8 | 10 | 2 |
| Fine-grained rules | 1 | 16 | 15 |

The constant is a plausible case of **underfitting**. Its high training error and the second model's improvement suggest it cannot express patterns already visible in the training data. The most flexible model shows evidence of **overfitting**. Making the training error much smaller came with worse held-out performance. The second is preferable on the observed validation set. Check the partition, measurement and feature availability before attributing every gap to capacity. The flexible model might use a feature computed differently in training and live operation, or the demand pattern might have shifted.

## Read learning curves

A **learning curve** plots performance against training set size. For each size, fit from scratch to a training subset and measure training and held-out loss. Keep the held-out period fixed for comparable readings, and use repeated valid splits or subsets when practical. With time-ordered data, choose subsets and evaluation dates that preserve the forecasting direction. A graph of loss against optimisation steps answers a different question about the progress of training.

| Available training days | Simple model train / validation | Flexible model train / validation |
| --- | --- | --- |
| 30 | 14 / 19 | 2 / 23 |
| 90 | 15 / 18 | 4 / 15 |
| 180 | 16 / 18 | 6 / 12 |

For the simple model, both errors flatten at relatively high levels. Adding similar days may help little if the representation cannot capture weekly patterns. Try adding known schedule features or allowing the model more flexibility, then compare on the same validation period. For the flexible model, validation error drops as training days grow, while training error rises because the larger sample is harder to fit closely. Its gap shrinks from 21 to 6 returns per day. More diverse training days or tighter constraints are reasonable options to test.

```check
question: "At 180 days, which change is most directly suggested by the simple model's curve, given that the flexible model reaches validation MAE 12?"
choices:
  - "Report the simple model's training MAE as its validation MAE."
  - "Check a richer set of features or a more flexible model on the same validation period."
  - "Conclude that the simple model generalises better because it has a smaller gap."
answer: 1
explanation: "The simple model's train and validation errors have plateaued, and the flexible model achieves lower validation error. Reporting training error changes the measurement, and a small gap can accompany two large errors."
```

## Explore memorisation and interpolation

As a short experiment, write down training counts for four Mondays, say 26, 18, 22 and 22 returns. The single weekday prediction trained by minimising squared error is their mean, 22. A date lookup fits all four exactly but needs a fallback for later Mondays. Let its fallback be 18. On two new Mondays with counts of 20 and 26, the weekday predictor gets squared errors of 4 and 16, and the lookup gets 4 and 64. The lookup traded a zero training error for a higher mean squared error on these future days.

**Interpolation** means fitting every training outcome exactly. The simple picture predicts held-out error will first improve and then get worse as flexibility rises. Some setups exhibit **double descent**: error can rise near the point where the model just manages to interpolate and fall again for even more flexible models. The behaviour depends on the data and training method, including which interpolating solution the optimiser finds. Measure performance across the range you care about.

```check
question: "A model has training mean squared error 0 and validation mean squared error 15. What does this establish by itself?"
choices:
  - "The model matches every training target exactly and has a higher measured error on validation."
  - "Every model with enough parameters will fail on the validation data."
  - "Overfitting is the sole possible reason for the gap."
answer: 0
explanation: "Each squared error is non-negative and is zero only at an exact match, so a mean of zero means the model interpolates the training data. The validation measurement cannot identify the sole cause of the gap or predict what every flexible model will do."
```

```lab
key: bias-variance-polyfit
```
