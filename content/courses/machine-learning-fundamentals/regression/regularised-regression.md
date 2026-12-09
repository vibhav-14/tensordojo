---
slug: regularised-regression
title: "Ridge, lasso and elastic net"
summary: "Control model flexibility, solve ridge regression and select a penalty on held-out data."
estimated_minutes: 10
prerequisites: [basis-functions]
problems: [ridge-closed-form]
notation: [ml-ridge-penalty, ml-ridge-system, norm-l1, norm-l2]
---

A bakery predicts next-day tray demand from temperature, orders already placed, and several overlapping calendar signals. Two calendar features often move together. A least-squares fit can assign one a large positive weight and the other a large negative weight, even when their net effect on training days is small. Regularisation can make this fit less sensitive to changes in the sample.

## Penalise the slopes

Let $\mathbf{w}$ contain the slope coefficients, $b$ the intercept, and $e_i$ the prediction minus the observed target on row $i$. This lesson uses the **sum** of squared residuals. Ridge minimises

$$
\sum_i e_i^2 + \lambda \|\mathbf{w}\|_2^2,
$$

where $\lambda\ge 0$ is the penalty strength and $\|\mathbf{w}\|_2^2$ is the sum of squared slopes. The intercept has no penalty, so increasing the penalty still allows the model to represent a nonzero baseline. A library that averages the squared errors needs a different numerical penalty strength to give the same fit.

If features have very different units, an equal-sized slope may represent a very different change in predicted demand. Fit scales on the training data, then apply them consistently. The following example uses a single feature and works directly in its supplied units.

## Solve ridge with a free intercept

The derivative with respect to $b$ is zero when residuals average to zero. Thus $b=\bar y-\bar{\mathbf x}^{\top}\mathbf{w}$, where $\bar y$ is the target mean and $\bar{\mathbf x}$ is the vector of feature means. Subtract these means to obtain $\mathbf X_c$ and $\mathbf y_c$. The slope gradient gives

$$
(\mathbf X_c^\top\mathbf X_c+\lambda\mathbf I)\mathbf{w}
=\mathbf X_c^\top\mathbf y_c,
$$

where $\mathbf I$ is the identity with one row per feature. At positive $\lambda$, the system has a unique solution even with redundant columns. Use a linear solve instead of explicitly computing an inverse. Recover the intercept after the solve.

For $x=[1,2,3]$, $y=[2,5,8]$ and $\lambda=2$, the centred columns are $[-1,0,1]$ and $[-3,0,3]$. The left coefficient is $2+2=4$ and the right-hand side is $6$, giving slope $1.5$. The intercept is $5-2(1.5)=2$. As $\lambda$ grows, the slope tends towards zero and the intercept approaches the target mean.

```check
question: 'In the example, what happens if the ridge penalty grows very large?'
choices:
  - 'The slope approaches zero and the intercept approaches $5$.'
  - 'Both the slope and the intercept approach zero.'
  - 'The slope approaches the unregularised slope $3$.'
answer: 0
explanation: 'Only the slope is penalised. The remaining constant prediction minimises squared error at the target mean, $5$.'
```

## Compare ridge, lasso and elastic net

Lasso instead uses $\lambda\|\mathbf{w}\|_1$, the sum of absolute slopes times the penalty strength. The absolute value has a corner at zero, which allows fitted slopes to be exactly zero. In coordinate descent, the solver holds other slopes fixed and updates one at a time. For lasso the update can shrink a small candidate all the way to zero. With strongly correlated features, which coefficient survives can change across training samples.

Elastic net combines the L1 and squared L2 penalties with separate nonnegative weights. L1 can make the fit sparse, while L2 can reduce sensitivity to correlated columns. A **regularisation path** plots fitted slopes as the penalty changes. Inspect it to see when features enter or leave the model. Choose the penalty on validation folds, refitting preprocessing within each training fold. Once selected, assess it on data held out from that choice.

```check
question: 'Which objective can set selected slopes to exactly zero through its L1 term?'
choices:
  - 'Ridge alone, because squaring puts a corner at zero.'
  - 'Lasso, or elastic net with positive L1 weight.'
  - 'Unregularised squared loss, because its intercept is unpenalised.'
answer: 1
explanation: 'The corner comes from absolute value. Squared penalties shrink coefficients smoothly, and an intercept does not introduce an L1 term.'
```
