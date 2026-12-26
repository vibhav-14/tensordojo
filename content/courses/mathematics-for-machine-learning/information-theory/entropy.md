---
slug: entropy
title: "Surprise and entropy"
summary: "Define the information content of an outcome and the entropy of a distribution, compute both in bits and nats, and see why the uniform distribution has the most entropy."
estimated_minutes: 20
prerequisites: [exp-log-and-sigmoid, expectation]
problems: []
labs: []
notation: [information-content, entropy, log-base, natural-log, softmax-function]
readings:
  - kind: book
    title: "Elements of Information Theory"
    authors: ["Thomas M. Cover", "Joy A. Thomas"]
    year: 2006
    where: "Chapter 2, Entropy, Relative Entropy, and Mutual Information"
    url: "https://doi.org/10.1002/047174882X"
    level: core
    why: "The standard textbook definitions and properties of entropy, with careful proofs."
---

When a classifier outputs $(0.98, 0.01, 0.01)$ and when it outputs $(0.4, 0.3, 0.3)$, we say the first is more confident. Information theory gives that word a number. It starts from one question: how surprised should you be when an event happens? The answer, averaged over a whole distribution, is the **entropy**, and it sits underneath the cross-entropy loss, KL divergence, perplexity and most of the rest of this module.

## Surprise

Surprise should depend only on how likely the outcome was, and it should behave sensibly:

- a certain event ($p = 1$) is not surprising at all;
- the less likely an outcome, the more surprising it is;
- if two independent things happen, the surprises add.

The last rule fixes the formula. Probabilities of independent events multiply, and the logarithm is the (essentially unique) continuous function that turns products into sums. So the **information content**, or **surprisal**, of an outcome $x$ with probability $p(x)$ is

$$I(x) = -\log p(x) = \log\frac{1}{p(x)}$$

The minus sign makes it non-negative, because $p(x) \le 1$ gives $\log p(x) \le 0$.

**Units.** The base of the logarithm only sets the unit, exactly as in the earlier lesson on logarithms. With base $2$ the unit is a **bit**, with base $e$ it is a **nat**. A fair coin landing heads has $p = \tfrac12$:

$$I = -\log_2 \tfrac12 = 1 \text{ bit}, \qquad I = -\ln \tfrac12 \approx 0.6931 \text{ nats}$$

so $1$ bit $= \ln 2 \approx 0.6931$ nats, and to convert bits to nats you multiply by $0.6931$. This lesson uses bits when the numbers are friendly and nats when we are close to machine-learning code; every value below says which one it is.

A few reference points, all in bits:

| Outcome | Probability | Surprisal $-\log_2 p$ |
|---|---|---|
| Heads on a fair coin | $\tfrac12$ | $1$ |
| A particular face of a fair die | $\tfrac16$ | $2.585$ |
| A particular card from a shuffled 52-card deck | $\tfrac{1}{52}$ | $5.700$ |
| One specific outcome of $10$ fair coin flips | $\tfrac{1}{1024}$ | $10$ |

The last row shows additivity: ten independent flips each add one bit.

```check
question: 'An outcome has probability $\frac{1}{8}$. What is its information content in bits?'
answer: "3"
accept: ["3 bits", "3.0"]
explanation: 'Information content is $-\log_2 \frac18 = \log_2 8 = 3$ bits, the same as three independent fair coin flips all coming up heads.'
```

## Entropy: expected surprise

Surprisal describes one outcome. To describe a whole distribution, average it. For a discrete random variable $X$ taking value $x$ with probability $p(x)$, the **entropy** is the expected surprisal:

$$H(X) = \mathbb{E}\big[I(X)\big] = -\sum_x p(x)\log p(x)$$

Here $\mathbb{E}$ is the expectation, the average of a quantity weighted by probabilities. Because $H$ depends only on the probabilities, not on what the outcomes are called, we also write $H(p)$.

One convention is needed: an outcome with $p(x) = 0$ never happens, so it adds nothing, and we define $0 \cdot \log 0 = 0$. This agrees with the limit, since $p \ln p \to 0$ as $p \to 0^+$. In code, drop the zero entries (or use a mask) before taking the log, because $\log 0$ is $-\infty$ and would turn the sum into `nan`.

### Worked example: routing support tickets

A support inbox sorts each ticket into one of five categories, with probabilities $\left(\tfrac14, \tfrac14, \tfrac14, \tfrac18, \tfrac18\right)$ for billing, login, shipping, refunds and other. The surprisals in bits are $2, 2, 2, 3, 3$. Weighting them:

$$H(X) = 3\cdot\tfrac14\cdot 2 + 2\cdot\tfrac18\cdot 3 = 1.5 + 0.75 = 2.25 \text{ bits}$$

In nats the same quantity is $2.25 \times 0.6931 \approx 1.5596$ nats. Compare this with five equally likely categories, where every outcome has surprisal $\log_2 5 \approx 2.3219$ bits, so $H \approx 2.3219$ bits. The skewed inbox has lower entropy because its common categories are easy to expect.

