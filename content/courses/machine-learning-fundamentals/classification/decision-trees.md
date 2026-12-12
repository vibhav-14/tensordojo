---
slug: decision-trees
title: "Decision trees"
summary: "Score a candidate threshold, grow a tree recursively and judge when another split is worth keeping."
estimated_minutes: 25
prerequisites: [naive-bayes, mathematics-for-machine-learning/entropy]
problems: [best-split]
notation: [ml-gini-impurity, entropy, ml-information-gain]
---

A pottery studio wants to predict whether a newly glazed bowl needs a second coat. The technician records how long liquid remains on the surface and whether the first coat dries evenly. One possible rule asks whether liquid lasts more than a few seconds. For bowls that dry quickly, a follow-up question about evenness might help. For those that dry slowly, a different measurement might matter. A **decision tree** learns this sequence of questions from labelled examples.

## Turn a question into two groups

The root node starts with all the training rows. Each internal node tests a feature and sends each arriving row to exactly one child. For a numerical feature $x$ and threshold $t$, use $x\le t$ for the left child and $x>t$ for the right. In two dimensions this cuts the region reaching that node along a horizontal or vertical line. A second cut in one child stops at the edge of its region. That local action lets the tree express interactions between features.

A terminal node, or leaf, stores a prediction. For classification it can store the proportions of the labels reaching it and predict the most frequent class. A small leaf with three examples all requiring another coat would report a proportion of one. That describes the training rows. It gives very little evidence that the next hundred bowls reaching that leaf will all need another coat.

Start with six readings in seconds. A one means that another coat was needed.

| Seconds | 1 | 2 | 4 | 6 | 8 | 9 |
| --- | --- | --- | --- | --- | --- | --- |
| Label | 0 | 0 | 1 | 0 | 1 | 1 |

Every threshold between 2 and 4 that includes 2 but excludes 4 creates the same training partition. Use the midpoint 3 to give a reproducible choice. Sort the distinct values and try the midpoint of each consecutive pair. Rows with identical values must travel together. Splitting between two copies of a value would give a partition that a threshold cannot reproduce at prediction time.

## Calculate Gini impurity

Let $p_k$ be the fraction of examples of class $k$ in a node. Its **Gini impurity** is

$$
G=1-\sum_k p_k^2.
$$

Imagine drawing two labels independently from those proportions. The probability that both are class $k$ is $p_k^2$. Summing over classes gives the probability of a match, so impurity measures the probability of a mismatch. A pure node scores zero. At our root the two classes are equally frequent, giving $1-1/4-1/4=1/2$.

For each candidate, average the child impurities with weights equal to the fractions of rows they receive. This weights every training observation equally. At threshold 3 the left child has two zeros and impurity zero. The right child has three ones and one zero, so its impurity is $1-(3/4)^2-(1/4)^2=3/8$. The weighted impurity is $(2/6)0+(4/6)(3/8)=1/4$. Subtracting this from the root gives a reduction of $1/4$.

At threshold 5 each child has a two-to-one mix, so both have impurity $4/9$. The reduction is just $1/18$. At threshold 7 the right child is pure and the left has three zeros and one one, giving the same reduction as at 3. The outer thresholds 1.5 and 8.5 each leave a five-row child with a three-to-two mix. Its contribution is $(5/6)(12/25)=2/5$, so neither wins. The practice problem chooses the smaller threshold in a tie.

```check
question: 'A split sends one quarter of the rows to a pure leaf and the rest to a leaf with impurity $0.4$. What is the weighted impurity?'
choices: ['$0.2$', '$0.1$', '$0.3$']
answer: 2
explanation: 'The impure leaf receives three quarters of the rows, giving $0.75(0.4)=0.3$. Equal weighting gives $0.2$. Assigning the smaller weight to the impure group gives $0.1$.'
```

## Compare entropy and regression criteria

For entropy in bits, use $H=-\sum_k p_k\log_2 p_k$ and count a zero-probability term as zero. If the parent has $n$ rows and child $c$ has $n_c$, the **information gain** is

$$
\operatorname{IG}=H(\text{parent})-\sum_c\frac{n_c}{n}H(\text{child }c).
$$

The root has one bit of entropy. At threshold 3 the right child has approximately $0.8113$ bits. The left has zero, so the information gain is about $1-(4/6)(0.8113)=0.4591$ bits. Both entropy and Gini reward purer children, although they can rank candidate splits differently. A change of logarithm base rescales every entropy gain by the same positive factor and preserves the ranking.

For a numerical target such as extra drying time, a regression tree can minimise squared error. The best constant in each leaf is its sample mean. Take targets $(2,4,10,12)$ in increasing feature order. The parent mean is 7 and the squared errors sum to $25+9+9+25=68$. Splitting after the second row gives means 3 and 11 and total squared error 4. The gain is 64 in summed squared error, or 16 in mean squared error. Calling the criterion variance reduction uses the population denominator within each node and weights by node size.

```check
question: 'For the regression example, what would the two-leaf tree predict for a query sent to the right leaf?'
choices: ['$11$', '$7$', '$12$']
answer: 0
explanation: 'The right leaf stores the mean of 10 and 12. Seven is the unsplit prediction. Twelve is just one observation in the leaf.'
```

## Grow recursively and choose when to stop

Choose the feature and threshold with the largest reduction at the current node, then repeat independently in each child. The search is **greedy** because it scores the immediate improvement. A pair of features might identify a fault together even when neither improves the root in isolation. A rule that insists on positive immediate gain can miss that interaction. Conversely, a large number of available thresholds makes it easy to find a chance improvement.

For an unordered category such as glaze type, a question can test membership in a subset of types. Assigning arbitrary integers to the types and searching numerical thresholds permits only partitions that respect the invented order. One-hot indicators allow a single category to be isolated in one step. A learner with native categorical splits can group several categories directly. Decide how unseen categories will travel at prediction time and learn any encoding from the training split.

Minimum leaf size protects against fitting a single unusual observation. A maximum depth limits how many questions can be asked on a path. A different approach grows a larger tree and then **prunes** it. Compare a subtree with a single leaf using training error plus a penalty per leaf. If replacing three leaves by one increases error by 0.03 but saves two penalties of 0.02 each, the penalised score falls by 0.01. Pick the penalty by validation or cross-validation, keeping the test set for a final estimate.

```check
question: 'The same pruning operation costs $0.03$ in error and removes two leaves. What happens with a penalty of $0.01$ per leaf?'
choices: ['The score falls by $0.01$.', 'The score rises by $0.01$.', 'The score stays fixed.']
answer: 1
explanation: 'The saving is $0.02$, leaving a net increase of $0.01$. A fall would require a saving greater than the extra error. Equality would require a saving of $0.03$.'
```

A short path gives a compact explanation for an individual prediction. Read it as a conjunction of conditions and check how many observations support the leaf. The near tie between the pottery thresholds shows a separate issue. A single revised label could change the first question and reorganise every later branch. Compare fits on resampled data to see whether the explanation survives small changes in the sample. The next lesson turns this instability into a reason to combine trees.
