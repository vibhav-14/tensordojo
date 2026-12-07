---
slug: markov-chains
title: "Markov chains and stationary distributions"
summary: "Represent a Markov chain by a transition matrix, compute multi-step probabilities as matrix powers, and find the long-run stationary distribution as an eigenvector with eigenvalue one."
estimated_minutes: 25
prerequisites: [power-iteration]
notation: [transition-matrix, transition-probability, stationary-distribution]
---

Many systems move between a few states with probabilities that depend only on where they are now: a reader hopping between pages, a weather pattern, a sampler wandering through possible parameter values. Such a process is a **Markov chain**, and its whole behaviour is held in one matrix. The long-run behaviour turns out to be an eigenvector.

## The transition matrix

Number the states $1, \dots, n$ and let $X_t$ be the state at time $t$. The chain is described by the numbers

$$P_{ij} = \Pr(X_{t+1} = j \mid X_t = i)$$

read "the probability that the next state is $j$, given that the current state is $i$". These do not depend on $t$, and they do not depend on how the chain reached $i$: that is the Markov property. Collect them in the **transition matrix** $\mathbf{P}$ (unrelated to the permutation matrices of the LU lesson; the letter is traditional). Row $i$ lists where state $i$ leads, so each row is a probability distribution:

$$P_{ij} \ge 0, \qquad \sum_j P_{ij} = 1$$

Such a matrix is **row-stochastic**. Summing the rows to $1$ says $\mathbf{P}\mathbf{1} = \mathbf{1}$, where $\mathbf{1}$ is the all-ones vector, so $\mathbf{1}$ is an eigenvector with eigenvalue $1$. Every row-stochastic matrix therefore has the eigenvalue $1$, and no eigenvalue larger than $1$ in size: each entry of $\mathbf{P}\mathbf{x}$ is an average of entries of $\mathbf{x}$, so $\max_i|x_i|$ cannot grow.

### An example

A reader moves between three pages: state 1 is the home page, state 2 an article, state 3 the search page.

$$\mathbf{P} = \begin{pmatrix} 0.1 & 0.3 & 0.6 \\ 0.1 & 0.7 & 0.2 \\ 0.3 & 0.3 & 0.4 \end{pmatrix}$$

From the home page, the next click goes to an article with probability $0.3$ and to search with probability $0.6$. Each row adds to $1$.

```check
question: 'Which of these is a valid transition matrix for a two-state Markov chain, with $P_{ij}$ the probability of going from state $i$ to state $j$?'
choices:
  - '$\begin{pmatrix} 0.5 & 0.5 \\ 0.3 & 0.8 \end{pmatrix}$'
  - '$\begin{pmatrix} 0.5 & 0.5 \\ 0.2 & 0.8 \end{pmatrix}$'
  - '$\begin{pmatrix} 0.5 & 0.2 \\ 0.5 & 0.8 \end{pmatrix}$'
  - '$\begin{pmatrix} 0.6 & 0.6 \\ 0.2 & 0.8 \end{pmatrix}$'
answer: 1
explanation: 'Each row must be non-negative and add to $1$. The second matrix has rows $(0.5, 0.5)$ and $(0.2, 0.8)$. In the first, the second row adds to $1.1$. In the third, the columns add to $1$ but the rows do not ($0.7$ and $1.3$). In the fourth, the first row adds to $1.2$.'
```

## Many steps: matrix powers

Let the row vector $\boldsymbol{\pi}_t^\top$ hold the probabilities of the states at time $t$. The probability of being in state $j$ next is the sum over all current states $i$ of (probability of being at $i$) times ($i \to j$):

$$\boldsymbol{\pi}_{t+1}^\top = \boldsymbol{\pi}_t^\top\mathbf{P} \qquad\Longrightarrow\qquad \boldsymbol{\pi}_t^\top = \boldsymbol{\pi}_0^\top\mathbf{P}^t$$

The entry $(\mathbf{P}^t)_{ij}$ is the probability of going from $i$ to $j$ in exactly $t$ steps. In the example,

$$\mathbf{P}^2 = \begin{pmatrix} 0.22 & 0.42 & 0.36 \\ 0.14 & 0.58 & 0.28 \\ 0.18 & 0.42 & 0.40 \end{pmatrix}$$

