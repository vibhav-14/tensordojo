---
slug: basis-functions
title: "Polynomial and basis-function regression"
summary: "Transform inputs so a linear fit can represent curved responses."
estimated_minutes: 8
prerequisites: [linear-regression-gradient-descent, bias-variance-tradeoff]
problems: [polynomial-features]
notation: [ml-basis-features]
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

```check
question: 'A higher degree reduces training error but increases held-out error across several splits. Which response follows from the evidence?'
choices:
  - 'Select the higher degree because its training fit is tighter.'
  - 'Choose the lower degree for the current evaluation, or test regularisation on the same splits.'
  - 'Refit the feature transformation on the held-out rows.'
answer: 1
explanation: 'Validation compares generalisation. A tighter training fit is expected with more columns, and fitting transformations on held-out rows introduces leakage.'
```
