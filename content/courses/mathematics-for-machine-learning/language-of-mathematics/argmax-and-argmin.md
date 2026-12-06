---
slug: argmax-and-argmin
title: "Arguments of the best value"
summary: "Read argmax and argmin as the inputs that achieve an extreme value, handle ties and missing optima, compute them row by row from a score matrix, and connect them to predictions and training."
estimated_minutes: 15
prerequisites: [bounds-and-boundaries, functions-and-mappings]
notation: [argmax, argmin, prediction-hat]
---

Two questions sound alike. "How high does this function reach?" asks for a value. "Where does it reach its peak?" asks for an input. In machine learning the second question does the work: a classifier outputs the class whose score is highest, and training outputs the parameters whose loss is lowest. The notation for "the input that achieves the best value" is argmax and argmin.

## Max versus argmax

For a function $f$ and a set $S$ of allowed inputs,

$$\max_{x \in S} f(x) = \text{the largest value } f \text{ takes on } S \qquad \arg\max_{x \in S} f(x) = \{x \in S \mid f(x) \ge f(x') \text{ for every } x' \in S\}$$

The first is a number (when it exists) and the second is a set of inputs. Take $f(x) = 5 - (x - 2)^2$ on $S = \mathbb{R}$. The largest value is $\max f = 5$. It is reached only at $x = 2$, so $\arg\max f = \{2\}$. The first answer lives in the output space, the second in the input space.

The argmin is the same idea turned upside down:

$$\arg\min_{x \in S} f(x) = \{x \in S \mid f(x) \le f(x') \text{ for every } x' \in S\}$$

and it is the argmax of $-f$. For the loss $L(\theta) = (\theta - 3)^2 + 1$ we get $\min L = 1$ and $\arg\min L = \{3\}$.

## Ties and empty argmax sets

Because the definition collects *every* input that attains the best value, the answer can have several members. For $f(x) = x^2$ on $S = \{-1, 0, 1\}$ the largest value is $1$, reached twice, so $\arg\max f = \{-1, 1\}$. Authors often write $x^\star = \arg\max_x f(x)$ as if it were a single point. Read that as "$x^\star$ is some member of the set", and expect the text to say how ties are broken when it matters. NumPy's `argmax` breaks ties by returning the lowest index.

The set can also be empty. The function $f(x) = x$ on the open interval $S = (0, 1)$ has no largest value, because every input is beaten by a larger one, so $\arg\max f = \varnothing$. This is the same phenomenon as a supremum that is not attained, from the previous lesson. On a non-empty finite set the argmax is never empty, and on a non-empty closed bounded subset of $\mathbb{R}^n$ a continuous function always attains its maximum.

```check
question: 'What is $\arg\max_{x \in \mathbb{R}} \big(5 - (x - 2)^2\big)$?'
choices:
  - '$\{5\}$'
  - '$\{2\}$'
  - '$\{-2\}$'
  - '$\{0\}$'
answer: 1
explanation: 'The expression is largest when $(x - 2)^2$ is smallest, which happens at $x = 2$. The number $5$ is the maximum value, not the input that achieves it.'
```

## Argmax over a finite set of scores

In classification the set is a list of class indices. Suppose a model scores three classes and gives the scores $s = (0.1, 0.7, 0.2)$. Counting classes from $0$ as NumPy does, $\arg\max_k s_k = 1$, and the prediction is

$$\hat{y} = \arg\max_{k \in \{0, 1, 2\}} s_k = 1$$

The hat marks an output of the model, to tell it from the true label $y$. If two classes tie, as in $s = (3, 1, 3)$, the argmax set is $\{0, 2\}$ and a rule such as "lowest index wins" picks $0$.

A batch of examples gives a score *matrix* with one row per example, and the prediction for each example is the argmax of its row:

$$S = \begin{pmatrix} 0.2 & 0.5 & 0.3 \\ 0.9 & 0.05 & 0.05 \\ 0.1 & 0.1 & 0.8 \\ 0.4 & 0.35 & 0.25 \end{pmatrix} \quad \Longrightarrow \quad \hat{y} = (1, 0, 2, 0)$$

If the true labels are $y = (1, 0, 1, 0)$, the predictions are correct on the first, second and fourth examples, so the accuracy is $\tfrac{3}{4}$. The pipeline is: take the argmax of each row of scores, then average the indicator of "prediction equals label". After the argmax, accuracy is the mean of the correctness indicators, as in the indicator lesson.

```check
question: 'A model gives the scores $(3, 1, 3)$ for three classes numbered from $0$. Which set is the argmax?'
choices:
  - '$\{0, 2\}$'
  - '$\{0\}$'
  - '$\{3\}$'
  - '$\{1\}$'
answer: 0
explanation: 'The largest score, $3$, appears at class $0$ and at class $2$, and the argmax collects every position that achieves it. The value $3$ is the maximum, not an argmax, and a tie-break rule such as "lowest index" would then pick $0$ from this set.'
```

## What does not change an argmax

Applying a strictly increasing function to all the scores keeps their order, so the argmax is unchanged. Doubling the scores, adding a constant, taking exponentials or taking logarithms of positive scores all leave $\arg\max$ alone. The softmax function turns scores into probabilities by exponentiating and dividing by a common total, and it is built entirely from such steps. For $s = (2, 1, 0.1)$ the softmax is about $(0.659, 0.242, 0.099)$, and the largest entry sits in the same position as the largest score. So a classifier can skip the softmax when it only needs the predicted class.

Negating the scores is not increasing: it turns the argmax into an argmin. Squaring is not safe either, since a large negative score would become a large positive one.

```check
question: 'Which transformation of $f$ always has the same argmax as $f$?'
choices:
  - '$-f$'
  - '$f^2$'
  - '$e^{f}$'
  - '$|f|$'
answer: 2
explanation: 'The exponential is strictly increasing, so larger values of $f$ give larger values of $e^f$. Negating reverses the order, and both $f^2$ and $|f|$ can favour an input where $f$ is very negative. For example, if $f$ takes the values $-2$ and $1$, then $f^2$ is largest at the first input although $f$ is largest at the second.'
```

## Training as argmin

Fitting a model means choosing parameters. With a loss $L(\theta)$ measuring how badly parameters $\theta$ fit the training data, the trained parameters are

$$\hat{\theta} = \arg\min_{\theta} L(\theta)$$

Training algorithms such as gradient descent search for a member of this set. They usually find a point where the loss is low rather than the exact argmin, and the argmin may be empty or have many members, as above, which is why careful papers say "a minimiser" rather than "the minimiser". The same notation covers maximum likelihood, $\hat{\theta} = \arg\max_\theta \log p(\text{data} \mid \theta)$, and the action of the best policy in reinforcement learning.

## Where this shows up

Prediction is an argmax over classes, training is an argmin over parameters, and the nearest-neighbour rule is an argmin over distances. The next lessons switch from numbers to statements, and give you the logic needed to reason about definitions like these.