For the top-left entry: $0.1\cdot 0.1 + 0.3\cdot 0.1 + 0.6\cdot 0.3 = 0.01 + 0.03 + 0.18 = 0.22$. So a reader at the home page is back there two clicks later with probability $0.22$. Rows of $\mathbf{P}^2$ still add to $1$.

```check
question: 'A two-state chain has $\mathbf{P} = \begin{pmatrix} 0.9 & 0.1 \\ 0.3 & 0.7 \end{pmatrix}$. What is the probability of being in state 1 two steps after starting in state 1?'
answer: "0.84"
accept: [".84", "84%", "21/25"]
explanation: 'Either stay twice: $0.9 \cdot 0.9 = 0.81$, or go to state 2 and back: $0.1 \cdot 0.3 = 0.03$. The total is $0.84$, the top-left entry of $\mathbf{P}^2$.'
```

## The stationary distribution

A distribution $\boldsymbol{\pi}$ is **stationary** if one step of the chain leaves it unchanged:

$$\boldsymbol{\pi}^\top\mathbf{P} = \boldsymbol{\pi}^\top, \qquad \pi_i \ge 0, \quad \sum_i\pi_i = 1$$

Transposing gives $\mathbf{P}^\top\boldsymbol{\pi} = \boldsymbol{\pi}$, so $\boldsymbol{\pi}$ is an eigenvector of $\mathbf{P}^\top$ with eigenvalue $1$, scaled to add to $1$. Since $\mathbf{P}$ and $\mathbf{P}^\top$ have the same eigenvalues, such an eigenvector exists. That it can be chosen with non-negative entries, so that it is a genuine distribution, is a theorem (Perron-Frobenius) that holds for every finite chain.

**Two states, by hand.** For $\mathbf{P} = \begin{pmatrix} 0.9 & 0.1 \\ 0.3 & 0.7 \end{pmatrix}$, the equation for the first component is $0.9\pi_1 + 0.3\pi_2 = \pi_1$, which gives $0.3\pi_2 = 0.1\pi_1$, so $\pi_1 = 3\pi_2$. With $\pi_1 + \pi_2 = 1$ we get $\boldsymbol{\pi} = (0.75, 0.25)$. In words: in equilibrium, the flow $1 \to 2$ ($0.75 \cdot 0.1$) equals the flow back ($0.25 \cdot 0.3$).

**Three states.** For the page-hopping chain the stationary distribution is $\boldsymbol{\pi} = (\tfrac16, \tfrac12, \tfrac13)$. Check the first component: $\tfrac16\cdot 0.1 + \tfrac12\cdot 0.1 + \tfrac13\cdot 0.3 = \tfrac{0.1 + 0.3 + 0.6}{6} = \tfrac16$ which matches. The second: $\tfrac{0.3 + 2.1 + 0.6}{6} = \tfrac12$, again unchanged. The third: $\tfrac{0.6 + 0.6 + 0.8}{6} = \tfrac13$, also unchanged. Over a long browsing session the reader spends half the time on articles.

```check
question: 'For the two-state chain with $\mathbf{P} = \begin{pmatrix} 0.9 & 0.1 \\ 0.3 & 0.7 \end{pmatrix}$, what is the stationary probability of state 1?'
answer: "0.75"
accept: [".75", "3/4", "75%"]
explanation: 'Balance the flows between the states: $\pi_1 \cdot 0.1 = \pi_2 \cdot 0.3$, so $\pi_1 = 3\pi_2$. With $\pi_1 + \pi_2 = 1$, $\pi_1 = 0.75$.'
```

## When does the chain settle?

A stationary distribution existing does not mean the chain approaches it. Two conditions together make it happen.

- **Irreducible**: from every state you can reach every other state, in some number of steps. If not, the chain can get stuck in part of the state space, and which equilibrium it finds depends on where it starts. (The identity matrix is the extreme case: every distribution is stationary.)
- **Aperiodic**: the chain does not cycle with a fixed period. The two-state swap $\begin{pmatrix} 0 & 1 \\ 1 & 0 \end{pmatrix}$ is irreducible, and $(0.5, 0.5)$ is stationary, but started at state 1 it alternates $(1, 0), (0, 1), (1, 0), \dots$ forever. Its eigenvalues are $1$ and $-1$, a tie in size, the same trouble power iteration has.

