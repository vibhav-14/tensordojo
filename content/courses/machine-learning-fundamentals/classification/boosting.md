---
slug: boosting
title: "Boosting and gradient-boosted trees"
summary: "Trace a round of AdaBoost, derive pseudo-residuals from a loss and fit a sequence of small corrective trees."
estimated_minutes: 25
prerequisites: [bagging-and-random-forests]
problems: [boosting-residuals]
notation: [ml-boosting-update, ml-pseudo-residual, sigmoid-function]
---

A bookbinder estimates how many minutes a batch will spend at the trimming station. An average works for ordinary batches, but the smallest batches finish early and the thickest run late. Instead of discarding the original estimate, the bookbinder can add a correction. After applying that correction, another pattern may appear in the errors. **Boosting** builds an ensemble by repeating this process, letting each new learner respond to the current fit.

A weak learner in this setting is a restricted model that can capture some useful signal. A **decision stump** makes one split and outputs one value on each side. One stump cannot describe every pattern in trimming time. A sum of stumps on a single feature can form a staircase with many levels. Deeper trees can express interactions between several measurements within an individual correction.

## Change which rows matter

First consider a classification version of the problem. The binder wants to predict whether a batch will miss its dispatch slot. In binary AdaBoost, use labels $y_i$ and classifier predictions $h(\mathbf x_i)$ in $\{-1,+1\}$. Start with equal nonnegative row weights summing to one. Fit a classifier using these weights and call the sum of the weights on its incorrect predictions $\epsilon$.

For a learner with $0<\epsilon<1/2$, give it a positive vote weight

$$
a=\frac12\log\frac{1-\epsilon}{\epsilon}.
$$

Multiply each row's current weight by $\exp(-a y_i h(\mathbf x_i))$ and renormalise the weights to sum to one. Correct examples have sign product one and receive the factor $e^{-a}$. Misclassified examples receive $e^a$. The next classifier sees more weight on the training rows its predecessor missed. Predict using the sign of the sum of the learners' votes weighted by their respective coefficients.

Suppose the first stump misses two out of eight equally weighted batches. Its weighted error is $1/4$ and its coefficient is $(\log 3)/2$, about $0.5493$. The ratio of the incorrect multiplier to the correct multiplier is $e^{2a}=3$. Each missed batch now carries three times the weight of each correctly classified batch. The normalising count in these relative units is $2(3)+6(1)=12$, so each missed batch receives $1/4$ and each correct one receives $1/12$.

A learner with error one half gets a zero coefficient, so it adds nothing. A perfect fit makes the formula singular and is a reason to stop that training procedure. Repeatedly increasing the relative weight of stubborn mistakes can cause problems when a dispatch label was recorded incorrectly. Inspect persistent high-weight examples and evaluate the sequence on clean held-out data.

```check
question: 'After the first update in the eight-batch example, what is the combined weight on the two missed batches?'
choices: ['$1/4$', '$1/2$', '$3/4$']
answer: 1
explanation: 'Each missed row has weight $1/4$, giving $1/2$ together. One quarter was their combined weight before the update, and three quarters was the original share of correct rows.'
```

## Follow the loss downhill

Gradient boosting gives a general recipe for correcting predictions. Let $F_{m-1}(\mathbf x)$ be the current score after $m-1$ rounds. Write $\ell(y,F)$ for the loss of score $F$ against target $y$. Imagine adjusting the score on each training example independently. The steepest downhill direction in those score coordinates is the negative gradient. Its entries are the **pseudo-residuals**

$$
r_{im}=-\left.\frac{\partial\ell(y_i,F)}{\partial F}\right|_{F=F_{m-1}(\mathbf x_i)}.
$$

We need a rule that also predicts a correction for a future input. Fit a small regression tree $h_m$ to the pseudo-residuals using the training features. In the simplest version, add its predictions to the running fit with a positive learning rate $\nu$, often called shrinkage:

$$
F_m(\mathbf x)=F_{m-1}(\mathbf x)+\nu h_m(\mathbf x).
$$

This is gradient descent in function space. At each round the available trees restrict which direction the model can follow. Some implementations refine the numerical value at each leaf by minimising the chosen loss there after the tree structure has been found.

For half squared loss $\ell(y,F)=(y-F)^2/2$, the derivative with respect to the score is $F-y$. The negative derivative is the ordinary residual $y-F$. For binary cross-entropy with labels zero and one, the score is a logit and the probability is $\sigma(F)$. The earlier logistic regression calculation gives the pseudo-residual $y-\sigma(F)$. A positive example currently assigned probability $0.7$ therefore asks for a positive correction of $0.3$ in the gradient target. The eventual model adds a fitted correction to the logit before converting it back to a probability.

```check
question: 'For half squared loss a batch takes 8 minutes and the current fit predicts 11. What pseudo-residual should the next tree see?'
choices: ['$3$', '$-6$', '$-3$']
answer: 2
explanation: 'Subtract the prediction from the target to get $8-11=-3$. The positive value is the derivative before negation. The factor of two cancels the half in the loss.'
```

## Fit one round by hand

Consider four batches in ascending thickness order with thickness readings $(1,2,3,4)$ and trimming times $(2,4,8,10)$. A constant minimising squared error is the mean, so initialise every prediction at 6. The residuals are $(-4,-2,2,4)$. The initial sum of squared errors is $16+4+4+16=40$.

Try a split at 2.5. The left residual mean is $-3$ and the right mean is $3$. Subtract these fitted corrections from the residuals to obtain $(-1,1,-1,1)$, with squared sum 4. At threshold 1.5 the left residual is fitted exactly but the right mean is $4/3$. Those three right residuals have squared sum 24 before centring, so the within-leaf squared sum is $24-3(4/3)^2=56/3$. The split at 3.5 gives the same value by symmetry. The middle threshold wins.

Now shrink the winning corrections by $\nu=0.5$. The predictions become $(4.5,4.5,7.5,7.5)$. The new residuals are $(-2.5,-0.5,0.5,2.5)$, with squared sum 13. The value 4 above measured how well the full stump could fit the residuals. The value 13 measures the errors after applying only half its correction. Confusing these quantities can make a correct training trace look inconsistent.

```check
question: 'Keep the first stump fixed but use a learning rate of $0.2$. What is the new prediction for the thickest batch?'
choices: ['$6.6$', '$9$', '$0.6$']
answer: 0
explanation: 'The right leaf predicts a correction of three. The applied change is $0.2(3)=0.6$, added to the old six. Nine applies the entire unscaled correction.'
```

## Tune the sequence as a whole

A smaller learning rate usually needs more rounds to reach a comparable fit. A deeper tree can pick up interactions in one round but can also give large corrections to small, noisy groups. Limit depth, require a minimum amount of data per leaf and consider penalties on leaf values. Regularised boosted trees are a common starting point for tabular data because threshold rules capture nonlinear effects, and the sequence can refine a useful coarse partition.

For **early stopping**, record validation loss after each round and keep the best iteration. Allow a few rounds without improvement to avoid stopping on a single fluctuation. If the lowest validation loss occurs at round 35 and training ends at round 42, restore the fit through round 35 for prediction. Reserve a separate test split for the final estimate because choosing the iteration has already used the validation outcomes.

Compare this with the forest from the previous lesson. Each forest tree can train independently and the final average reduces sensitivity to the sample. A boosting round depends on the accumulated predictions and can correct a systematic pattern left by earlier rounds. A new batch must traverse the retained trees in either approach. When deciding which one to deploy, measure held-out quality, prediction cost and sensitivity to variation across training samples.
