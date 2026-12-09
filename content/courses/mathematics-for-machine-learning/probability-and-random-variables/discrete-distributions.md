---
slug: discrete-distributions
title: "Discrete distributions"
summary: "Recognise and use the Bernoulli, binomial, geometric, Poisson, categorical and multinomial distributions: their PMFs, means, variances and the situations in ML where each one appears."
estimated_minutes: 16
prerequisites: [variance-and-moments]
problems: [binary-cross-entropy]
labs: [softmax-temperature]
notation: [bernoulli-distribution, binomial-distribution, geometric-distribution, poisson-distribution, categorical-distribution, multinomial-distribution, factorial, binomial-coefficient]
---

A handful of distributions cover most of the discrete randomness you meet: yes/no outcomes, counts of successes, waiting times, event counts and class labels. Each comes from a simple story, and knowing the story tells you its PMF, its mean and when to reach for it.

## Bernoulli: one yes/no outcome

A **Bernoulli** variable $X \sim \operatorname{Bern}(p)$ takes the value $1$ ("success") with probability $p$ and $0$ with probability $1 - p$. Compactly,

$$P(X = x) = p^x(1-p)^{1-x}, \quad x \in \{0, 1\}$$

Its mean is $p$ and its variance is $p(1-p)$, largest at $p = 1/2$ (the most uncertain case) and $0$ at $p = 0$ or $1$ (no uncertainty). A binary label is a Bernoulli variable, and so is the indicator of any event: $\mathbb{1}[A] \sim \operatorname{Bern}(P(A))$.

**Link to the loss.** A classifier outputs $\hat{p}$, its predicted probability that $y = 1$. If it is a good model of the label, then $y \sim \operatorname{Bern}(\hat{p})$ and the probability it assigns to the observed label is $\hat{p}^{\,y}(1-\hat{p})^{1-y}$. The negative log of that is the **binary cross-entropy** loss:

$$-\log P(y) = -\big[y\ln\hat{p} + (1-y)\ln(1-\hat{p})\big]$$

With $\hat{p} = 0.9$ the loss is $-\ln 0.9 \approx 0.105$ for a true label $y=1$ and $-\ln 0.1 \approx 2.303$ for $y = 0$. The practice problem implements it; minimising it over a dataset is maximum-likelihood estimation for a Bernoulli model.

## Binomial: counting successes

Run $n$ independent Bernoulli trials with the same success probability $p$. The number of successes $X \sim \operatorname{Bin}(n, p)$ has

$$P(X = k) = \binom{n}{k}p^k(1-p)^{n-k}, \qquad \mathbb{E}[X] = np, \qquad \operatorname{Var}(X) = np(1-p)$$

The coefficient counts the arrangements of the $k$ successes among $n$ trials, and each arrangement has probability $p^k(1-p)^{n-k}$. The mean and variance follow from writing $X$ as a sum of $n$ indicators, with linearity for the mean and independence for the variance (the later lesson on sums).

**Example.** A model has accuracy $0.9$ and is evaluated on $n = 50$ independent test examples. The number correct is $\operatorname{Bin}(50, 0.9)$, with mean $45$ and variance $4.5$ (standard deviation about $2.1$). The probability of exactly $45$ correct is $\binom{50}{45}0.9^{45}0.1^{5} \approx 0.185$, and of at least $48$ is about $0.112$. A single test set of $50$ can easily show $43$ or $48$ correct from a model whose true accuracy has not changed.

```check
question: 'Each of $4$ independent test cases passes with probability $0.3$. What is the probability that exactly $2$ pass?'
answer: "0.2646"
accept: [".2646", "0.265", "26.46%", "0.26"]
explanation: '$\binom{4}{2}\,0.3^2\,0.7^2 = 6 \cdot 0.09 \cdot 0.49 = 0.2646$.'
```

## Geometric: waiting for the first success

Repeat independent trials until the first success. The number of trials $X \sim \operatorname{Geom}(p)$, taking values $1, 2, 3, \dots$, has

$$P(X = k) = (1-p)^{k-1}p, \qquad \mathbb{E}[X] = \frac{1}{p}, \qquad \operatorname{Var}(X) = \frac{1-p}{p^2}$$

(Some texts count only the failures before the first success, shifting the support to start at $0$; check the convention.) A flaky test passes with probability $p = 0.25$ on each run. On average it takes $1/p = 4$ runs to see a pass, and the probability that more than $6$ runs are needed is $0.75^6 \approx 0.178$, the chance of six failures in a row. The variance $0.75/0.0625 = 12$ is large: waiting times are very uneven. The geometric distribution is *memoryless*: after any number of failures, the remaining wait has the same distribution as at the start.

