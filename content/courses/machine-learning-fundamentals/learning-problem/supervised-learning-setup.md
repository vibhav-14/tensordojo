---
slug: supervised-learning-setup
title: "Hypotheses, losses and risk"
summary: "Use a per-example loss to compare predictors and distinguish empirical risk from population risk."
estimated_minutes: 20
prerequisites: [what-is-machine-learning, mathematics-for-machine-learning/indicator-functions, mathematics-for-machine-learning/expectation]
problems: [mean-squared-error, accuracy-score]
notation: [ml-hypothesis-class, ml-prediction-loss, indicator-function, expectation, ml-expected-risk, ml-empirical-risk]
---

A parcel room wants to estimate how many minutes a driver will wait at its loading bay. Let $\mathbf{x}$ describe the situation at arrival and $y$ be the recorded wait. A candidate function $f$ returns the estimate $\hat{y}=f(\mathbf{x})$. With a model, historical rows and a penalty for mistakes, you can make the choice of $f$ precise.

## Choose a hypothesis class

The **hypothesis class** $\mathcal{H}$ is the set of functions the learner is allowed to pick. With only the number $q$ of vans ahead in the queue, one choice is all lines of the form $f(q)=a+bq$. The parameters $a$ and $b$ are the intercept and slope. Fixing $a$ and $b$ specifies one member of the class. Restricting $b$ to non-negative values would encode the prior judgement that a longer queue should never decrease the estimated wait. A class allowing curves or a different prediction for each observed queue length gives the learner different choices.

People use the word *model* for both a family and a fitted member. When comparing two runs, say which family was available and which values were fitted. Adjusting the coefficients and choosing the family are different decisions and may use different data.

## Choose what an error costs

A **loss function** $\ell(\hat{y},y)$ charges a penalty for one prediction. Squared error charges $(\hat{y}-y)^2$. Absolute error charges $|\hat{y}-y|$. For wait times, squared error carries units of minutes squared, and doubling the magnitude of a mistake quadruples its cost. Absolute error stays in minutes and doubles the cost. If arriving too early is inconvenient and arriving too late misses a slot, a suitable loss could charge different amounts for an overestimate and an underestimate.

For classification, the indicator $\mathbb{1}[A]$ is $1$ when the condition $A$ holds and $0$ otherwise. Zero-one loss uses the condition that the predicted class differs from the target:

$$
\ell_{0\text{-}1}(\hat{y},y)=\mathbb{1}[\hat{y}\ne y].
$$

Its average is the fraction wrong, which is one minus accuracy. Zero-one loss gives identical penalties to a tentative and a very confident mistake. Small updates to a model's scores may also leave every class decision unchanged, making this loss awkward to optimise with gradients.

A **surrogate loss** is an objective used during fitting that stands in for a quantity you care about, often because it guides optimisation. Binary cross-entropy is a common example. On a positive example it uses $-\log p$, where $p$ is the predicted probability of the positive class and $\log$ is the natural logarithm. Predicting $p=0.51$ and $p=0.90$ both give the positive label at a threshold of $0.5$. Cross-entropy assigns them different losses, approximately $0.67$ and $0.11$. You can still report accuracy on held-out examples, and the operating threshold can be chosen on validation data to reflect the cost of mistakes.

## Compare average losses

Treat a future pair $(\mathbf{x},y)$ as a draw from the **data-generating distribution**, the probabilities of inputs and outcomes in the setting of interest. The **expected risk** of a fixed $f$ is

$$
R(f)=\mathbb{E}[\ell(f(\mathbf{x}),y)].
$$

Here $\mathbb{E}$ is an average weighted by the probabilities of future outcomes. For a fixed predictor, measuring on $n$ independent examples from that distribution gives a sample estimate. In practice you can compute **empirical risk** on any specified sample:

$$
\hat{R}_n(f)=\frac{1}{n}\sum_{i=1}^{n}\ell(f(\mathbf{x}^{(i)}),y^{(i)}).
$$

The hat signals an estimate and the sum visits each row once. **Empirical risk minimisation** chooses a member of $\mathcal{H}$ with the smallest training empirical risk, when a minimum exists and the optimiser can find it. The winning training score benefits from the selection. Measure the chosen function again on fresh data rather than treating that score as a clean estimate of future performance.

The abbreviation **i.i.d.** means independent and identically distributed. Independence says that one draw gives no information about another. Identical distribution says the draws follow the same probabilities. Vans in the same traffic jam can violate the first condition. A new booking policy that changes arrival patterns can violate the second when you compare old and new data. Look at how the rows were collected before relying on a random split to test your predictor.

## Work a comparison by hand

Evaluate two candidate lines using queue sizes $0,2,4$ and measured waits $4,8,19$ minutes.

| Candidate | Predictions | Absolute errors | Mean absolute error | Mean squared error |
| --- | --- | --- | --- | --- |
| $f_A(q)=4+2q$ | 4, 8, 12 | 0, 0, 7 | $7/3$ | $49/3$ |
| $f_B(q)=6+2.5q$ | 6, 11, 16 | 2, 3, 3 | $8/3$ | $22/3$ |

Mean absolute error favours $f_A$, whose total absolute error is smaller. Mean squared error favours $f_B$ because it spreads error across the three predictions and avoids the costly seven-minute miss. Try computing the two empirical risks again after replacing the last measured wait with 16. The mean absolute errors are $4/3$ for $f_A$ and $5/3$ for $f_B$. The mean squared errors are $16/3$ for $f_A$ and $13/3$ for $f_B$. The winners are still $f_A$ on absolute error and $f_B$ on squared error.

```check
question: "What makes the squared-loss comparison in the table prefer the second candidate?"
choices:
  - "It has zero error for more rows."
  - "It makes a larger maximum absolute error."
  - "Its three squared errors add to less than the single large squared error of the first candidate."
answer: 2
explanation: "The second candidate's squared errors sum to 22, versus 49 for the first. It has no exact matches and its largest error is smaller."
```

```check
question: "A model is chosen from hundreds of candidates using the training loss. What should you use to estimate the chosen model's risk?"
choices:
  - "The smallest training loss from all candidates."
  - "Mean loss on fresh examples representative of the intended use."
  - "The number of candidates considered."
answer: 1
explanation: "Fresh examples measure performance without rewarding the selection on the training sample. Neither the selected training loss nor the candidate count measures loss on new examples."
```
