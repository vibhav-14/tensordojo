---
slug: bagging-and-random-forests
title: "Ensembles, bagging and random forests"
summary: "Combine predictors, measure the value of diversity and estimate forest error using out-of-bag predictions."
estimated_minutes: 25
prerequisites: [decision-trees, bias-variance-tradeoff, mathematics-for-machine-learning/bootstrap]
problems: [majority-vote]
notation: [ml-ensemble-average, variance, bootstrap-dataset]
---

A ferry operator forecasts how many bicycles will arrive for each crossing. One decision tree predicts 18 bicycles for a particular Saturday. Refit after replacing a few training days and the prediction moves to 30. A third sample produces 24. Taking their average gives 24, a compromise that is less dependent on any one training set. Whether the compromise is more accurate depends on how the individual errors move together.

## What averaging can remove

Write $\hat f_b(\mathbf x)$ for the prediction of model $b$ at a fixed input $\mathbf x$. An ensemble of $B$ numerical predictors can report their mean

$$
\hat f(\mathbf x)=\frac1B\sum_{b=1}^B\hat f_b(\mathbf x).
$$

Suppose each prediction has the same variance $\sigma^2$ across repetitions of the training procedure, and the correlation between every distinct pair is $\rho$. To compute the variance of the mean, expand the variance of the sum. The $B$ diagonal terms each contribute $\sigma^2$. The $B(B-1)$ ordered off-diagonal terms each contribute $\rho\sigma^2$. Divide by $B^2$ for the squared averaging factor. The result is

$$
\operatorname{Var}(\hat f(\mathbf x))=\sigma^2\left(\rho+\frac{1-\rho}{B}\right).
$$

For 12 trees with individual variance 36 and pairwise correlation $1/3$, the ensemble variance is $36(1/3+2/36)=14$. With independent predictions it would be just 3. Under the same positive correlation the variance approaches 12 even for an enormous ensemble. Shared errors limit how much averaging can help. Equal variance and common correlation are simplifying assumptions that make this mechanism visible.

A systematic error also survives averaging. If every tree underestimates holiday traffic because an important booking channel is absent from the training data, adding trees cannot reveal those missing bookings. The same issue arises when several human forecasters rely on one flawed report. A crowd can help when its members have useful individual information and make sufficiently different errors.

```check
question: 'Four independent predictors each have variance 20 at a fixed input. What is the variance of their average?'
choices: ['$20$', '$5$', '$80$']
answer: 1
explanation: 'The sum has variance 80. Dividing the sum by four divides its variance by sixteen, giving five. Twenty would persist for perfectly correlated copies with identical variance.'
```

## Make many training sets from one sample

**Bootstrap aggregation**, or bagging, draws a separate training sample for each model. Given $n$ training rows, draw $n$ indices independently with replacement to form the bootstrap dataset $\mathcal{D}^{*b}$ for learner $b$. Some rows occur more than once and some are absent. Fit an individual model on each draw. Different draws can be processed in parallel because no tree needs another tree's predictions during training.

For five crossings numbered 1 through 5, a sample might contain $(4,1,4,5,1)$. The fit sees two copies each of crossings 4 and 1. Crossings 2 and 3 are **out of bag** for that tree. Each draw misses a particular row with probability $1-1/n$, so the probability of missing it throughout a sample is $(1-1/n)^n$. For five rows this is $0.32768$. For large $n$ it approaches $e^{-1}$, about $0.368$.

To estimate out-of-bag error, gather predictions for each training row only from trees whose bootstrap draws omitted it. Aggregate those predictions first, then compute the error against that row's label. Finally average the row errors. With few trees, some rows may have no eligible predictions. Report coverage and omit those rows from the estimate until more trees are available.

Suppose crossing 2 carried 19 bicycles. Three eligible trees predict 15, 20 and 25. Their mean is 20, so the squared error of the ensemble on this row is one. Averaging the individual squared errors would give $(16+1+36)/3=53/3$, which answers a different question. A fourth tree that saw crossing 2 must stay out of this calculation even if its prediction happens to be perfect.

```check
question: 'A tree is trained on indices $(4,1,4,5,1)$. Which pair is eligible for its out-of-bag predictions?'
choices: ['1 and 4', '2 and 5', '2 and 3']
answer: 2
explanation: 'Only rows 2 and 3 were absent throughout the draw. Rows 1 and 4 were repeated, and row 5 appeared once.'
```

Out-of-bag estimates work best when rows behave like independent draws from the intended population. Multiple observations from one sailing or from adjacent days can be closely related. If the real task is to forecast next month, evaluate on later dates as well. A random omission can leave related observations in training and overstate performance on future crossings.

## Give trees different questions to ask

One strong feature, such as advance bookings, might win the first split in nearly every bootstrap sample. A **random forest** introduces another source of variation by drawing a random subset of candidate features at each split and searching within that subset. Some trees must look at weather, time or school holidays near the root. Even a feature excluded at the root may become available lower in that tree.

The number of available features per split controls a trade-off. A tiny subset can make individual trees weak. A large subset can leave them highly correlated. Compare candidate settings using held-out or out-of-bag error. Plot the estimate as the number of trees increases. Once it levels off, extra trees may mostly add storage and prediction cost. Leaf size and depth still control how finely each tree fits its sample.

A forest often reports how much the chosen splits reduced impurity for each feature. A continuous feature with many possible cut points has more chances to show a lucky improvement than a binary feature. For a second view, shuffle one feature across validation rows and measure how much performance deteriorates. This permutation measure can undervalue interchangeable predictors because another feature still carries the same signal. Shuffling correlated features independently can also create combinations rarely seen in real data. Use both measures as clues about the fitted model and investigate the underlying data before interpreting them causally.

## Combine labels, probabilities or fitted predictions

For classification, a hard vote counts one label per model. A **plurality** winner has the largest count and can win with less than half the votes. In the sequence $(8,5,8,3,6)$, class 8 wins with two of five. A tie needs an explicit policy. The practice problem chooses the smallest tied label separately for each query.

A soft vote instead averages the probability assigned to each class and selects the largest mean. Three models give probabilities $0.51,0.53,0.07$ for a delayed crossing. Two hard decisions favour delay at a threshold of one half. The average probability is $0.37$, so the soft decision favours an on-time crossing. Probability quality matters because a single very confident prediction can outweigh several hesitant ones.

```check
question: 'Class predictions for a crossing are $(6,2,6,9,2)$. Under the practice tie rule, which label wins?'
choices: ['2', '6', '9']
answer: 0
explanation: 'Labels 2 and 6 each receive two votes, so the smaller label wins. Six is only the first observed leader. Nine receives a single vote.'
```

**Stacking** learns a combination rule. Split the training data into folds and obtain a prediction for each row from each base learner trained without its fold. Use these out-of-fold predictions as inputs to a second model. Training that second model on predictions from fits that saw their own targets invites it to trust overfit learners. Refit the base learners on the full training set for deployment and use a separate test set to evaluate the entire procedure.

Ensembles also work for neural networks. Different initial parameters, data orders and augmentation draws can produce useful variation. Compare a probability average with a single model using the same validation split, then measure the extra cost of multiple forward passes. The question for the ferry operator is how much forecasting error each additional model removes within the time available to plan a crossing.
