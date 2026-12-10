---
slug: softmax-regression
title: "Multiclass classification with softmax"
summary: "Turn class scores into probabilities, fit a joint classifier and compare it with binary reductions."
estimated_minutes: 25
prerequisites: [logistic-regression]
problems: [stable-softmax, accuracy-score]
labs: [softmax-temperature]
notation: [softmax-function, argmax, cross-entropy-loss, logit-gradient]
---

A community repair workshop routes each request to one bench: mechanical, electrical or fabric. Each request has one label, and the benches have different strengths. A set of feature weights can give mechanical a high score for words such as gear and electrical a high score for socket. The model needs one distribution over the three destinations so that each routing decision uses the same probability scale.

## Give every class a score

Let $\mathbf{x}$ contain the $d$ features and let $K$ be the number of classes. Put one row of weights per class into the $K$ by $d$ matrix $\mathbf W$ and one intercept per class into the vector $\mathbf b$. The score vector for one request is $\mathbf z=\mathbf W\mathbf x+\mathbf b$. When a batch matrix $\mathbf X$ holds one request per row, the score matrix is $\mathbf X\mathbf W^\top$ with $\mathbf b$ added to each row. Its columns are classes, so the probability normalisation runs across columns of each row separately.

The **softmax** takes nonnegative weights $e^{z_k}$ and divides each by their sum. For class index $k$ its probability is

$$
p_k=\frac{e^{z_k}}{\sum_{j=1}^K e^{z_j}},
\qquad
\hat y=\arg\max_k p_k.
$$

Here $\hat y$ is the most probable class. A tie requires a consistent rule, such as choosing the first class in a fixed class order. The class order used to interpret predictions must match the score columns used during training. Larger scores give larger probabilities because every class uses the same denominator. To get only the winning class, an implementation can take the argmax of the scores directly.

Try scores $(\log 2,\log 3,0)$ in the workshop's class order. The unnormalised weights are $(2,3,1)$ and sum to six, so $\mathbf p=(1/3,1/2,1/6)$. The predicted class is electrical. With three mutually exclusive classes, a uniquely most probable class can even have probability below one half. Scores $(\log 3,\log 4,\log 2)$ still pick electrical, now with probability $4/9$.

Softmax depends on score differences. Adding a constant to all scores multiplies all the weights by the same positive number and leaves the distribution unchanged. An implementation subtracts the largest score before exponentiating. The largest exponential is then one, and every other exponential is at most one. This handles values such as $(1000,999,998)$, which gives the same probabilities as $(0,-1,-2)$ without evaluating $e^{1000}$.

```check
question: 'Two requests have scores $(1,3,0)$ and $(6,8,5)$ under the same class order. How do their softmax outputs compare?'
choices: ['The second is more concentrated on class two.', 'They give identical distributions.', 'The second assigns a higher probability to every class.']
answer: 1
explanation: 'All three scores increase by $5$, so the common factor cancels. The differences between scores are the same, keeping concentration fixed. All the probabilities already sum to one.'
```

## Fit the correct class likelihood

Represent the observed class by a **one-hot vector** $\mathbf y$. Its correct class entry is one, and every other entry is zero. The categorical cross-entropy of a row is

$$
\mathcal{L}_{\mathrm{CE}}=-\sum_{k=1}^K y_k\log p_k.
$$

Only the correct class contributes directly. If the electrical bench was correct in our example, the loss is $-\log(1/2)=\log 2\approx 0.6931$. If the fabric bench was correct, the loss is $\log 6\approx 1.7918$. Softmax assigns that bench less probability, increasing the loss even though the top prediction is electrical in both cases.

Training minimises the mean loss over rows. For numerical stability, let $c$ be the correct class and $m=\max_j z_j$. Compute the row loss as $\log(\sum_j e^{z_j-m})-(z_c-m)$. The expression works even when the probability of the observed class rounds to zero. Computing a cross-entropy from rounded or underflowed probabilities would lose that information.

