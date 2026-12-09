---
slug: joint-distributions
title: "Joint, marginal and conditional distributions"
summary: "Describe several random variables at once with joint PMFs and PDFs, extract marginals by summing or integrating, form conditionals as rescaled slices, test independence by factorisation, and read the chain rule behind autoregressive models."
estimated_minutes: 15
prerequisites: [discrete-distributions, continuous-distributions, multiple-integrals]
notation: [joint-distribution, marginal-distribution, conditional-distribution, chain-rule-of-distributions, independent-events]
---

Real problems involve many quantities at once: a feature and a label, two pixels, every token in a sentence. The **joint distribution** describes how they vary together, and everything about each variable alone, or about one given another, can be read off from it.

## Joint PMFs

For discrete variables $X$ and $Y$, the **joint PMF** is $p(x, y) = P(X = x, Y = y)$. It is non-negative and sums to $1$ over all pairs.

**Example.** An email has a length bucket $X \in \{\text{short}, \text{medium}, \text{long}\}$ and a label $Y \in \{\text{ham}, \text{spam}\}$. A mail corpus gives the joint table

| | ham | spam |
|---|---|---|
| short | 0.30 | 0.05 |
| medium | 0.25 | 0.10 |
| long | 0.10 | 0.20 |

The six entries add to $1$. The probability that an email is long *and* spam is $p(\text{long}, \text{spam}) = 0.20$.

## Marginals

The **marginal** distribution of one variable ignores the other. Sum the joint over the variable you want to remove:

$$p(x) = \sum_y p(x, y), \qquad p(y) = \sum_x p(x, y)$$

This is the law of total probability in table form: row sums and column sums. Here $p(\text{short}) = 0.35$, $p(\text{medium}) = 0.35$, $p(\text{long}) = 0.30$, and $p(\text{ham}) = 0.65$, $p(\text{spam}) = 0.35$. The name comes from writing the sums in the margins of the table.

## Conditionals

The **conditional** distribution of $Y$ given $X = x$ is the row of the table for $x$, rescaled to add to $1$:

$$p(y \mid x) = \frac{p(x, y)}{p(x)}$$

For long emails, $p(\text{spam} \mid \text{long}) = 0.20/0.30 = 2/3$ and $p(\text{ham} \mid \text{long}) = 1/3$. For short ones, $p(\text{spam} \mid \text{short}) = 0.05/0.35 = 1/7 \approx 0.143$. Length is informative about the label. Rearranging gives the **product rule** $p(x, y) = p(x)\,p(y \mid x) = p(y)\,p(x \mid y)$, which is just the multiplication rule for events.

```check
question: 'In the table above, what is $p(\text{medium} \mid \text{spam})$, the probability that a spam email is medium length?'
answer: "2/7"
accept: ["0.2857", "0.286", "0.29", "10/35", "28.6%"]
explanation: 'The spam column sums to $0.05 + 0.10 + 0.20 = 0.35$. The medium entry is $0.10$, so the conditional is $0.10/0.35 = 2/7 \approx 0.286$. The condition is spam, so the denominator is the spam column total.'
```

## Independence as factorisation

$X$ and $Y$ are **independent** exactly when the joint is the product of the marginals for every pair:

$$p(x, y) = p(x)\,p(y) \quad\text{for all } x, y$$

Equivalently, every conditional equals the marginal: $p(y \mid x) = p(y)$, so all rows of the table are proportional. In the example, $p(\text{short})\,p(\text{spam}) = 0.35 \cdot 0.35 = 0.1225$, but $p(\text{short}, \text{spam}) = 0.05$, so $X$ and $Y$ are not independent. One failing pair is enough to rule independence out; to confirm it you must check every pair.

## Continuous joint distributions

For continuous variables the joint is a **joint density** $f(x, y) \ge 0$ whose volume under the surface is $1$, and probabilities are volumes:

$$P\big((X, Y) \in A\big) = \iint_A f(x, y)\,dx\,dy$$

The double integral is the volume under the surface $f$ above the region $A$, computed by integrating over one variable and then the other.

Marginals integrate out the other variable, $f_X(x) = \int f(x, y)\,dy$, and the conditional density is a slice of the surface rescaled to integrate to $1$, $f(y \mid x) = f(x, y)/f_X(x)$.

**Example.** Let $(X, Y)$ be uniform on the triangle $0 \le y \le x \le 1$. The triangle has area $\tfrac12$, so the density is $2$ there and $0$ elsewhere. For a fixed $x$, $y$ runs from $0$ to $x$, so

$$f_X(x) = \int_0^x 2\,dy = 2x, \qquad f_Y(y) = \int_y^1 2\,dx = 2(1-y)$$

Given $X = x$, the conditional density is $2/(2x) = 1/x$ on $[0, x]$: $Y$ is uniform on $[0, x]$. For example, $P(Y \le 0.5 \mid X = 0.8) = 0.5/0.8 = 0.625$. The variables are dependent, which you can see without computing anything: the range of $Y$ depends on $x$. In general, if the support of the joint is not a rectangle, the variables cannot be independent.

## The chain rule for distributions

The product rule extends to any number of variables:

$$p(x_1, \dots, x_n) = p(x_1)\,p(x_2 \mid x_1)\,p(x_3 \mid x_1, x_2)\cdots p(x_n \mid x_1, \dots, x_{n-1}) = \prod_{i=1}^{n} p(x_i \mid x_{<i})$$

where $x_{<i}$ means $x_1, \dots, x_{i-1}$. It is always true, with no assumptions, and the order of the variables is free to choose. An **autoregressive language model** is trained on exactly this factorisation: it predicts a distribution over the next token given all the earlier tokens, and the probability of a sentence is the product of those predictions.

## Why factorisation matters

A full joint distribution over $n$ binary variables has $2^n$ entries (or $2^n - 1$ free numbers, since they sum to $1$). For $n = 20$ that is $1\,048\,575$ numbers; for $n = 100$ it is far beyond storage. Assumptions that make the joint factor into small pieces are what make models tractable:

- If the variables are fully independent, the joint is $\prod_i p(x_i)$: only $n$ numbers.
- Naive Bayes assumes the features are independent *given the label*: $p(y, x_1, \dots, x_n) = p(y)\prod_i p(x_i \mid y)$.
- A Markov assumption, $p(x_i \mid x_{<i}) = p(x_i \mid x_{i-1})$, keeps only the latest variable.
- **Graphical models** draw one node per variable and one arrow per conditional dependency; the joint is the product of each node given its parents, and the missing arrows are the independence assumptions.

Reading a model as "what factorisation of the joint does it assume?" is one of the most useful habits in probabilistic ML.

```check
question: 'A joint table over two binary variables has $p(0,0) = 0.4$, $p(0,1) = 0.1$, $p(1,0) = 0.4$, $p(1,1) = 0.1$. Are $X$ and $Y$ independent?'
choices:
  - 'No, because $p(0,0) \ne p(0,1)$.'
  - 'Yes: $p(x) = (0.5, 0.5)$, $p(y) = (0.8, 0.2)$, and every entry equals the product of its two marginals.'
  - 'No, because the marginals are different from each other.'
  - 'Yes, because all four probabilities add to $1$.'
answer: 1
explanation: 'The marginals are $p(X{=}0) = 0.5$, $p(X{=}1) = 0.5$, $p(Y{=}0) = 0.8$ and $p(Y{=}1) = 0.2$. Each cell matches the product, for example $0.5 \cdot 0.8 = 0.4$ and $0.5 \cdot 0.2 = 0.1$. Unequal entries or unequal marginals are irrelevant to independence, and every joint table adds to $1$.'
```
