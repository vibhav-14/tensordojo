---
slug: bias-variance-tradeoff
title: "The bias-variance trade-off"
summary: "Separate systematic error, training-set sensitivity and outcome noise under squared loss."
estimated_minutes: 25
prerequisites: [generalisation-and-overfitting, mathematics-for-machine-learning/estimators]
notation: [expectation, variance, ml-bias-variance-decomposition]
labs: [bias-variance-polyfit]
---

An indoor grower predicts the water used by a planter during a day. Suppose you refit the same learning procedure on several independent training datasets and evaluate all the fitted models at the same temperature and light level. Do the predictions tend to miss in one direction? How far apart are they from fit to fit? How much can actual water use vary even with those input readings fixed? Under squared loss, those three questions account for the expected prediction error.

## Fix the input and vary the training sample

For simplicity, use a single input such as temperature and write its chosen value as $x$. Write $y$ for a fresh target at that input. Let $m(x)=\mathbb{E}[y\mid x]$ be the mean target conditional on $x$. Expectation, written $\mathbb{E}$, means an average over the relevant possible draws. In this case it averages outcomes while holding the input fixed. Write $\sigma^2(x)=\operatorname{Var}(y\mid x)$ for the conditional variance, the expected squared distance of a fresh target from its conditional mean.

Each fitted model gives a value $\hat{f}(x)$. It is random because it depends on the training set. The fitting procedure can also include randomness, such as how initial weights are chosen. Let $\bar f(x)=\mathbb{E}[\hat f(x)]$ be its mean prediction over all these repetitions. The **bias** is $\bar f(x)-m(x)$, and the **prediction variance** is $\mathbb{E}[(\hat f(x)-\bar f(x))^2]$. The first quantity measures systematic displacement, and the second measures sensitivity to the training data and fitting process.

Assume the fresh target at $x$ is independent of the fitted prediction at $x$, and that the relevant second moments are finite. Then

$$
\mathbb{E}[(y-\hat f(x))^2]
=(\bar f(x)-m(x))^2
+\mathbb{E}[(\hat f(x)-\bar f(x))^2]
+\sigma^2(x).
$$

To see why, split the prediction error into three terms:

$$
y-\hat f(x)
=(y-m(x))+(m(x)-\bar f(x))+(\bar f(x)-\hat f(x)).
$$

When you square and average, the cross terms with the constant middle term vanish because both random deviations have mean zero. The remaining cross term has expectation zero by independence. Averaging the displayed identity over possible inputs gives a population decomposition when those averages are finite. The noise term is specific to the inputs you supply. An extra measurement available at prediction time can change the conditional distribution and reduce that term.

## Work all three terms on a small example

At one input, suppose the fresh target is 8 or 12 millilitres, each with probability one half. The mean is 10 and its noise variance is 4. Imagine that three equally likely training outcomes give predictions of 7, 8 and 9. Their average is 8. Their squared bias is $(8-10)^2=4$ and their prediction variance is $(1+0+1)/3=2/3$. Expected squared error is therefore $26/3$ squared millilitres.

Check by pairing each prediction with each possible target. The six squared errors are $1,25,0,16,1,9$. Their mean is $52/6=26/3$. Now try the same calculation for a procedure that always predicts 10. It has zero bias and zero prediction variance at this input. Its expected squared error is 4, entirely due to noise. The conditional mean is rarely known exactly in a real problem, especially when input values repeat infrequently. This example lets you observe the terms directly.

```check
question: "Keep the same target distribution but replace the three predictions with 6, 10 and 14, each equally likely. How do the error components change?"
choices:
  - "Squared bias falls to zero and prediction variance increases."
  - "Both squared bias and prediction variance decrease."
  - "Noise variance increases while squared bias stays the same."
answer: 0
explanation: "The mean prediction moves to 10, so squared bias is zero. The prediction variance rises from $2/3$ to $32/3$. The fresh target is still 8 or 12 with equal probability, so its noise variance is still 4."
```

## Change the learning procedure

Imagine fitting curves for water use versus temperature. A very rigid curve might miss a rapid rise at high temperatures in much the same way across datasets. A flexible curve can represent that rise, but its estimate near a sparsely observed temperature can swing as training data change. This is the classical trade-off. As capacity rises, bias can fall and variance can rise, giving a U-shaped expected test error. The exact shape depends on the problem, the sample size and how fitting selects among possible functions.

**Regularisation** changes fitting to prefer some solutions. A penalty for large coefficients can stop a polynomial from bending sharply to follow an isolated training point. This can reduce variance while adding bias. Compare penalty strengths on held-out data for the inputs you expect to see. The earlier learning-curve lesson varied data size. Here the question is what changes when you vary model flexibility or the strength of the constraint under the same evaluation design.

**Ensembling** averages predictions from several fits. For two predictions with identical variance $v$ and covariance $c$, the variance of their average is $(v+c)/2$. Covariance measures the extent to which their deviations from their means move together. Independent fits at the chosen input have $c=0$ and averaging halves the variance. Perfectly correlated deviations with $c=v$ leave it unchanged. Fitting several models with different samples or different seeds can help to the extent that it produces different errors. Averaging cannot correct a systematic displacement shared by every predictor in the ensemble.

```check
question: "Two fits have prediction variance 9 each and covariance 3 at a fixed input. What is the variance of their average?"
choices:
  - "$4.5$, the result for independent deviations"
  - "$6$"
  - "$9$, the result for perfectly correlated deviations"
answer: 1
explanation: "The averaging formula gives $(9+3)/2=6$. The smaller and larger choices use covariance 0 and 9 respectively."
```

Treat the decomposition as a way to reason about expected squared error under its assumptions. It stays valid in more flexible models, but the components need not move monotonically with model size. Similar claims for other losses require a separate argument. Use repeated evaluations on appropriate splits to compare changes when the true conditional mean and noise are unavailable.

```lab
key: bias-variance-polyfit
```
