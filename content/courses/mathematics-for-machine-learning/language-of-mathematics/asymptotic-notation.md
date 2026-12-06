---
slug: asymptotic-notation
title: "Growth rates and big O"
summary: "Compare how functions grow and describe the cost of an algorithm with big O, big Omega and big Theta, then estimate the cost of dot products, matrix products and pairwise similarity scores."
estimated_minutes: 20
prerequisites: [functions-and-mappings, summation-and-product-notation]
problems: [cosine-similarity-matrix]
notation: [big-o, big-omega, big-theta, little-o, little-omega]
---

How long will this code take on ten times as much data? Will a model that fits in memory today still fit when the input is four times longer? Asymptotic notation answers such questions by keeping only the part of a cost formula that dominates when the input is large, and throwing away constants and lower-order terms that vary from machine to machine.

## Dominant terms

An algorithm that makes $3n^2 + 5n + 20$ basic steps on an input of size $n$ spends most of its time in the $3n^2$ term once $n$ is large. At $n = 10$ the three terms are $300$, $50$ and $20$. At $n = 1000$ they are $3\,000\,000$, $5000$ and $20$, and the quadratic term is over $99.8\%$ of the total. So we say the cost grows like $n^2$.

## Big O, big Omega and big Theta

For functions $f$ and $g$ of $n$:

- $f(n) = O(g(n))$ means that $f$ grows **at most** as fast as $g$: there are constants $c > 0$ and $n_0$ such that $f(n) \le c\,g(n)$ for all $n \ge n_0$.
- $f(n) = \Omega(g(n))$ means that $f$ grows **at least** as fast as $g$: $f(n) \ge c\,g(n)$ for all $n \ge n_0$, for some $c > 0$.
- $f(n) = \Theta(g(n))$ means both: $f$ grows at the **same rate** as $g$.

The equals sign is a convention. It means "belongs to the family of functions", so $f = O(g)$ is not symmetric.

For $f(n) = 3n^2 + 5n$ and $g(n) = n^2$: for $n \ge 1$ we have $5n \le 5n^2$, so $f(n) \le 3n^2 + 5n^2 = 8n^2$. Taking $c = 8$ and $n_0 = 1$ shows $f = O(n^2)$. Also $f(n) \ge 3n^2$ for all $n$, so $f = \Omega(n^2)$ with $c = 3$. Together, $f = \Theta(n^2)$.

Because big O is only an upper bound, $3n^2 + 5n = O(n^3)$ is true as well, but loose. When people say "the algorithm is $O(n^2)$" they usually mean the tightest bound they know, which is better written $\Theta(n^2)$.

The strict versions are **little o** and **little omega**: $f = o(g)$ means $f(n)/g(n) \to 0$, so $f$ grows strictly slower, and $f = \omega(g)$ means the ratio tends to infinity. Thus $n = o(n^2)$ and $n^2 = \omega(n)$.

```check
question: 'Which statement is true?'
choices:
  - '$n^2 = O(n)$'
  - '$n = o(n^2)$'
  - '$2^n = O(n^{100})$'
  - '$5n + 3 = \omega(n)$'
answer: 1
explanation: 'The ratio $n / n^2 = 1/n$ tends to $0$, so $n = o(n^2)$. The first statement reverses the order. The exponential $2^n$ eventually outgrows every power of $n$, including $n^{100}$, and $5n + 3$ grows at the same rate as $n$, so the ratio tends to $5$, not infinity.'
```

## A ladder of growth rates

A short list orders most of the costs you will meet, from slowest to fastest growth:

$$1 \ll \log n \ll n \ll n \log n \ll n^2 \ll n^3 \ll 2^n$$

Here $f \ll g$ means $f = o(g)$: $g$ eventually grows far faster than $f$. The logarithm $\log n$ is the power to which the base, here $2$, must be raised to give $n$, so it grows very slowly: $\log_2 1024 = 10$.

Here is how they compare in numbers, with $\log$ base $2$:

| $n$ | $\log_2 n$ | $n \log_2 n$ | $n^2$ | $2^n$ |
|---|---|---|---|---|
| $10$ | $3.3$ | $33$ | $100$ | $1024$ |
| $100$ | $6.6$ | $664$ | $10\,000$ | about $1.3 \times 10^{30}$ |

