---
slug: sequences-series-and-averages
title: "Sequences, series and moving averages"
summary: "Decide whether sequences and series converge, sum geometric series, and analyse exponential moving averages, their effective window and their start-up bias correction, as they appear in optimisers, discounting and smoothing."
estimated_minutes: 21
prerequisites: [limits-and-continuity, summation-and-product-notation]
notation: [sequence, geometric-series, ema-update, bias-corrected-average, summation, limit-at-infinity]
---

Training, smoothing and discounting all produce lists of numbers that unfold over time: a loss at each step, a running average of gradients, a reward at each move. Whether such a list settles down, and what it adds up to, is the subject of sequences and series. This lesson ends with the exponential moving average, which uses a geometric series in disguise.

## Sequences and their limits

A **sequence** $(a_n)$ is a list $a_1, a_2, a_3, \dots$ with one term for each positive integer $n$. It **converges** to $L$, written $\lim_{n \to \infty} a_n = L$, if the terms eventually stay as close to $L$ as you wish: for every $\varepsilon > 0$ there is an $N$ such that $|a_n - L| < \varepsilon$ for all $n > N$. It is the same game as the limit of a function, with the input $n$ in place of $x$. Otherwise it **diverges**.

- $a_n = \frac1n$ converges to $0$.
- $a_n = (-1)^n$ diverges: it alternates between $-1$ and $1$ forever.
- $a_n = n^2$ diverges by growing without bound.
- $a_n = \left(1 + \frac1n\right)^n$ converges to $e \approx 2.71828$. At $n = 1000$ the term is $2.7169$.

A familiar example from optimisation: iterates $\theta_{t+1} = \theta_t - \eta\,L'(\theta_t)$ form a sequence, and "training has converged" means that the sequence (or at least the loss along it) settles down.

## Geometric series

A **series** is the sum of a sequence, $\sum_{k=0}^{\infty} a_k$. It converges when the partial sums $S_n = a_0 + \cdots + a_{n-1}$ converge. The most useful series is the geometric one, $a_k = r^k$, where each term is $r$ times the one before. Its partial sum has a closed form. Multiply $S_n = 1 + r + \cdots + r^{n-1}$ by $r$ and subtract:

$$S_n - rS_n = 1 - r^n \quad\Longrightarrow\quad S_n = \frac{1 - r^n}{1 - r} \qquad (r \ne 1)$$

If $|r| < 1$ then $r^n \to 0$, so the partial sums converge:

$$\sum_{k=0}^{\infty} r^k = \frac{1}{1 - r}$$

For $|r| \ge 1$ the terms do not shrink and the series diverges. Examples: $r = \frac12$ gives $1 + \frac12 + \frac14 + \cdots = 2$. With $r = 0.9$ the sum is $\frac{1}{0.1} = 10$, and with $r = \frac13$ it is $\frac{1}{1 - 1/3} = \frac32$. Starting at a later index scales the total: $\sum_{k=n}^\infty r^k = \frac{r^n}{1-r}$.

```check
question: 'What is $\sum_{k=0}^{\infty} \left(\frac{1}{3}\right)^k$?'
answer: "1.5"
accept: ["3/2", "1.50", "one and a half"]
explanation: 'With $r = \frac13$ and $|r| < 1$ the series converges to $\frac{1}{1 - r} = \frac{1}{2/3} = \frac32 = 1.5$.'
```

## Do the terms have to vanish? Convergence tests in outline

If a series converges, its terms must tend to $0$. The converse fails: the **harmonic series** $1 + \frac12 + \frac13 + \cdots$ has terms tending to $0$ and yet diverges, as the sum of the terms from $n$ to $2n$ is always at least about $\frac12$. By contrast $\sum \frac{1}{n^2}$ converges, to about $1.645$. Two standard tools sort most cases:

- **Comparison.** If $0 \le a_k \le b_k$ and $\sum b_k$ converges, then so does $\sum a_k$. If $\sum a_k$ diverges, so does $\sum b_k$.
- **Ratio test.** If $\left|\frac{a_{k+1}}{a_k}\right|$ tends to a limit smaller than $1$, the series converges; larger than $1$, it diverges. For geometric series the ratio is just $r$.

Treat these as a toolbox to recognise, not rules to memorise: a series that converges does so because its terms shrink fast enough, and geometric decay is the benchmark.