To derive the gradient, write the same row loss as $\log(\sum_j e^{z_j})-z_c$. The derivative of the log term with respect to $z_k$ is $p_k$. Differentiating $z_c$ gives $y_k$, so the score gradient is $\mathbf p-\mathbf y$. The row contribution to the weight gradient for class $k$ is $(p_k-y_k)\mathbf x$ and the row contribution to its intercept gradient is $p_k-y_k$. Average these contributions before a step when the loss averages the batch.

## Work a three-class update

Return to the scores $(\log 2,\log 3,0)$ and suppose electrical is the correct label. Then $\mathbf y=(0,1,0)$ and the score gradient is $(1/3,-1/2,1/6)$. Imagine that this request has value $2$ on one feature. Its contribution to that feature's weight gradient across the three classes is $(2/3,-1,1/3)$. A descent step increases the electrical weight and lowers the two others for that feature. The probabilities are coupled through the denominator, so raising the electrical score alone also lowers both alternatives' probabilities.

The three score derivatives sum to zero. This gives a quick check because adding an equal increment to all three scores leaves the loss fixed. The sum also identifies a common implementation error. Taking the binary sigmoid of each score individually yields three separate probabilities and generally produces derivatives that do not sum to zero.

This invariance also affects how you read coefficients. Adding the same feature weight to every row of $\mathbf W$ shifts every score for that request by an equal amount. The class probabilities stay fixed. The difference between two rows controls how the model changes the odds of one class relative to the other. Compare those differences when relating a feature to a routing preference.

```check
question: 'With probabilities $(1/3,1/2,1/6)$ and electrical correct, what is the derivative of row loss with respect to the fabric score?'
choices: ['$-1/6$', '$0$', '$1/6$']
answer: 2
explanation: 'The fabric target entry is zero, so the derivative is $1/6-0$. It is positive because raising the fabric score takes probability from the observed class. A zero derivative would ignore the shared denominator.'
```

## Compare joint and binary classifiers

With one-versus-rest, train one binary classifier per class. The electrical classifier sees electrical requests as positives and the other requests as negatives. The mechanical and fabric classifiers use their own definitions of a positive. The resulting scores can be ranked to choose a label, but the sigmoid probabilities need not sum to one. For example, a request could get $0.8$ for mechanical and $0.7$ for electrical from separate fits. If both labels could apply, the workshop would have a multilabel task and could deliberately keep both probabilities. Its single-bench policy makes the normalised softmax model a natural fit.

With one-versus-one, fit a binary classifier for each pair of classes and train it on rows with one of those two labels. For $K$ classes there are $K(K-1)/2$ fits. Each classifier votes for one class at prediction time. Pairwise votes can form a cycle or produce a tie, and votes do not inherently provide a joint probability distribution. One-versus-rest uses $K$ fits. Softmax fits all $K$ scores together and compares them through one common denominator. All three approaches can produce a label even when their probability outputs have different interpretations.

When comparing classifiers, report a label metric such as accuracy if the decision is simply which bench wins. Also check held-out cross-entropy if the confidence will guide a second action, such as sending uncertain requests for triage. Two models can make the same label predictions while assigning different amounts of probability to the observed classes.

```check
question: 'How many one-versus-one binary classifiers are needed for four benches?'
choices: ['$4$', '$6$', '$12$']
answer: 1
explanation: 'There are $4(4-1)/2=6$ unordered pairs. Four is the fit count for one-versus-rest, while twelve counts each ordered pair separately.'
```

## Explore score differences

In the lab, remove the fourth score and set the remaining entries to $(2,4,1)$. Then add ten to each entry at the same temperature. Check that the probabilities and winning class stay fixed. Next lower the positive temperature. Dividing the scores by a smaller positive number increases every score gap in magnitude. You should see more mass move towards the largest score.

```lab
key: softmax-temperature
```
