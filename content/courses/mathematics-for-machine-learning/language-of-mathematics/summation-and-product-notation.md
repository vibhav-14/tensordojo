---
slug: summation-and-product-notation
title: "Summation and product notation"
summary: "Read and manipulate the sum and product signs behind means, losses, accuracy and likelihoods, and see why products of probabilities become sums of logarithms."
estimated_minutes: 25
prerequisites: [reading-set-notation]
problems: [mean-squared-error, accuracy-score, stable-softmax, binary-cross-entropy]
notation: [summation, product, sum-over-set, conditional-sum, double-summation, ellipsis, sample-mean, indicator-function]
---

Almost every formula in machine learning adds something up: errors over a data set, probabilities over classes, gradients over a batch. Summation notation writes those sums compactly, and product notation does the same for multiplication. Reading them quickly is worth practising, because the rest of the curriculum leans on them.

## The summation sign

$$\sum_{i=1}^{n} a_i = a_1 + a_2 + \cdots + a_n$$

Read it as "the sum of $a_i$ for $i$ from $1$ to $n$". It has four parts:

- the **index** $i$, a placeholder that takes each whole-number value in turn;
- the **lower bound** under the sign, where the index starts;
- the **upper bound** above it, where the index stops (both bounds are included);
- the **summand** $a_i$, the expression evaluated for each value of the index.

The index is a dummy variable: $\sum_{i=1}^{n} a_i$ and $\sum_{k=1}^{n} a_k$ are the same number. It means nothing outside the sum, so a formula such as $\sum_{i=1}^{n} a_i + i$ is ambiguous at best. Write $\sum_{i=1}^{n} (a_i + i)$ if the second $i$ belongs inside.

### Worked example

$$\sum_{i=1}^{4} (2i - 1) = 1 + 3 + 5 + 7 = 16$$

Expanding term by term is always a safe way to check yourself. The number of terms is the upper bound minus the lower bound plus one, here $4 - 1 + 1 = 4$. If the upper bound is smaller than the lower bound there are no terms at all, and this **empty sum** is defined to be $0$.

## Rules that make sums easier

Three rules follow directly from ordinary arithmetic, and derivations use them to move from one line to the next:

$$\sum_{i=1}^{n} c\,a_i = c \sum_{i=1}^{n} a_i \qquad \sum_{i=1}^{n} (a_i + b_i) = \sum_{i=1}^{n} a_i + \sum_{i=1}^{n} b_i \qquad \sum_{i=1}^{n} c = n\,c$$

A constant factor can move outside the sum, a sum of two terms splits into two sums, and adding the same constant $n$ times gives $n$ times that constant. There is no such rule for a product inside a sum: $\sum_i a_i b_i$ is generally not $\left(\sum_i a_i\right)\left(\sum_i b_i\right)$. Try $a = b = (1, 1)$: the left side is $2$ and the right side is $4$.

```check
question: 'Using the rules above, what is $\sum_{i=1}^{10} (3 a_i + 2)$ when $\sum_{i=1}^{10} a_i = 5$?'
choices:
  - '$17$'
  - '$35$'
  - '$50$'
  - '$150$'
answer: 1
explanation: 'Split the sum: $3 \sum_i a_i + \sum_i 2 = 3 \cdot 5 + 10 \cdot 2 = 15 + 20 = 35$. The constant $2$ is added once per term, ten times in all.'
```

## Sums in machine learning formulas

The **mean** of $n$ values is a scaled sum:

$$\bar{x} = \frac{1}{n} \sum_{i=1}^{n} x_i$$

Mean squared error applies the same pattern to the squared differences between targets $y_i$ and predictions $\hat{y}_i$:

$$\text{MSE} = \frac{1}{n} \sum_{i=1}^{n} (y_i - \hat{y}_i)^2$$

With targets $(3, 5, 2)$ and predictions $(2, 5, 4)$, the squared differences are $1$, $0$ and $4$, so the MSE is $\tfrac{1}{3}(1 + 0 + 4) = \tfrac{5}{3}$. In NumPy the whole sum is one vectorised call, `np.mean((y - y_hat) ** 2)`, which is exactly what the formula says once you can read it.

An **indicator** $\mathbb{1}[\,\cdot\,]$ is $1$ when the condition in its brackets holds and $0$ otherwise. Summing indicators counts, so accuracy, the fraction of predictions that match their labels, is

$$\text{accuracy} = \frac{1}{n} \sum_{i=1}^{n} \mathbb{1}[\hat{y}_i = y_i]$$

## Other ways to write the index

The index does not have to run over a range of integers. A sum can run over the members of a set, or over the indices that satisfy a condition:

$$\sum_{x \in S} f(x) \qquad\qquad \sum_{i \,:\, y_i = 1} p_i$$

The first adds $f(x)$ once for each member of $S$; for a finite set the order does not matter. The second adds $p_i$ only for the examples whose label is $1$. The softmax denominator $\sum_{k=1}^{K} e^{z_k}$ is a plain range sum over the $K$ classes, and it is exactly the sum of the numerators $e^{z_i}$. Adding up all $K$ outputs therefore divides that sum by itself, which is why the outputs add up to $1$.

## Double sums

A table of numbers $a_{ij}$ with $m$ rows and $n$ columns is added up with two signs:

$$\sum_{i=1}^{m} \sum_{j=1}^{n} a_{ij}$$

Work from the inside out: for each fixed row $i$, the inner sum adds up that row, and the outer sum then adds the row totals. For a finite table you may swap the two signs and add columns first; the total is the same. For example, if $a_{ij} = i \cdot j$ with $m = 2$ and $n = 3$, the rows add up to $1 + 2 + 3 = 6$ and $2 + 4 + 6 = 12$, so the total is $18$.

## Product notation

The capital pi does for multiplication what the capital sigma does for addition:

$$\prod_{i=1}^{n} a_i = a_1 \cdot a_2 \cdots a_n$$

The empty product is $1$, the number that leaves a product unchanged, just as the empty sum is $0$. Products appear wherever independent probabilities combine. If a model gives probability $p_i$ to the correct label of each of $n$ independent examples, the probability it gives to getting all of them right is $\prod_{i=1}^{n} p_i$. Multiplying many numbers below $1$ quickly underflows to zero in floating point, so practitioners take the logarithm, which turns the product into a sum:

$$\log \prod_{i=1}^{n} p_i = \sum_{i=1}^{n} \log p_i$$

This identity is why training objectives are written as sums of log-probabilities. Binary cross-entropy is one: if a model predicts probability $\hat{y}_i$ that example $i$ is positive, the probability it gives to the true label $y_i \in \{0, 1\}$ is $\hat{y}_i$ when $y_i = 1$ and $1 - \hat{y}_i$ when $y_i = 0$. Its logarithm is $y_i \log \hat{y}_i + (1 - y_i) \log (1 - \hat{y}_i)$, because one of the two terms is always zero. The loss is the sum of these logarithms, negated so that lower is better and divided by $n$:

$$\text{BCE} = -\frac{1}{n} \sum_{i=1}^{n} \Big[ y_i \log \hat{y}_i + (1 - y_i) \log (1 - \hat{y}_i) \Big]$$

```check
question: 'What is $\prod_{i=1}^{3} \frac{i}{i + 1}$?'
choices:
  - '$\frac{1}{4}$'
  - '$\frac{1}{3}$'
  - '$\frac{1}{2}$'
  - '$\frac{3}{4}$'
answer: 0
explanation: 'The product is $\frac{1}{2} \cdot \frac{2}{3} \cdot \frac{3}{4}$. Each numerator cancels the previous denominator, leaving $\frac{1}{4}$.'
```
