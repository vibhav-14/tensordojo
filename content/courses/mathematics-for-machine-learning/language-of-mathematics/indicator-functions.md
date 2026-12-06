---
slug: indicator-functions
title: "Indicator functions and counting with them"
summary: "Turn a condition into the number 0 or 1, write counts, frequencies and accuracy as sums of indicators, and see why indicators cannot be trained with gradients directly."
estimated_minutes: 15
prerequisites: [functions-and-mappings]
problems: [accuracy-score]
notation: [indicator-of-set, indicator-function]
---

Computers do arithmetic on numbers, but much of mathematics is about conditions: "this prediction is correct", "this point lies in the region". An indicator function bridges the two by turning a true or false statement into $1$ or $0$. Once a condition is a number you can add it, average it and multiply it, and a surprising amount of statistics becomes plain arithmetic.

## The indicator of a set

Fix a universe $U$ and a subset $A \subseteq U$. The **indicator function** of $A$ is

$$\mathbb{1}_A : U \to \{0, 1\}, \qquad \mathbb{1}_A(x) = \begin{cases} 1 & \text{if } x \in A \\ 0 & \text{if } x \notin A \end{cases}$$

It answers the membership question with a number. For $A = [0, 1] \subseteq \mathbb{R}$ we get $\mathbb{1}_A(0.5) = 1$ and $\mathbb{1}_A(2) = 0$. Knowing the indicator is the same as knowing the set, since $A = \{x \in U \mid \mathbb{1}_A(x) = 1\}$.

## The indicator of a condition

Often there is no named set, only a statement $P$ that is true or false. The same idea is written with square brackets, sometimes called the **Iverson bracket**:

$$\mathbb{1}[P] = \begin{cases} 1 & \text{if } P \text{ is true} \\ 0 & \text{if } P \text{ is false} \end{cases}$$

So $\mathbb{1}[3 > 2] = 1$ and $\mathbb{1}[\hat{y} = y]$ is $1$ when a prediction $\hat{y}$ matches its label $y$ and $0$ otherwise. Some authors write the bare bracket $[P]$. Both notations are the indicator of the set of cases where $P$ holds.

## Algebra with indicators

Indicators combine with ordinary arithmetic, and each rule is the numeric twin of a set operation:

| Set operation | Indicator rule |
|---|---|
| intersection $A \cap B$ | $\mathbb{1}_{A \cap B} = \mathbb{1}_A \cdot \mathbb{1}_B$ |
| complement $A^c$ | $\mathbb{1}_{A^c} = 1 - \mathbb{1}_A$ |
| union $A \cup B$ | $\mathbb{1}_{A \cup B} = \mathbb{1}_A + \mathbb{1}_B - \mathbb{1}_A \mathbb{1}_B$ |

The product is $1$ only when both factors are $1$, which is what "in both sets" means. For the union rule, take $A = \{1, 2, 3\}$ and $B = \{2, 3, 4\}$. At $x = 2$ the right side is $1 + 1 - 1 = 1$, since $2$ is in both sets and must not be counted twice. At $x = 1$ it is $1 + 0 - 0 = 1$, and at $x = 5$ it is $0$. The subtraction is the same correction that appears in the formula for $|A \cup B|$.

```check
question: 'Which expression equals $\mathbb{1}_{A \cap B}(x)$ for every $x$?'
choices:
  - '$\mathbb{1}_A(x) + \mathbb{1}_B(x)$'
  - '$\mathbb{1}_A(x) \cdot \mathbb{1}_B(x)$'
  - '$1 - \mathbb{1}_A(x)$'
  - '$\mathbb{1}_A(x) - \mathbb{1}_B(x)$'
answer: 1
explanation: 'A product of two numbers that are each $0$ or $1$ is $1$ exactly when both are $1$, which is the condition $x \in A$ and $x \in B$. The sum reaches $2$ when $x$ is in both sets, so it is not an indicator, and the other two expressions can be negative or describe a complement.'
```

## Counting and averaging with indicators

