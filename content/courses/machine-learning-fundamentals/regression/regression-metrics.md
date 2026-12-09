---
slug: regression-metrics
title: "Measuring regression quality"
summary: "Compare regression metrics, choose a baseline and diagnose structured residuals."
estimated_minutes: 9
prerequisites: [regularised-regression]
problems: [mean-squared-error, r2-score]
notation: [ml-regression-error-measures, ml-r-squared, sample-mean]
---

A workshop forecasts the hours needed to refurbish a tool. A handful of long jobs can dominate the average penalty. The same predictions may look acceptable under one metric and expensive under another. Start by deciding how the errors affect the person who will use the forecast.

## Put errors on the right scale

Write $y_i$ for the observed value, $\hat y_i$ for the prediction, $e_i=y_i-\hat y_i$ for the residual and $n$ for the number of predictions. Mean squared error is $\operatorname{MSE}=\sum_i e_i^2/n$. Its units are squared hours. Root mean squared error, $\operatorname{RMSE}=\sqrt{\operatorname{MSE}}$, is in hours and still weights large errors heavily. Mean absolute error, $\operatorname{MAE}=\sum_i|e_i|/n$, uses a linear penalty. A large error can still move MAE, but doubling a residual doubles its absolute contribution and quadruples its squared contribution.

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

## Match the loss to the decision

If underestimating is more expensive than overestimating, use a **pinball loss**. For a quantile level $\tau$ between zero and one, charge $\tau e_i$ when $e_i\ge 0$ and $(1-\tau)(-e_i)$ otherwise. A positive residual means the observed job took longer than predicted. At $\tau=0.8$, a two-hour underestimate costs $1.6$, while a two-hour overestimate costs $0.4$. With a continuous target distribution, a calibrated 80th-percentile prediction should be at or above the actual duration about 80 percent of the time.

Plot residuals against fitted values and relevant features. A curve suggests a missing relationship. A fan-shaped spread suggests the residual variability changes with input, called **heteroscedasticity**. You may still get useful point estimates, but a single fixed-width error band can then be misleading. Check residuals across the groups or times where predictions will be used.

```check
question: 'What does a negative held-out $R^2$ mean when the targets vary?'
choices:
  - 'The predictions have greater squared error than the evaluation-set mean baseline.'
  - 'Every prediction is negative.'
  - 'The target variance is zero.'
answer: 0
explanation: 'The numerator exceeds the positive denominator. The sign gives information about relative squared error, which says nothing about whether the predictions themselves are positive.'
```