## Poisson: counting rare events

The **Poisson** distribution $X \sim \operatorname{Pois}(\lambda)$ counts events that occur independently at an average rate $\lambda$ per window (per hour, per $1000$ tokens, per image):

$$P(X = k) = \frac{\lambda^k e^{-\lambda}}{k!}, \qquad \mathbb{E}[X] = \operatorname{Var}(X) = \lambda$$

Having mean equal to variance is a signature. Suppose a rare word occurs on average $\lambda = 2.5$ times per $1000$ tokens. Then $P(X = 0) = e^{-2.5} \approx 0.082$, $P(X = 2) \approx 0.257$ and $P(X \ge 3) = 1 - (0.082 + 0.205 + 0.257) \approx 0.456$.

Poisson is the limit of the binomial with many trials and a tiny success probability: $\operatorname{Bin}(1000, 0.0025)$ has mean $2.5$, and its probabilities $P(0) = 0.0818$ and $P(2) = 0.2567$ are close to the Poisson values above. Count data that is more variable than its mean (variance larger than mean) is called *overdispersed* and needs other models.

```check
question: 'Counts of server errors per minute follow a Poisson distribution with mean $6$. What is the variance of the count?'
answer: "6"
accept: ["6.0"]
explanation: 'For a Poisson variable the variance equals the mean $\lambda$, so it is $6$ (a standard deviation of about $2.45$ errors).'
```

## Categorical and multinomial: many classes

When the outcome is one of $K$ classes, we need a probability for each. A **categorical** variable $X \sim \operatorname{Cat}(\boldsymbol{\pi})$ has

$$P(X = k) = \pi_k, \qquad \pi_k \ge 0, \qquad \sum_{k=1}^{K}\pi_k = 1$$

It generalises the Bernoulli to $K$ outcomes. The usual encoding is **one-hot**: the label is the vector $\mathbf{y}$ with $y_k = 1$ for the true class and $0$ elsewhere, so that $P(\mathbf{y}) = \prod_k \pi_k^{y_k}$ and $-\ln P(\mathbf{y}) = -\sum_k y_k\ln\pi_k$, the **cross-entropy** loss for classification. The mean of the one-hot vector is $\boldsymbol{\pi}$ itself.

A classifier's softmax output is a categorical distribution over classes, and a language model's next-token prediction is a categorical distribution over a vocabulary of tens of thousands of tokens. The lab below shows how the temperature reshapes such a distribution.

```lab
key: softmax-temperature
```

Draw the categorical variable $n$ times independently and count how often each class occurs: the count vector $\mathbf{X} = (X_1, \dots, X_K)$ follows the **multinomial** distribution $\operatorname{Mult}(n, \boldsymbol{\pi})$,

$$P(\mathbf{X} = \mathbf{x}) = \frac{n!}{x_1!\,x_2!\cdots x_K!}\prod_{k=1}^{K}\pi_k^{x_k}, \qquad \mathbb{E}[X_k] = n\pi_k, \qquad \operatorname{Var}(X_k) = n\pi_k(1-\pi_k)$$

The fraction is the number of distinct orderings of the draws that give those counts. **Example:** ten tokens drawn from classes with $\boldsymbol{\pi} = (0.5, 0.3, 0.2)$ give counts $(5, 3, 2)$ with probability

$$\frac{10!}{5!\,3!\,2!}\,0.5^5\,0.3^3\,0.2^2 = 2520 \cdot 0.5^5 \cdot 0.3^3 \cdot 0.2^2 \approx 0.0851$$

A bag-of-words document model, and naive Bayes for text, treat the word counts of a document as multinomial given its class. With two classes the multinomial reduces to the binomial.

```check
question: 'A classifier assigns probabilities $\boldsymbol{\pi} = (0.7, 0.2, 0.1)$ to three classes, and the true class is the second. With a one-hot label, what is the cross-entropy loss $-\sum_k y_k \ln \pi_k$?'
choices:
  - '$-\ln 0.7 \approx 0.357$'
  - '$-\ln 0.2 \approx 1.609$'
  - '$-\ln 0.1 \approx 2.303$'
  - '$-(\ln 0.7 + \ln 0.2 + \ln 0.1) \approx 4.269$'
answer: 1
explanation: 'The one-hot vector $(0, 1, 0)$ keeps only the term for the true class, so the loss is $-\ln\pi_2 = -\ln 0.2 \approx 1.609$. The loss depends only on the probability assigned to the correct class.'
```