Adding indicators counts. The sign $\sum_{i=1}^{n}$ means "add up the expression after it, once for each $i$ from $1$ to $n$"; the summation lesson that follows treats it fully. If $x_1, \dots, x_n$ are data points and $P$ is a condition on a point, then

$$\big|\{i \mid P(x_i)\}\big| = \sum_{i=1}^{n} \mathbb{1}[P(x_i)]$$

because each point that satisfies $P$ contributes $1$ and every other point contributes $0$. Dividing by $n$ gives the **frequency**, the fraction of points that satisfy the condition.

### Worked example: accuracy

The true classes of six examples are $y = (0, 1, 2, 1, 2, 0)$ and a model predicts $\hat{y} = (0, 2, 2, 1, 0, 0)$. The indicators $\mathbb{1}[\hat{y}_i = y_i]$ are

$$(1, 0, 1, 1, 0, 1)$$

Their sum is $4$, so the accuracy is $\tfrac{1}{6} \cdot 4 = \tfrac{2}{3}$. Accuracy is the mean of the correctness indicators, and the practice problem below asks you to compute exactly this.

The **zero-one loss** of one prediction is $\ell(\hat{y}, y) = \mathbb{1}[\hat{y} \neq y]$, which is $0$ for a correct prediction and $1$ for a mistake. Because $\mathbb{1}[\hat{y} \neq y] = 1 - \mathbb{1}[\hat{y} = y]$, the mean zero-one loss on the six examples is $1 - \tfrac{2}{3} = \tfrac{1}{3}$, the error rate.

```check
question: 'The true labels are $y = (1, 0, 1, 1)$ and the predictions are $\hat{y} = (1, 1, 1, 0)$. What is the accuracy, as a decimal?'
answer: "0.5"
accept: ["1/2", "50%", ".5", "0.50"]
explanation: 'The correctness indicators are $(1, 0, 1, 0)$: the first and third predictions are right and the other two are wrong. Their sum is $2$ and the mean is $2/4 = 0.5$.'
```

```check
question: 'Let $A = \{2, 4, 6\}$. What is $\sum_{x=1}^{6} \mathbb{1}_A(x)$?'
answer: "3"
explanation: 'The indicator is $1$ at $x = 2, 4, 6$ and $0$ at the other three values, so the sum counts the members of $A$ among $1, \dots, 6$. That is $3$.'
```

## Why indicators are awkward for training

An indicator is a step: it is flat, then jumps. Consider the prediction rule "positive when the score $z$ is above $0$" and its zero-one loss $\mathbb{1}[z \le 0]$ on a positive example. Moving the score from $0.3$ to $0.4$ does not change the loss, which is $0$ both times, and moving it from $-3$ to $-2$ leaves the loss at $1$. At the jump itself the slope does not exist. A gradient-based method follows slopes, so on this loss every slope is zero and there is nothing to follow.

The standard remedy is a **surrogate loss**: a smooth function that is large for mistakes and small for correct predictions, and that keeps changing as the score improves. The logistic loss $\ln(1 + e^{-z})$ is such a function. It gives about $0.554$ at $z = 0.3$ and about $0.513$ at $z = 0.4$, so it registers the improvement that the zero-one loss ignores. Models are trained on the surrogate, and accuracy, an average of indicators, is only used to report how well they do.

```check
question: 'Why is accuracy, as a mean of indicators, a poor loss to minimise with gradient descent?'
choices:
  - 'It can be negative, so it has no minimum.'
  - 'It is flat almost everywhere, so its gradient is zero and gives no direction to move in.'
  - 'It cannot be computed on more than two classes.'
  - 'It needs the labels $y$, which are not available during training.'
answer: 1
explanation: 'Small changes to the parameters rarely change which predictions are correct, so the accuracy stays constant and its slope is zero, apart from sudden jumps where it is not defined. It works for any number of classes and is never negative, and training does have the labels.'
```

## Where this shows up

Accuracy, error rates, precision and recall, and empirical probabilities are all averages of indicators. In probability, the probability of an event is the expected value of its indicator, which turns a question about sets into a question about averages. The next lesson turns the repeated additions in these formulas into a systematic notation.
