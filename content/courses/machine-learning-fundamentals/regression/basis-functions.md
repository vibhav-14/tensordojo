---
slug: basis-functions
title: "Polynomial and basis-function regression"
summary: "Transform inputs so a linear fit can represent curved responses."
estimated_minutes: 20
prerequisites: [linear-regression-gradient-descent, bias-variance-tradeoff]
problems: [polynomial-features]
notation: [ml-basis-features]
labs: [bias-variance-polyfit]
---

A greenhouse controller records power draw at different vent settings. Near the middle of its range the relationship is nearly flat, while at either extreme the load rises. A straight line cannot bend in both directions. By creating new columns before training, you can fit curved predictions using the same linear least-squares machinery.

## Turn each input into a row of features

A **basis function** transforms an input in a predetermined way. Collect the results into a vector $\boldsymbol{\phi}(\mathbf{x})$, where $\mathbf{x}$ is the original input. For one numeric input $x$, the quadratic expansion is $\boldsymbol{\phi}(x)=(1,x,x^2)^\top$. A row for $x=-3$ is $[1,-3,9]$. The first column supplies the intercept, so exclude an additional intercept when using that column.

Let $\mathbf{w}$ be the weights on the expanded columns. The prediction is $\hat y=\mathbf{w}^\top\boldsymbol{\phi}(\mathbf{x})$. Fix $x$ and the prediction is linear in the weights. Vary $x$ and it can be curved. For $\mathbf{w}=(6,1,0.5)^\top$, $x=-2$ gives $\hat y=6$ and $x=2$ gives $\hat y=10$. These values need only a dot product after the feature transformation.

```check
question: 'What row does the expansion through degree 3 produce for $x=-2$?'
choices:
  - '$[1,-2,4,-8]$'
  - '$[1,2,4,8]$'
  - '$[-2,4,-8]$'
answer: 0
explanation: 'Use ascending powers starting at zero. Odd powers preserve the sign of a negative input, while the degree-zero column is one.'
```

## Choose where the curve can bend

A polynomial basis is global. A high power can strongly affect predictions near the ends of the observed range and outside it. A **radial basis function** can make the effect local. Choose a centre $c$ and positive width $s$. The feature $\exp(-(x-c)^2/(2s^2))$ equals one at the centre and falls as $x$ moves away. With $c=4$ and $s=2$, the value at $x=6$ is $\exp(-0.5)$, about $0.607$. Several centres allow the fit to adjust separate regions.

A **spline** joins pieces of polynomials at locations called knots. Constraints at the joins can make the resulting curve and some of its derivatives continuous. Knot placement controls where the curve can adapt. Select knots or radial centres from training data or specify them ahead of time.

## Check whether the extra columns help

Track validation error as you increase degree. A higher degree enlarges the set of curves, so an exact optimiser can preserve or improve training error. Validation error can increase when new columns fit fluctuations that do not repeat. Try comparing a linear and a quadratic fit on the same folds before trying a much higher degree.

Powers can have vastly different scales. With values near ten, a sixth power is near a million. Nearby powers can also be strongly correlated, making the design ill-conditioned. Small perturbations can then move coefficients substantially. Scale the original feature using training statistics, prefer a stable least-squares solver and check the range where predictions will be used. Adding interactions multiplies the column count. With four inputs, a quadratic design already includes four squares and six distinct pairwise products before counting the four original inputs and intercept.

### Fit three degrees on the same split

Suppose the greenhouse engineer can adjust the vent between settings $-2$ and $2$ during a short calibration run. Five training readings follow. At the last setting the power meter recorded an extra burst, so the last reading is higher than the underlying curve for this example. Train on the reading as recorded. Hold back the second table until after fitting.

| Training setting | -2 | -1 | 0 | 1 | 2 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Power reading | 8 | 5 | 4 | 5 | 10 |

| Validation setting | -1.5 | 0.5 | 2.5 |
| --- | ---: | ---: | ---: |
| Power reading | 6.25 | 4.25 | 10.25 |

Fit degrees 1, 2 and 4 with one row per setting. For each degree, build columns from the constant through the highest power. Solve least squares on the training rows and use the fitted coefficients to predict all three validation rows. The validation readings in this example follow $4+x^2$, but the fit receives only the training table.

| Degree | Training MSE | Validation MSE | Prediction at 2.5 |
| --- | ---: | ---: | ---: |
| 1 | 4.72 | 4.62 | 7.40 |
| 2 | 0.091 | 2.29 | 12.86 |
| 4 | 0 | 8.08 | 15.17 |

The line misses the bend and undershoots the outer validation reading. The quadratic fits the bend with a small training error and the lowest validation MSE of the three. The quartic has five independent coefficients for five distinct training inputs, so it matches the last training point exactly, burst included. At $2.5$ its error is nearly five units. Squaring that error makes it dominate the validation average. The validation MSE rises from $2.29$ to $8.08$ even as training MSE reaches zero.

To reproduce the table, construct the design with the same powers on both splits. `np.vander(x, degree + 1, increasing=True)` produces the columns in ascending power order. Solve with `np.linalg.lstsq(train_design, y_train, rcond=None)[0]` and multiply the validation design by the resulting coefficient vector. Square the residuals before taking their mean. The zero displayed in the table is the exact interpolation result, with a negligible floating-point residual in the numerical solve.

### Separate interpolation from extrapolation

The point at $2.5$ lies outside the training interval. The two interior validation points alone would tell a different story about this small dataset. If the controller rarely operates beyond the calibration range, report interior performance separately. If it does operate there, collect more outer-range observations or choose a model whose extrapolation is physically plausible. A low average validation error only describes the mixture of inputs in the chosen split.

Try removing the outer validation point and recomputing the MSE for each degree. Which model would you choose for interpolation alone? Then return the point and explain why the choice changes. Finally, ask what would happen if the high training reading represented a genuine change in load instead of a one-off burst. The right follow-up would be repeat measurements near that setting. Higher degree by itself cannot tell whether the change is reproducible.

### Select a basis as part of the pipeline

If you choose degree, knot positions or radial widths from the validation results, those results have helped make a modelling decision. Use a final test set for a separate performance estimate. The same principle applies to a data-dependent transformation. When trying a polynomial with standardised inputs, calculate the centre and scale from the training portion of each fold, transform its held-out rows with those values, then construct the same powers in the same order. A fixed map such as squaring a raw value has no fitted statistics. The centre of a learned radial feature does.

The smallest design that captures the useful shape is often the easiest one to inspect. Plot the fitted curve and the training and validation points together. Look for oscillation between nearby points and large swings just beyond the observed range. Compare coefficients only between models with the same feature representation. A coefficient on a centred square represents a different feature from a coefficient on the square of the raw setting, even when the two fitted curves are similar.

```check
question: 'A higher degree reduces training error but increases held-out error across several splits. Which response follows from the evidence?'
choices:
  - 'Select the higher degree because its training fit is tighter.'
  - 'Choose the lower degree for the current evaluation, or test regularisation on the same splits.'
  - 'Refit the feature transformation on the held-out rows.'
answer: 1
explanation: 'Validation compares generalisation. A tighter training fit is expected with more columns, and fitting transformations on held-out rows introduces leakage.'
```

```lab
key: bias-variance-polyfit
```