At $n = 100$ a quadratic algorithm needs ten thousand steps and an exponential one needs more steps than anyone could ever perform. Polynomial growth is usually workable, exponential growth is usually hopeless, and the gap between $n$ and $n^2$ decides whether a method scales to millions of examples. Constants matter in practice too, so a $\Theta(n)$ method with a huge constant can lose to a $\Theta(n^2)$ one on small inputs, and the notation says only what happens as $n$ grows.

## Counting the cost of ML operations

To find the cost of an operation, count the basic multiplications and additions, then keep the dominant term.

- A **dot product** of two vectors $\mathbf{u}, \mathbf{v}$ in $\mathbb{R}^d$ is the sum $u_1 v_1 + \dots + u_d v_d$ of the products of matching entries. It takes $d$ multiplications and $d - 1$ additions: $\Theta(d)$.
- A **matrix product** $\mathbf{AB}$ of an $m \times k$ matrix and a $k \times n$ matrix is the $m \times n$ matrix whose entry in row $i$ and column $j$ is the dot product of row $i$ of $\mathbf{A}$ with column $j$ of $\mathbf{B}$. It computes $mn$ entries, each a dot product of length $k$: $\Theta(mkn)$ operations.
- A **similarity matrix** between $m$ query vectors and $n$ candidate vectors in $\mathbb{R}^d$, as in the cosine similarity practice problem, needs $mn$ dot products of length $d$, so $O(mnd)$. Normalising the rows first costs only $O(md + nd)$, which is lower order.
- **Attention scores** between all pairs of $n$ tokens with embeddings of size $d$ take $\Theta(n^2 d)$ time and need to store $n^2$ scores.

### Worked example

For $n = 1000$ tokens and $d = 64$, the pairwise scores take about $n^2 d = 10^6 \cdot 64 = 6.4 \times 10^7$ multiply-adds. Double the sequence to $n = 2000$ and the cost becomes $4 \times 10^6 \cdot 64 = 2.56 \times 10^8$, four times as much. Doubling the length quadruples the work and the memory for the scores, which is why long inputs are expensive for models built on full pairwise attention.

```check
question: 'Pairwise attention scores cost $\Theta(n^2 d)$. By what factor does the cost grow if the number of tokens $n$ is multiplied by $4$ and $d$ stays fixed?'
answer: "16"
explanation: 'The cost is proportional to $n^2$, and $4^2 = 16$. Quadrupling the sequence length multiplies the work by sixteen, while the dimension $d$ is unchanged.'
```

```check
question: 'Which expression gives the dominant cost of multiplying a $500 \times 200$ matrix by a $200 \times 100$ matrix, in multiplications?'
choices:
  - '$500 + 200 + 100$'
  - '$500 \cdot 200 \cdot 100 = 10^7$'
  - '$500 \cdot 100 = 50\,000$'
  - '$200^2 = 40\,000$'
answer: 1
explanation: 'The product has $500 \cdot 100$ entries and each needs a dot product of length $200$, so there are $500 \cdot 100 \cdot 200 = 10^7$ multiplications. The expression $500 \cdot 100$ counts only the entries of the result, not the work per entry.'
```

```check
question: 'The function $f(n) = 5n^3 + 100n^2$ belongs to which family?'
choices:
  - '$\Theta(n^2)$'
  - '$\Theta(n^3)$'
  - '$\Theta(n^5)$'
  - '$\Theta(2^n)$'
answer: 1
explanation: 'For large $n$ the term $5n^3$ dominates $100n^2$, and the constant $5$ is dropped, so $f$ grows like $n^3$. Precisely, $5n^3 \le f(n) \le 105 n^3$ for $n \ge 1$.'
```

## Where this shows up

Cost estimates tell you whether an idea can scale: a pairwise method over a million items needs a trillion comparisons, so approximate nearest-neighbour search exists. Sample complexity and error bounds in learning theory are also written in this notation, for example an error of $O(1/\sqrt{n})$ in the number of examples $n$. That completes the notation of this module; the next module turns lists of numbers into the objects of linear algebra.