```check
question: 'The terms of the series $1 + \frac{1}{2} + \frac{1}{3} + \frac{1}{4} + \cdots$ tend to $0$. What follows?'
choices:
  - 'The series converges, because its terms tend to $0$'
  - 'The series diverges, because its terms are positive'
  - 'Nothing can be concluded from the terms alone: this particular series diverges, although some series with terms tending to $0$ converge'
  - 'The series converges to $2$'
answer: 2
explanation: 'Terms tending to $0$ is necessary for convergence but not sufficient. The harmonic series diverges, whereas $\sum \frac{1}{n^2}$, whose terms also tend to $0$, converges.'
```

## Exponential moving averages

Given a stream of values $x_1, x_2, \dots$, an **exponential moving average** keeps one running number and blends in each new value:

$$m_t = \beta\,m_{t-1} + (1 - \beta)\,x_t, \qquad m_0 = 0$$

with decay $\beta \in [0, 1)$. It needs no history, only the previous average, so it is cheap. Unrolling the recursion shows what it computes:

$$m_t = (1 - \beta)\left(x_t + \beta x_{t-1} + \beta^2 x_{t-2} + \cdots + \beta^{t-1}x_1\right)$$

It is a weighted average with weights decaying geometrically: the newest value gets $(1-\beta)$, the one before $(1-\beta)\beta$, and so on. The weights sum to $(1-\beta)\frac{1 - \beta^t}{1 - \beta} = 1 - \beta^t$, which tends to $1$ as $t$ grows by the geometric series.

**Effective window.** The weight on observations older than $n$ steps is $\beta^n$. With $\beta = 0.9$ the last $10$ values carry $1 - 0.9^{10} \approx 65\%$ of the weight, so the average behaves roughly like a plain average of the last $\frac{1}{1 - \beta} = 10$ values. With $\beta = 0.99$ the window is about $100$, and with $\beta = 0.95$ about $20$. A larger $\beta$ smooths more and reacts more slowly.

```check
question: 'Roughly how many recent observations does an exponential moving average with $\beta = 0.95$ average over, using the effective window $\frac{1}{1-\beta}$?'
answer: "20"
accept: ["20.0", "about 20"]
explanation: 'The effective window is $\frac{1}{1 - 0.95} = \frac{1}{0.05} = 20$.'
```

### Bias at start-up and its correction

Because $m_0 = 0$, the early averages are pulled towards zero. Feed in the constant $x_t = 1$ with $\beta = 0.9$: the averages are $m_1 = 0.1$, $m_2 = 0.19$, $m_3 = 0.271$, even though every input is $1$. They have only gathered the weight $1 - \beta^t$ so far ($0.1$, $0.19$, $0.271$, matching the values exactly). Dividing by that weight fixes it:

$$\hat{m}_t = \frac{m_t}{1 - \beta^t}$$

Now $\hat{m}_1 = \frac{0.1}{0.1} = 1$, $\hat{m}_2 = \frac{0.19}{0.19} = 1$, as they should be. A less trivial case: $\beta = 0.5$ and $x = (4, 8, 6)$. The raw averages are $m = 2,\ 5,\ 5.5$, and the corrected ones are $4,\ \frac{5}{0.75} = 6.67,\ \frac{5.5}{0.875} = 6.29$. The corrected values are weighted averages of the data actually seen, so they cannot fall below the smallest input, whereas the raw ones can.

The Adam optimiser keeps exponential moving averages of the gradient and of its square, with this bias correction, using typical decays of $0.9$ and $0.999$. With the second decay near $1$ the uncorrected average would start about a thousand times too small.

```check
question: 'An exponential moving average with $\beta = 0.9$ and $m_0 = 0$ sees $x_1 = 5$. What is the bias-corrected average $\hat{m}_1$?'
choices:
  - '$0.5$'
  - '$4.5$'
  - '$5$'
  - '$50$'
answer: 2
explanation: 'The raw average is $m_1 = 0.9 \cdot 0 + 0.1 \cdot 5 = 0.5$. Dividing by $1 - \beta^1 = 0.1$ gives $\hat{m}_1 = 5$. With a single observation the corrected average equals that observation.'
```

## Discounted returns: a preview

In reinforcement learning an agent receives rewards $r_0, r_1, r_2, \dots$ and values future rewards less through a discount $\gamma \in [0, 1)$: the **return** is $G = \sum_{k=0}^{\infty} \gamma^k r_k$. If every reward is $1$ the return is the geometric series $\frac{1}{1 - \gamma}$, equal to $100$ for $\gamma = 0.99$. The discount plays the same role as $\beta$: it fixes an effective horizon of about $\frac{1}{1 - \gamma}$ steps and guarantees the sum is finite when rewards are bounded.
