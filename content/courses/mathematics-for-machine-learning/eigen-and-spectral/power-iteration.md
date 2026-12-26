---
slug: power-iteration
title: "Finding eigenvectors numerically"
summary: "Implement power iteration to find the dominant eigenvector, explain why it converges at the rate of the ratio of the two largest eigenvalues, and see it at work in ranking and in estimating a matrix's spectral norm."
estimated_minutes: 20
prerequisites: [diagonalisation]
labs: [eigen-direction-finder]
notation: [power-iteration-step]
---

Solving the characteristic polynomial is hopeless for a matrix with thousands of rows, and often you only want one eigenvector anyway: the direction of greatest variance, or the most important node of a network. **Power iteration** finds it with nothing more than repeated matrix-vector products.

## The idea

Take any starting vector $\mathbf{v}_0$ and keep multiplying by $\mathbf{A}$, rescaling to length $1$ each time so the numbers neither explode nor vanish:

$$\mathbf{v}_{k+1} = \frac{\mathbf{A}\mathbf{v}_k}{\|\mathbf{A}\mathbf{v}_k\|}$$

Why does this land on an eigenvector? Suppose $\mathbf{A}$ is diagonalisable with eigenvectors $\mathbf{s}_1, \dots, \mathbf{s}_n$ and eigenvalues ordered by size, $|\lambda_1| > |\lambda_2| \ge \dots \ge |\lambda_n|$. Write the start as $\mathbf{v}_0 = c_1\mathbf{s}_1 + \cdots + c_n\mathbf{s}_n$ with $c_1 \neq 0$. Each multiplication scales the $i$-th piece by $\lambda_i$, so after $k$ steps the unnormalised vector is

$$\mathbf{A}^k\mathbf{v}_0 = \lambda_1^k\left(c_1\mathbf{s}_1 + c_2\left(\frac{\lambda_2}{\lambda_1}\right)^k\mathbf{s}_2 + \cdots + c_n\left(\frac{\lambda_n}{\lambda_1}\right)^k\mathbf{s}_n\right)$$

Every ratio $|\lambda_i/\lambda_1|$ is below $1$, so every term after the first dies out and the direction tends to $\mathbf{s}_1$. Normalising each step only removes the factor $\lambda_1^k$ from the length. It does not change the direction.

Once $\mathbf{v}_k$ is close to $\mathbf{s}_1$, the eigenvalue can be read off in two ways: the length $\|\mathbf{A}\mathbf{v}_k\|$ tends to $|\lambda_1|$, and the Rayleigh quotient $\mathbf{v}_k^\top\mathbf{A}\mathbf{v}_k$ (for unit $\mathbf{v}_k$) tends to $\lambda_1$.

```python
import numpy as np

def power_iteration(A, num_steps=100):
    v = np.random.default_rng(0).normal(size=A.shape[0])
    v /= np.linalg.norm(v)
    for _ in range(num_steps):
        v = A @ v
        v /= np.linalg.norm(v)
    return v @ A @ v, v
```

A random start has a non-zero $c_1$ with probability one, which is why the code does not use a hand-picked vector.

## A worked run

Take $\mathbf{A} = \begin{pmatrix} 2 & 1 \\ 2 & 3 \end{pmatrix}$ with eigenvalues $4$ and $1$ and start at $\mathbf{v}_0 = (1, 0)$. The first step: $\mathbf{A}\mathbf{v}_0 = (2, 2)$, of length $\sqrt8 \approx 2.83$, so $\mathbf{v}_1 = (0.707, 0.707)$. The second: $\mathbf{A}\mathbf{v}_1 = (2.12, 3.54)$, of length $4.12$, so $\mathbf{v}_2 \approx (0.514, 0.857)$. Continuing:

| $k$ | $\mathbf{v}_k$ | $\mathbf{v}_k^\top\mathbf{A}\mathbf{v}_k$ |
|---|---|---|
| 1 | $(0.707, 0.707)$ | $4.000$ |
| 2 | $(0.514, 0.857)$ | $4.059$ |
| 3 | $(0.464, 0.886)$ | $4.018$ |
| 4 | $(0.451, 0.892)$ | $4.005$ |
| 5 | $(0.448, 0.894)$ | $4.001$ |
| 6 | $(0.4475, 0.8943)$ | $4.0003$ |

The vector heads to $(1, 2)/\sqrt5 = (0.4472, 0.8944)$, the eigenvector for $\lambda_1 = 4$ from the earlier lessons, and the estimate heads to $4$. (The first estimate is exactly $4$ by coincidence.)

The lab opens with this matrix and this start. Press **Replace x by A x, rescaled** and check the table row by row: $\mathbf{x} \cdot \mathbf{A}\mathbf{x}$ is the estimate in the last column. The lab rounds the vector to two decimals, so from row 5 on only the estimate shows the progress. Then pick **Rotation** and keep pressing. The vector circles and never settles, one of the failures described below.

```lab
key: eigen-direction-finder
```

## How fast?

Compare the error terms above. The weakest competitor is the second term, whose size shrinks by the factor $|\lambda_2/\lambda_1|$ every step. Here that is $1/4 = 0.25$, and the table's estimate error drops by roughly that factor per step ($0.059$, $0.018$, $0.0046$, $0.0012$, ...). So:

- the error after $k$ steps is proportional to $|\lambda_2/\lambda_1|^k$;
- a ratio $0.25$ needs about $10$ steps to cut the error by a factor $10^6$, since $0.25^{10} \approx 10^{-6}$;
- a ratio $0.9$ needs about $131$ steps for the same, and a ratio $0.99$ about $1400$.

When the two top eigenvalues are close in size, power iteration crawls. For a symmetric matrix the Rayleigh quotient is more accurate than the vector: its error shrinks like the square of the ratio per step.

