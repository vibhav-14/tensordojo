---
slug: joint-and-conditional-entropy
title: "Joint and conditional entropy"
summary: "Compute the entropy of a pair of variables and the entropy left in one after observing the other, use the chain rule, and see why conditioning cannot increase entropy on average."
estimated_minutes: 15
prerequisites: [entropy, joint-distributions]
problems: []
labs: []
notation: [joint-entropy, conditional-entropy, entropy]
---

A model rarely predicts one thing in isolation. A language model predicts the next token given the previous ones, a classifier predicts a label given the features. To measure uncertainty in these settings we need the entropy of several variables together, and the entropy that remains once some of them are known. All logarithms in this lesson are base $2$, so entropies are in bits.

## Joint entropy

Take two discrete random variables $X$ and $Y$ with a **joint distribution** $p(x, y)$, the probability that $X = x$ and $Y = y$ happen together. The joint distribution is a table whose entries are non-negative and sum to $1$. The **joint entropy** is the entropy of the pair, treated as one variable with $|X| \cdot |Y|$ possible values:

$$H(X, Y) = -\sum_{x, y} p(x, y)\log p(x, y)$$

The **marginal** distributions come from summing rows or columns: $p(x) = \sum_y p(x, y)$ and $p(y) = \sum_x p(x, y)$.

### Worked example: blurry images and classifier errors

Let $X$ record whether an input image is blurry or sharp, and $Y$ whether a classifier gets it wrong or right, measured over a test set:

| | wrong | right | row sum $p(x)$ |
|---|---|---|---|
| **blurry** | $0.20$ | $0.15$ | $0.35$ |
| **sharp** | $0.05$ | $0.60$ | $0.65$ |
| column sum $p(y)$ | $0.25$ | $0.75$ | $1$ |

The marginals are $(0.35, 0.65)$ for $X$ and $(0.25, 0.75)$ for $Y$, so

$$H(X) \approx 0.9341 \text{ bits}, \qquad H(Y) \approx 0.8113 \text{ bits}$$

The joint entropy uses all four cells:

$$H(X, Y) = -(0.20\log_2 0.20 + 0.15\log_2 0.15 + 0.05\log_2 0.05 + 0.60\log_2 0.60) \approx 1.5332 \text{ bits}$$

Notice that $H(X, Y) = 1.5332$ is less than $H(X) + H(Y) = 1.7453$. In general $H(X, Y) \le H(X) + H(Y)$, with equality exactly when $X$ and $Y$ are **independent**, meaning $p(x, y) = p(x)\,p(y)$ for every pair $(x, y)$. If they were independent, say a fair coin and a fair die, the joint entropy would simply add: $1 + \log_2 6 \approx 3.585$ bits. Here the two variables share information (blur goes with errors), so the pair is easier to guess than two unrelated variables would be.

## Conditional entropy

Suppose you learn that $X = x$. The uncertainty left in $Y$ is the entropy of the conditional distribution $p(y \mid x) = p(x, y) / p(x)$:

$$H(Y \mid X = x) = -\sum_y p(y \mid x)\log p(y \mid x)$$

The **conditional entropy** averages this over the values of $X$, weighted by how often each occurs:

$$H(Y \mid X) = \sum_x p(x)\, H(Y \mid X = x)$$

For the image table: given a blurry image, $p(y \mid \text{blurry}) = \left(\tfrac{4}{7}, \tfrac{3}{7}\right) \approx (0.571, 0.429)$, with entropy $0.9852$ bits. Given a sharp one, $p(y \mid \text{sharp}) = \left(\tfrac{1}{13}, \tfrac{12}{13}\right) \approx (0.077, 0.923)$, with entropy $0.3912$ bits. Averaging,

$$H(Y \mid X) = 0.35 \times 0.9852 + 0.65 \times 0.3912 \approx 0.5991 \text{ bits}$$

Knowing whether the image is blurry lowers the uncertainty about the classifier's outcome from $0.8113$ bits to $0.5991$ bits.

