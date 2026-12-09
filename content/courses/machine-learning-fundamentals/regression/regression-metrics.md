---
slug: regression-metrics
title: "Measuring regression quality"
summary: "Compare regression metrics, choose a baseline and diagnose structured residuals."
estimated_minutes: 20
prerequisites: [regularised-regression]
problems: [mean-squared-error, r2-score]
notation: [ml-regression-error-measures, ml-r-squared, sample-mean]
---

A workshop forecasts the hours needed to refurbish a tool. A handful of long jobs can dominate the average penalty. The same predictions may look acceptable under one metric and expensive under another. Start by deciding how the errors affect the person who will use the forecast.

## Put errors on the right scale

Write $y_i$ for the observed value, $\hat y_i$ for the prediction, $e_i=y_i-\hat y_i$ for the residual and $n$ for the number of predictions. Mean squared error is $\operatorname{MSE}=\sum_i e_i^2/n$. Its units are squared hours. Root mean squared error, $\operatorname{RMSE}=\sqrt{\operatorname{MSE}}$, is in hours and still weights large errors heavily. Mean absolute error, $\operatorname{MAE}=\sum_i|e_i|/n$, uses a linear penalty. A large error can still move MAE, but doubling a residual doubles its absolute contribution and quadruples its squared contribution.

Here the residual is observation minus prediction. The gradient-descent and regularisation lessons used prediction minus observation. Squared and absolute errors give the same results under either convention. The sign matters for the pinball loss below because an underestimate should carry the intended penalty.

Take observations $[3,5,10]$ and predictions $[4,5,7]$. The residuals are $[-1,0,3]$. The MAE is $4/3$ hours, the MSE is $10/3$ hours squared and the RMSE is about $1.83$ hours.

```check
question: 'If a single residual grows from 2 to 4 hours, what happens to its contribution before averaging?'
choices:
  - 'Both its absolute and squared contributions double.'
  - 'Its absolute contribution doubles and its squared contribution quadruples.'
  - 'Its squared contribution doubles and its absolute contribution stays fixed.'
answer: 1
explanation: 'The absolute magnitude goes from 2 to 4. Squaring takes it from 4 to 16.'
```

## Compare with a constant baseline

Let $\bar y$ be the mean observed target in the evaluation set. For varying targets the coefficient of determination is

$$
R^2=1-\frac{\sum_i (y_i-\hat y_i)^2}{\sum_i(y_i-\bar y)^2}.
$$

It is one for an exact fit and zero when the squared error equals that of the constant evaluation-set mean. It can be negative. In the workshop example, $\bar y=6$ and the denominator is $9+1+16=26$. The score is $1-10/26=8/13$. The baseline in this formula is descriptive. To compare actual deployable methods, fit a constant on training data and score it on the same held-out examples as the model.

For constant targets the denominator is zero. The linked exercise assigns one to exact predictions and zero to any mismatch in that case. Report the convention if you include constant-target sets in an analysis. Mean absolute percentage error uses $|e_i/y_i|$ per row, so it is undefined at zero and can give enormous weight to small target values. Absolute or squared loss may better reflect the actual cost there.

### Two ways R² can mislead

**Training R² cannot fall when a least-squares model gains extra features.** This holds for an exact unpenalised fit on the same training rows, when the larger model includes the smaller one. With the old coefficients and zero weights on the new features, the old predictions are still possible. Minimising squared error over the larger set can only keep or reduce the training sum of squared errors. The observed-target baseline stays fixed, so training R² stays the same or rises. The argument says nothing about held-out error. It also does not apply if the rows, objective or fitting constraints change so that the original fit is no longer possible.

If you add a high-degree polynomial feature and training R² increases, keep the evaluation rows fixed and compare held-out scores. A model can capture real curvature and improve on both sets. It can also fit a training quirk that disappears on new rows. In the basis-function example, the quartic reaches perfect training fit yet has substantially higher validation squared error than the quadratic. The held-out R² would therefore be lower for the quartic on those same validation rows.

**R² depends on the spread of the observed evaluation targets.** Take two groups of three tool repairs. Give the models the same residuals $[1,0,-1]$ hours on both groups. Each has squared error $2$ and the same MAE and RMSE.

| Group | Observed hours | Predicted hours | Baseline squared error | R² |
| --- | --- | --- | ---: | ---: |
| Similar jobs | 9, 10, 11 | 8, 10, 12 | 2 | 0 |
| Mixed jobs | 5, 10, 15 | 4, 10, 16 | 50 | 0.96 |

Both means are $10$. In the mixed group a constant estimate is a much weaker baseline because the targets have wider spread. The same prediction errors produce a much higher R². For a fair comparison of two models, use the same evaluation rows and weights, with the same definition of the baseline. If you must report scores for different slices, show a metric in target units and the slice sizes alongside R². That helps distinguish absolute accuracy from the difficulty of beating each slice's mean.

Try writing both scores for predictions equal to the mean of $10$. They are both zero, even though the predictions miss by much more in the mixed group. Then hold the observations fixed and change only one model's predictions. A higher score now really does correspond to smaller squared error because the denominator is shared.

## Match the loss to the decision

If underestimating is more expensive than overestimating, use a **pinball loss**. For a quantile level $\tau$ between zero and one, charge $\tau e_i$ when $e_i\ge 0$ and $(1-\tau)(-e_i)$ otherwise. A positive residual means the observed job took longer than predicted. At $\tau=0.8$, a two-hour underestimate costs $1.6$, while a two-hour overestimate costs $0.4$. With a continuous target distribution, a calibrated 80th-percentile prediction should be at or above the actual duration about 80 percent of the time.

Plot residuals against fitted values and relevant features. A curve suggests a missing relationship. A fan-shaped spread suggests the residual variability changes with input, called **heteroscedasticity**. You may still get useful point estimates, but a single fixed-width error band can then be misleading. Check residuals across the groups or times where predictions will be used.

## Turn the diagnostics into an evaluation

Keep predicted and observed durations paired by job identifier before calculating metrics. If a metric changes after filtering out unmatched rows, report both the number retained and why the missing rows were excluded. A model that fails to produce predictions for difficult jobs can look more accurate when the evaluation silently discards them. Check coverage alongside the error measures.

Use a residual plot to decide which comparison to run next. For example, if residuals become increasingly positive on larger jobs, the model is underpredicting those jobs under this lesson's sign convention. Add a candidate feature that would be known at prediction time, then compare its errors on the same held-out rows. If the concern is a wider spread instead of a shifted centre, compare prediction intervals or quantile forecasts across the groups. A single overall MAE can hide both patterns.

For a handoff, record the split, target units, metric definition and baseline together. Give at least one score in target units when the reader needs to judge operational impact. For the workshop, a score expressed in hours can guide how much time to reserve. R² answers the separate question of how much better the squared errors are than a mean-based baseline on those particular rows.

```check
question: 'What does a negative held-out $R^2$ mean when the targets vary?'
choices:
  - 'The predictions have greater squared error than the evaluation-set mean baseline.'
  - 'Every prediction is negative.'
  - 'The target variance is zero.'
answer: 0
explanation: 'The numerator exceeds the positive denominator. The sign gives information about relative squared error, which says nothing about whether the predictions themselves are positive.'
```