For a finite chain that is irreducible and aperiodic, the stationary distribution is unique, and $\boldsymbol{\pi}_t$ tends to it from any start. In terms of eigenvalues, $1$ is a simple eigenvalue and every other has size below $1$. This is power iteration in disguise: repeated multiplication by $\mathbf{P}^\top$ is dominated by the eigenvalue $1$.

The speed is set by the second-largest eigenvalue size, exactly as in the previous lesson. The page-hopping chain has eigenvalues $1$, $0.4$ and $-0.2$, so the distance to $\boldsymbol{\pi}$ shrinks by a factor $0.4$ per step. Starting at the home page, the distribution goes $(1, 0, 0) \to (0.1, 0.3, 0.6) \to (0.22, 0.42, 0.36) \to \dots$ and reaches $(0.1668, 0.4997, 0.3336)$ after $8$ steps, close to $(0.1667, 0.5, 0.3333)$. The number of steps to get close is called the **mixing time**, and a small gap between the top two eigenvalues means slow mixing.

```check
question: 'Why does the chain with $\mathbf{P} = \begin{pmatrix} 0 & 1 \\ 1 & 0 \end{pmatrix}$, started in state 1, never converge to its stationary distribution $(0.5, 0.5)$?'
choices:
  - 'It is not row-stochastic'
  - 'It has no stationary distribution'
  - 'It is periodic: it alternates between the states with period $2$'
  - 'It is not irreducible'
answer: 2
explanation: 'The matrix is row-stochastic, $(0.5, 0.5)$ is stationary, and each state reaches the other, so it is irreducible. But the chain is deterministic and alternates, so it is periodic, and $\boldsymbol{\pi}_t$ jumps between $(1, 0)$ and $(0, 1)$.'
```

## Random-walk ranking

Rank the nodes of a graph by letting a walker move along edges, choosing a neighbour uniformly each step. The transition probability is $P_{ij} = 1/\deg(i)$ when $i$ and $j$ are linked. On the four-node graph of the previous lesson (links $1$-$2$, $1$-$3$, $2$-$3$, $3$-$4$) the degrees are $2, 2, 3, 1$. The stationary distribution is $\pi_i = \deg(i)/8$, that is $(0.25, 0.25, 0.375, 0.125)$. Check node $1$, whose neighbours are $2$ (degree $2$) and $3$ (degree $3$): $0.25 \cdot \tfrac12 + 0.375 \cdot \tfrac13 = 0.125 + 0.125 = 0.25$, as required. The graph has a triangle, so the walk is aperiodic. Web-scale ranking adds an occasional random jump to keep the chain irreducible and aperiodic, then finds $\boldsymbol{\pi}$ with power iteration.

## Where this shows up in ML

- **Sampling (MCMC).** Markov chain Monte Carlo methods design a chain whose stationary distribution is the distribution you want samples from, then run it until it mixes.
- **Reinforcement learning.** The environment's state changes are a Markov chain once the policy is fixed, and the stationary distribution tells how often each state is visited in the long run.
- **Sequence models.** An $n$-gram language model treats the previous few tokens as the current state, with transition probabilities estimated from counts.
- **Graph methods.** Random-walk ranking and diffusion on graphs are built on the same matrix powers.

## Summary

- A Markov chain has a row-stochastic matrix $\mathbf{P}$ with $P_{ij} = \Pr(X_{t+1} = j \mid X_t = i)$, and $\mathbf{P}\mathbf{1} = \mathbf{1}$.
- Distributions evolve as $\boldsymbol{\pi}_{t+1}^\top = \boldsymbol{\pi}_t^\top\mathbf{P}$, and $(\mathbf{P}^t)_{ij}$ is the $t$-step transition probability.
- A stationary distribution satisfies $\boldsymbol{\pi}^\top\mathbf{P} = \boldsymbol{\pi}^\top$: a left eigenvector with eigenvalue $1$, scaled to add to $1$.
- If the chain is irreducible and aperiodic, it converges to the unique $\boldsymbol{\pi}$ from any start, at a rate set by the second-largest eigenvalue size.