```check
question: 'Using the image table, which is larger: $H(Y \mid X = \text{blurry})$ or $H(Y \mid X = \text{sharp})$?'
choices:
  - '$H(Y \mid X = \text{blurry})$, because $(0.571, 0.429)$ is closer to uniform than $(0.077, 0.923)$'
  - '$H(Y \mid X = \text{sharp})$, because sharp images are more probable'
  - 'They are equal, because both rows sum to a probability'
answer: 0
explanation: 'Entropy depends on how even the conditional distribution is, not on how probable the condition is. $(0.571, 0.429)$ is more even than $(0.077, 0.923)$, so it has more entropy ($0.9852$ against $0.3912$ bits).'
```

## The chain rule

Joint entropy splits into a part for $X$ and a part for what $Y$ adds:

$$H(X, Y) = H(X) + H(Y \mid X)$$

Check with the numbers: $0.9341 + 0.5991 = 1.5332$ bits, which matches $H(X, Y)$ computed directly. The reason is the product rule $p(x, y) = p(x)\,p(y \mid x)$. Taking $-\log$ of both sides turns the product into a sum of surprisals, and averaging each term gives the two entropies.

By symmetry, $H(X, Y) = H(Y) + H(X \mid Y)$ as well. Here $H(X \mid Y) = 1.5332 - 0.8113 = 0.7219$ bits, which differs from $H(Y \mid X) = 0.5991$ bits: in general $H(X \mid Y)
e H(Y \mid X)$.

The chain rule extends to any number of variables, one at a time:

$$H(X_1, \dots, X_n) = \sum_{t=1}^{n} H(X_t \mid X_1, \dots, X_{t-1})$$

## Conditioning reduces entropy on average

Two facts to keep apart:

1. For a particular observation, $H(Y \mid X = x)$ can be larger than $H(Y)$. In the image table, $H(Y \mid X = \text{blurry}) = 0.9852$ bits exceeds $H(Y) = 0.8113$ bits: a blurry image makes the outcome harder to call than it is on average, while a sharp one makes it easier ($0.3912$ bits), and the weighted average still comes out lower, at $0.5991$.
2. On average over $X$, it never is:

$$H(Y \mid X) \le H(Y), \qquad \text{with equality exactly when } X \text{ and } Y \text{ are independent}$$

Equivalently, $H(Y) - H(Y \mid X) \ge 0$. That difference is the mutual information, and the lesson on it proves non-negativity, using KL divergence. In the image example the difference is $0.8113 - 0.5991 = 0.2121$ bits.

```check
question: 'If $X$ and $Y$ are independent, which statement is true?'
choices:
  - '$H(Y \mid X) = H(Y)$'
  - '$H(Y \mid X) = 0$'
  - '$H(X, Y) = \max(H(X), H(Y))$'
  - '$H(Y \mid X) = H(X)$'
answer: 0
explanation: 'Independence means $p(y \mid x) = p(y)$, so knowing $X$ tells you nothing about $Y$ and the average conditional entropy equals $H(Y)$. Then the chain rule gives $H(X, Y) = H(X) + H(Y)$, not the maximum, and $H(Y \mid X) = 0$ would mean $X$ determines $Y$.'
```

## Sequences and per-token entropy

The chain rule is exactly how a language model scores text. For a sequence of tokens $X_1, \dots, X_n$, the joint entropy splits into one term per position, each conditioned on the earlier tokens. Dividing by $n$ gives the **per-token entropy**,

$$\frac{1}{n}H(X_1, \dots, X_n) = \frac1n\sum_{t=1}^{n} H(X_t \mid X_{<t})$$

where $X_{<t}$ means all tokens before position $t$. A good model drives the conditional entropies down by using context. The model's average loss on text estimates a cross-entropy, which is never below this entropy (next lessons), and perplexity is the exponential of that loss.

## Summary

- $H(X, Y)$ is the entropy of the pair; $H(X, Y) \le H(X) + H(Y)$, with equality for independent variables.
- $H(Y \mid X) = \sum_x p(x)H(Y \mid X = x)$ is the uncertainty left in $Y$ after seeing $X$.
- Chain rule: $H(X, Y) = H(X) + H(Y \mid X)$, and it extends to sequences.
- $H(Y \mid X) \le H(Y)$ on average, though a single observation can raise uncertainty.
