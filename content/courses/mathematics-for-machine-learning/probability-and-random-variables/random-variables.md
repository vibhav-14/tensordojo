---
slug: random-variables
title: "Random variables, mass, density and distribution functions"
summary: "Define a random variable as a function of the outcome, describe distributions with PMFs, PDFs and CDFs, see why a density value is not a probability, and read probabilities and quantiles from a CDF."
estimated_minutes: 15
prerequisites: [bayes-rule, integrals]
notation: [random-variable, probability-mass-function, probability-density-function, cumulative-distribution-function, quantile-function, distributed-as]
---

Sample spaces can contain anything: images, sentences, whole datasets. To calculate we need numbers. A **random variable** attaches a number to each outcome, and a **distribution** records how the probability is spread over those numbers. Nearly everything in ML that is called "a probabilistic model" is a statement about the distribution of some random variable.

## Random variables are functions

A **random variable** $X$ is a function from the sample space to the real numbers, $X : \Omega \to \mathbb{R}$. Capital letters name random variables; the lower-case letter $x$ names a particular value. The event "$X = x$" means the set of outcomes $\{\omega : X(\omega) = x\}$, and $P(X = x)$ is the probability of that set. The word "random" is a little misleading: $X$ is an ordinary function; the randomness lives in which outcome $\omega$ occurs.

**Example.** A model answers three independent queries, each correct with probability $0.8$. Let $X$ be the number it gets right. The outcomes are strings like "correct, wrong, correct", and $X$ maps each to $0, 1, 2$ or $3$. The event $\{X = 2\}$ contains three outcomes (the wrong answer can be in any of three places), each with probability $0.8^2 \cdot 0.2 = 0.128$, so $P(X = 2) = 3 \cdot 0.128 = 0.384$.

We write $X \sim P$ to say "$X$ has distribution $P$". A **discrete** random variable takes countably many values (counts, class indices); a **continuous** one takes values in an interval of real numbers (a loss, a latency, a weight). Its **support** is the set of values with non-zero probability or density.

## Discrete variables: the PMF

A discrete variable is described by its **probability mass function** (PMF):

$$p_X(x) = P(X = x), \qquad p_X(x) \ge 0, \qquad \sum_x p_X(x) = 1$$

For the three queries, $p_X(0) = 0.2^3 = 0.008$, $p_X(1) = 3 \cdot 0.8 \cdot 0.2^2 = 0.096$, $p_X(2) = 0.384$ and $p_X(3) = 0.8^3 = 0.512$. They add to $1$. The probability of any event about $X$ is a sum of the masses: $P(X \ge 2) = 0.384 + 0.512 = 0.896$.

```check
question: 'With the PMF above, what is $P(X \le 1)$, the probability that the model gets at most one query right?'
answer: "0.104"
accept: [".104", "10.4%"]
explanation: 'Add the masses: $p_X(0) + p_X(1) = 0.008 + 0.096 = 0.104$.'
```

## Continuous variables: the PDF

A continuous variable has $P(X = x) = 0$ for every single value (there are too many values for each to have positive mass), so mass functions do not work. Instead its distribution is a **probability density function** (PDF) $f_X$ with

$$f_X(x) \ge 0, \qquad \int_{-\infty}^{\infty} f_X(x)\,dx = 1, \qquad P(a \le X \le b) = \int_a^b f_X(x)\,dx$$

Probability is *area under the density*. The density at a point is not a probability; it is probability per unit length, and it can exceed $1$.

**Example.** Let $X$ be the error rate of a randomly chosen training run, a number in $[0, 1]$, with density

$$f_X(x) = 3(1 - x)^2 \quad (0 \le x \le 1)$$

and $0$ elsewhere. It checks out: $\int_0^1 3(1-x)^2\,dx = \left[-(1-x)^3\right]_0^1 = 1$. At $x = 0$ the density is $3$, bigger than $1$, which is fine because the interval of low errors is short. The probability of an error rate between $0.1$ and $0.3$ is

$$\int_{0.1}^{0.3} 3(1-x)^2\,dx = \left[-(1-x)^3\right]_{0.1}^{0.3} = 0.9^3 - 0.7^3 = 0.729 - 0.343 = 0.386$$

```check
question: 'A continuous random variable $X$ has density $f_X(0.5) = 2$. Which statement is correct?'
choices:
  - 'This is impossible, because probabilities cannot exceed $1$.'
  - '$P(X = 0.5) = 2$.'
  - '$P(X = 0.5) = 0$, and the probability that $X$ lands in a tiny interval of width $0.01$ around $0.5$ is about $0.02$.'
  - '$P(X = 0.5) = 0.5$.'
answer: 2
explanation: 'A density is a rate, not a probability, so values above $1$ are allowed. For a continuous variable every single point has probability $0$, while a narrow interval of width $w$ around $0.5$ has probability close to $f_X(0.5) \cdot w = 2 \cdot 0.01 = 0.02$.'
```

## The CDF

The **cumulative distribution function** works for both kinds of variable:

$$F_X(x) = P(X \le x)$$

It is non-decreasing, runs from $0$ (as $x \to -\infty$) to $1$ (as $x \to +\infty$), and is right-continuous. For a discrete variable it is a staircase that jumps by $p_X(x)$ at each value; for the three-query model its values are $0.008$, $0.104$, $0.488$ and $1$ at $x = 0, 1, 2, 3$. For a continuous variable it is the running integral of the density, $F_X(x) = \int_{-\infty}^{x} f_X(t)\,dt$, and the density is its derivative, $f_X = F_X'$.

The CDF turns interval probabilities into subtraction:

$$P(a < X \le b) = F_X(b) - F_X(a)$$

For the error-rate density, $F_X(x) = 1 - (1-x)^3$ on $[0,1]$. Then $F_X(0.3) - F_X(0.1) = (1 - 0.343) - (1 - 0.729) = 0.657 - 0.271 = 0.386$, the same as before, without a new integral. The CDF value $F_X(0.1) = 0.271$ says that $27.1\%$ of runs have error at most $0.1$.

## Quantiles

The **quantile function** inverts the CDF: for a level $q \in (0, 1)$, $F^{-1}(q)$ is the value $x$ with $F_X(x) = q$ (in general, the smallest $x$ with $F_X(x) \ge q$, which also covers staircases). The $0.5$ quantile is the **median**, and $0.25$, $0.75$ give the quartiles.

For the error-rate variable, solve $1 - (1-x)^3 = q$ to get $F^{-1}(q) = 1 - (1-q)^{1/3}$. The median is $1 - 0.5^{1/3} \approx 0.206$ and the $90$th percentile is $1 - 0.1^{1/3} \approx 0.536$. Quantiles describe latencies and losses much better than means when the distribution is skewed, which is why dashboards report medians and $p99$ values.

```check
question: 'For the error-rate density, $F_X(x) = 1 - (1-x)^3$. What is the probability that a run has error rate above $0.5$?'
answer: "0.125"
accept: [".125", "1/8", "12.5%"]
explanation: '$P(X > 0.5) = 1 - F_X(0.5) = (1 - 0.5)^3 = 0.125$.'
```

## Mixed distributions, in outline

Some variables are neither purely discrete nor purely continuous. The output of a ReLU unit fed a standard normal input is $0$ with probability $1/2$ (a point mass) and otherwise spreads continuously over the positive reals. Its CDF has a jump at $0$ followed by a smooth rise. Counting probability with the CDF handles this uniformly, which is why distribution theory prefers the CDF as the basic object. Clipped values, rounded measurements and censored data all give mixed distributions.