A useful reading: entropy is roughly the number of yes/no questions you need on average to identify the outcome when you ask the best questions. It is exact when every probability is a power of $\tfrac12$, as here; in general the best strategy needs between $H$ and $H + 1$ questions on average. The coding lesson later in this module turns this reading into a theorem.

```check
question: 'A random variable has probabilities $\left(\tfrac12, \tfrac18, \tfrac18, \tfrac18, \tfrac18\right)$. What is its entropy in bits?'
answer: "2"
accept: ["2.0", "2.00", "2 bits"]
explanation: 'The surprisals are $1$ bit for the first outcome and $3$ bits for each of the other four. Weighting them gives $\tfrac12 \cdot 1 + 4 \cdot \tfrac18 \cdot 3 = 0.5 + 1.5 = 2$ bits.'
```

## The binary case

For a coin with $P(\text{heads}) = p$, the entropy is

$$H_b(p) = -p\log p - (1-p)\log(1-p)$$

Some values in bits: $H_b(0.5) = 1$, $H_b(0.1) \approx 0.469$, $H_b(0.01) \approx 0.081$, and $H_b(0) = H_b(1) = 0$. The curve is symmetric about $p = \tfrac12$, zero at the ends and highest in the middle: a coin that nearly always lands the same way tells you almost nothing when you flip it.

You can see where the peak is with calculus. Differentiating $H_b(p)$ (in nats) with the log rules from the earlier lesson gives $H_b'(p) = \ln\frac{1-p}{p}$, which is zero exactly when $\frac{1-p}{p} = 1$, that is $p = \tfrac12$.

## The uniform distribution has the most entropy

For a distribution over $K$ outcomes, the uniform distribution $p(x) = \frac1K$ gives every outcome surprisal $\log K$, so

$$H(\text{uniform}) = \log K$$

For example $K = 8$ gives $3$ bits, and $K = 3$ gives $\ln 3 \approx 1.0986$ nats. The key fact is that no distribution on $K$ outcomes does better:

$$0 \le H(p) \le \log K$$

The lower bound is attained by a distribution that puts all its mass on one outcome, the upper bound only by the uniform one. The cleanest proof of the upper bound compares $p$ with the uniform distribution through the KL divergence; we prove it in the lesson on KL divergence, where $\log K - H(p)$ turns out to be exactly such a divergence and therefore cannot be negative. For now the calculus on the binary case is the intuition: moving probability from a likely outcome to an unlikely one raises the average surprise until the two are equal.

```check
question: 'Which distribution over four outcomes has the largest entropy?'
choices:
  - '$(0.7,\ 0.1,\ 0.1,\ 0.1)$'
  - '$(0.4,\ 0.3,\ 0.2,\ 0.1)$'
  - '$(0.25,\ 0.25,\ 0.25,\ 0.25)$'
  - '$(0.5,\ 0.5,\ 0,\ 0)$'
answer: 2
explanation: 'The uniform distribution maximises entropy over a fixed number of outcomes: $2$ bits. The others give about $1.357$, $1.846$ and $1$ bits. The last one has two outcomes of probability zero, which contribute nothing.'
```

## Entropy of a softmax output

A classifier turns its logits $\mathbf{z}$ into probabilities with the softmax, so its output $q$ is a distribution and has an entropy. That entropy measures how undecided the model is on that input. Take three classes and three sets of logits, with entropy in nats:

| Logits $\mathbf{z}$ | Softmax output | Entropy (nats) |
|---|---|---|
| $(0,\ 0,\ 0)$ | $(0.333,\ 0.333,\ 0.333)$ | $1.0986$ (the maximum, $\ln 3$) |
| $(2,\ 1,\ 0)$ | $(0.665,\ 0.245,\ 0.090)$ | $0.832$ |
| $(5,\ 0,\ 0)$ | $(0.987,\ 0.007,\ 0.007)$ | $0.080$ |

Larger gaps between logits mean lower entropy. People use this as a rough uncertainty signal, for instance to flag inputs a classifier is unsure about. Two cautions apply. A network can be confidently wrong, so low entropy does not mean correct. And entropy is computed from the model's own output, so it is only as trustworthy as the model's calibration, a topic for the probability modules.

## What entropy is not

- Entropy is a property of a distribution, not of a single sample. A string of bytes does not "have" an entropy until you say which distribution produced it.
- It does not depend on the names or numerical values of the outcomes. Relabelling classes $\{0, 1, 2\} \to \{10, 20, 30\}$ changes nothing.
- It is not a distance. Comparing two distributions needs a second argument; that is what cross-entropy and KL divergence, later in this module, provide.

## Summary

- Surprisal $I(x) = -\log p(x)$: zero for certain events, additive for independent ones.
- Entropy $H(p) = -\sum_x p(x)\log p(x)$ is the average surprisal, with $0\log 0 = 0$.
- Bits use $\log_2$, nats use $\ln$; $1$ bit $= \ln 2$ nats.
- On $K$ outcomes, $0 \le H(p) \le \log K$, with the maximum only for the uniform distribution.
- The entropy of a softmax output is a measure of how undecided a model is on one input.
