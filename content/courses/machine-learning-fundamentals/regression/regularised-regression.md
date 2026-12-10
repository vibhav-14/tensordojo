---
slug: regularised-regression
title: "Ridge, lasso and elastic net"
summary: "Control model flexibility, solve ridge regression and select a penalty on held-out data."
estimated_minutes: 25
prerequisites: [basis-functions, mathematics-for-machine-learning/regularisation-as-optimisation]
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

## Perturb a fit with two correlated features

Return to the bakery. Imagine that two calendar signals are already centred and usually move together. Use the four feature rows below. One set of tray readings follows the first feature. The second set changes each reading by at most $0.6$ trays to mimic a small measurement revision.

| Day | First feature | Second feature | Original target | Revised target |
| --- | ---: | ---: | ---: | ---: |
| 1 | -2 | -1.9 | 2.0 | 2.3 |
| 2 | -1 | -1.2 | 5.0 | 4.4 |
| 3 | 1 | 1.2 | 11.0 | 11.6 |
| 4 | 2 | 1.9 | 14.0 | 13.7 |

Both target means are $8$, so all four fits below have intercept $8$. The predictor using slope $3$ on feature one and zero on feature two fits the original targets exactly. After the revision, slope $3$ on feature two and zero on feature one fits exactly. Least squares moves the full weight from feature one to feature two because the revised, centred targets lie exactly along the second column and the two columns differ only slightly.

To compute the ridge fits, note that the slope system before adding the penalty has diagonal entries $10$ and $10.1$, and both off-diagonal entries are $10$. Add one to each diagonal for $\lambda=1$. The right-hand side is $[30,30]^\top$ for the original targets and $[30,30.3]^\top$ for the revised targets. A linear solve gives the rounded results below.

| Fit | Original slopes | Revised slopes | Original prediction at (1, 1.2) | Revised prediction at (1, 1.2) |
| --- | --- | --- | ---: | ---: |
| Least squares | (3, 0) | (0, 3) | 11.000 | 11.600 |
| Ridge, penalty strength 1 | (1.493, 1.357) | (1.357, 1.507) | 11.122 | 11.166 |

At that feature row, the least-squares prediction moves by $0.6$, while the ridge prediction moves by about $0.043$. This demonstrates lower sensitivity to that particular revision. Ridge pays for the stability by giving up the exact fit on the training readings. The extra diagonal makes the fitted slopes less responsive in directions that the original design can barely distinguish. If the columns were identical, least squares could redistribute the same combined slope arbitrarily. With a positive ridge penalty, the lowest-penalty redistribution assigns equal slopes to identical columns.

Recreate the two fits and then try a much larger penalty. The target revision still changes the fitted coefficients, but the whole prediction also moves closer to the intercept as the penalty grows. To decide whether that helps in practice, compare errors on later bakery days. Shrinkage can underfit when the data reliably identify a large slope. Compare several strengths on the same validation folds.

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

## Set up a fair penalty comparison

First decide which loss the evaluation should use. If a missed high-demand day is particularly costly, rank the penalty choices using a metric that reflects that cost. The model may still train on squared residuals. A different validation metric can legitimately choose a different penalty because it values the resulting errors differently.

Use the same splits for every candidate. For ordered bakery records, split by time if the model will forecast future days. A random split can give a flattering estimate if closely related days appear on both sides. Fit means and scales on each training fold, then use those same values for its held-out fold. Otherwise the held-out rows influence which slopes receive a stronger effective penalty. Give the intercept the same treatment in every candidate so the comparison isolates the regulariser.

Search across a range from weak to strong shrinkage. If the best candidate sits at the smallest or largest value tested, expand the range on that side before selecting. Record the objective convention with the result. Averaging squared residuals divides the residual term by the number of training rows. To preserve the same minimiser in the averaged objective, divide the coefficient of the penalty by that same number. Numerical strengths cannot be compared in isolation when libraries use different objective scalings.

Finally, refit the chosen pipeline using the available training data and preserve its feature transforms with the coefficients. If validation errors are close across several strengths, inspect their sensitivity across folds before interpreting a small numerical lead as evidence of a better model.

```check
question: 'Which objective can set selected slopes to exactly zero through its L1 term?'
choices:
  - 'Ridge alone, because squaring puts a corner at zero.'
  - 'Lasso, or elastic net with positive L1 weight.'
  - 'Unregularised squared loss, because its intercept is unpenalised.'
answer: 1
explanation: 'The corner comes from absolute value. Squared penalties shrink coefficients smoothly, and an intercept does not introduce an L1 term.'
```