## When it fails

- **No component on $\mathbf{s}_1$.** If $c_1 = 0$ exactly, the iteration converges to the next eigenvector. Rounding errors usually bring $c_1$ back in practice, and a random start avoids the problem.
- **A tie for the top.** Eigenvalues $3$ and $-3$ have equal size, so neither term dies and the iterates alternate between two directions. A complex conjugate pair of top eigenvalues makes the vector circle forever.
- **Negative dominant eigenvalue.** If $\lambda_1 < 0$ the direction converges, but the vector flips sign at each step.

```check
question: 'A matrix has eigenvalues $3$ and $-3$ (and a smaller one). What does power iteration do?'
choices:
  - 'It converges to the eigenvector for $3$, since $3 > -3$'
  - 'It converges to the eigenvector for $-3$'
  - 'It does not settle: the two components keep equal weight and the vector alternates'
  - 'It converges after one step'
answer: 2
explanation: 'The method needs $|\lambda_1| > |\lambda_2|$. Here $|3| = |-3|$, so the ratio is $-1$ and the second component never shrinks relative to the first; the iterates alternate rather than converge (unless the start lies exactly on one eigenvector).'
```

```check
question: 'The two largest eigenvalues of a matrix have sizes in the ratio $|\lambda_2/\lambda_1| = 0.1$. By what factor does the error shrink after $3$ steps?'
answer: "0.001"
accept: ["1/1000", "1e-3", "10^-3", ".001", "1000"]
explanation: 'Each step multiplies the error by $0.1$, so after $3$ steps by $0.1^3 = 0.001$, a factor of $1000$.'
```

## Finding more than one: deflation

For a symmetric matrix with unit top eigenvector $\mathbf{q}_1$, the matrix $\mathbf{A} - \lambda_1\mathbf{q}_1\mathbf{q}_1^\top$ has the same eigenvectors, with $\lambda_1$ replaced by $0$ (recall the sum of rank-one pieces from the spectral theorem). Running power iteration again on it finds the second eigenpair. This is **deflation**. Errors accumulate as you go down the list, so in practice libraries find several eigenvectors together with more careful block methods. Power iteration itself is the simplest representative of that family.

## Where it earns its keep

**Ranking nodes.** In a network, say a node's score is proportional to the sum of the scores of its neighbours. Written with the adjacency matrix $\mathbf{A}$ (entry $1$ if two nodes are linked), scores $\mathbf{s}$ satisfy $\mathbf{A}\mathbf{s} = \lambda\mathbf{s}$, so the scores are an eigenvector. For the four-node graph with links $1$-$2$, $1$-$3$, $2$-$3$ and $3$-$4$,

$$\mathbf{A} = \begin{pmatrix} 0 & 1 & 1 & 0 \\ 1 & 0 & 1 & 0 \\ 1 & 1 & 0 & 1 \\ 0 & 0 & 1 & 0 \end{pmatrix}$$

starting from all ones, power iteration settles near $(0.52, 0.52, 0.61, 0.28)$, with eigenvalue about $2.17$. Node $3$ scores highest (it has three neighbours), nodes $1$ and $2$ tie, and the dangling node $4$ is last. Matrices from web-scale graphs are huge and sparse, and the method needs only matrix-vector products, so it scales where full decompositions cannot. The Markov-chain lesson uses the same idea.

**Spectral norm.** The spectral norm of a weight matrix $\mathbf{W}$ is the largest factor by which it can stretch a vector, $\max\|\mathbf{W}\mathbf{x}\|/\|\mathbf{x}\|$. Since $\|\mathbf{W}\mathbf{x}\|^2 = \mathbf{x}^\top\mathbf{W}^\top\mathbf{W}\mathbf{x}$ is a Rayleigh quotient times $\|\mathbf{x}\|^2$, the norm equals $\sqrt{\lambda_{\max}(\mathbf{W}^\top\mathbf{W})}$. For $\mathbf{W}$ with rows $(3, 1)$, $(0, 2)$, $(1, 1)$ we get $\mathbf{W}^\top\mathbf{W} = \begin{pmatrix} 10 & 4 \\ 4 & 6 \end{pmatrix}$, power iteration gives $\lambda_{\max} \approx 12.47$ in a few steps, and the spectral norm is $\sqrt{12.47} \approx 3.53$. Spectral normalisation in neural networks divides a layer's weights by such an estimate, kept up to date with one or a few power-iteration steps per training step, to limit how much the layer can amplify its input.

```check
question: 'A matrix $\mathbf{W}$ has $\mathbf{W}^\top\mathbf{W}$ with eigenvalues $16$ and $4$. What is the spectral norm of $\mathbf{W}$?'
answer: "4"
accept: ["4.0"]
explanation: 'The spectral norm is the square root of the largest eigenvalue of $\mathbf{W}^\top\mathbf{W}$: $\sqrt{16} = 4$. The value $16$ is the largest squared stretch of a unit vector, not the stretch itself.'
```

## Summary

- Power iteration repeats $\mathbf{v} \leftarrow \mathbf{A}\mathbf{v}/\|\mathbf{A}\mathbf{v}\|$ and converges to the dominant eigenvector when $|\lambda_1| > |\lambda_2|$ and the start has a component along it.
- The error shrinks like $|\lambda_2/\lambda_1|^k$, so close top eigenvalues mean slow convergence.
- The eigenvalue is estimated by $\|\mathbf{A}\mathbf{v}\|$ or the Rayleigh quotient.
- Only matrix-vector products are needed, which suits huge sparse matrices such as link graphs.
- Applying it to $\mathbf{W}^\top\mathbf{W}$ estimates the spectral norm of $\mathbf{W}$.
