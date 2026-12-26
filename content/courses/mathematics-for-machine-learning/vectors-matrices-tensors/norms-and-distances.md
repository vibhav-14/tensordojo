---
slug: norms-and-distances
title: "Measuring length and distance"
summary: "Compute the L1, L2, L-infinity and general Lp norms, turn them into distances, normalise a vector to unit length, and see why the choice of norm changes geometry, sparsity and robustness."
estimated_minutes: 20
prerequisites: [vectors]
labs: [vector-playground]
notation: [norm-l1, norm-l2, norm-linf, norm-lp, distance, unit-vector]
---

How long is a vector? How far apart are two data points? Nearest-neighbour search, clustering, regularisation and loss functions all start from the same tool: a **norm**, a function that assigns a length to a vector. There is more than one sensible way to do it, and the choice matters.

## What a norm must satisfy

A norm is a function $\|\cdot\|$ that takes a vector $\mathbf{x}$ and returns a real number, and it must obey three rules:

1. **Non-negative, and zero only at zero.** $\|\mathbf{x}\| \ge 0$, and $\|\mathbf{x}\| = 0$ only when $\mathbf{x} = \mathbf{0}$.
2. **Scaling.** $\|\alpha\mathbf{x}\| = |\alpha|\,\|\mathbf{x}\|$. Doubling an arrow doubles its length, and flipping it does not change its length.
3. **Triangle inequality.** $\|\mathbf{x} + \mathbf{y}\| \le \|\mathbf{x}\| + \|\mathbf{y}\|$. Walking along $\mathbf{x}$ then $\mathbf{y}$ is never shorter than the direct trip.

Any function that obeys all three is a norm. Three of them do almost all the work.

## The three workhorse norms

For $\mathbf{x} = (x_1, \dots, x_n)$:

$$\|\mathbf{x}\|_1 = \sum_{i=1}^{n} |x_i| \qquad \|\mathbf{x}\|_2 = \sqrt{\sum_{i=1}^{n} x_i^2} \qquad \|\mathbf{x}\|_\infty = \max_i |x_i|$$

- The **$L_1$ norm** (Manhattan norm) adds up the absolute values: the distance a taxi drives on a street grid.
- The **$L_2$ norm** (Euclidean norm) is the straight-line length, Pythagoras extended to $n$ dimensions. When no subscript is written, $\|\mathbf{x}\|$ usually means this one.
- The **$L_\infty$ norm** (max norm) is the largest absolute component.

### Worked example

Take $\mathbf{x} = (3, -4)$.

$$\|\mathbf{x}\|_1 = 3 + 4 = 7 \qquad \|\mathbf{x}\|_2 = \sqrt{9 + 16} = 5 \qquad \|\mathbf{x}\|_\infty = \max(3, 4) = 4$$

The absolute values matter: without them the $L_1$ sum would be $3 + (-4) = -1$, which cannot be a length. Notice the ordering $\|\mathbf{x}\|_\infty \le \|\mathbf{x}\|_2 \le \|\mathbf{x}\|_1$. It holds for every vector, because the largest component is at most the Euclidean length, which is at most the sum of all absolute components.

```check
question: 'What is $\|\mathbf{x}\|_1$ for $\mathbf{x} = (-2, 5, -1)$?'
answer: "8"
accept: ["8.0"]
explanation: 'Add the absolute values: $2 + 5 + 1 = 8$. The signed sum $-2 + 5 - 1 = 2$ is not a norm, and $5$ is the $L_\infty$ norm.'
```

## The general $L_p$ norm

All three belong to one family. For $p \ge 1$,

$$\|\mathbf{x}\|_p = \left( \sum_{i=1}^{n} |x_i|^p \right)^{1/p}$$

Setting $p = 1$ and $p = 2$ gives the first two norms. As $p$ grows, the largest component dominates the sum more and more, and in the limit the norm becomes the max, which is why that one is written $L_\infty$. For $p < 1$ the formula still produces numbers, but the triangle inequality fails, so it is not a norm.

## Unit balls

The **unit ball** of a norm is the set of vectors of length at most $1$. Its boundary shows what the norm considers "equally long". In the plane:

- for $L_2$ it is a circle, $x_1^2 + x_2^2 = 1$;
- for $L_1$ it is a diamond with corners at $(\pm 1, 0)$ and $(0, \pm 1)$;
- for $L_\infty$ it is a square with corners at $(\pm 1, \pm 1)$.

The point $(1, 1)$ shows the difference: its $L_\infty$ length is $1$ (on the square), its $L_2$ length is $\sqrt{2} \approx 1.41$ and its $L_1$ length is $2$. The same arrow is short or long depending on the ruler you hold against it.

Try it in the lab: pick **Norms of u** and set $\mathbf{u} = (1, 1)$. The diamond, circle and square drawn through $\mathbf{u}$ have sizes $2$, $1.41$ and $1$, its three lengths. Drag $\mathbf{u}$ onto an axis and the three agree.

```lab
key: vector-playground
```

```check
question: 'In the plane, the set of points with $\|\mathbf{x}\|_1 = 1$ is shaped like...'
choices:
  - 'a circle'
  - 'a diamond with corners on the axes'
  - 'a square with sides parallel to the axes'
  - 'a single point'
answer: 1
explanation: 'The equation is $|x_1| + |x_2| = 1$. It passes through $(1, 0)$, $(0, 1)$, $(-1, 0)$ and $(0, -1)$ and is made of straight segments between them: a diamond. The circle belongs to $L_2$ and the axis-parallel square to $L_\infty$.'
```

## Unit vectors and normalisation

A **unit vector** has norm $1$. Any non-zero vector can be turned into one by dividing by its length:

$$\hat{\mathbf{x}} = \frac{\mathbf{x}}{\|\mathbf{x}\|_2}$$

The hat is conventional for "the unit vector in the direction of $\mathbf{x}$". For $\mathbf{x} = (6, 8)$ the norm is $\sqrt{36 + 64} = 10$, so $\hat{\mathbf{x}} = (0.6, 0.8)$, and indeed $\sqrt{0.36 + 0.64} = 1$. Normalising throws away the length and keeps the direction, which is exactly what you want when only direction carries meaning, as with many embeddings.

The zero vector has no direction, so $\mathbf{0} / \|\mathbf{0}\|$ is $0/0$. Real code must decide what to do, usually return zeros. The cosine-similarity practice problem requires exactly that and forbids adding a small constant, because it would distort very small vectors.

## Distance

A norm gives a distance for free. The distance between $\mathbf{x}$ and $\mathbf{y}$ is the length of their difference:

$$d(\mathbf{x}, \mathbf{y}) = \|\mathbf{x} - \mathbf{y}\|$$

Take $\mathbf{x} = (1, 2, 3)$ and $\mathbf{y} = (4, 6, 3)$. The difference is $(-3, -4, 0)$, so $d_2 = 5$, $d_1 = 7$ and $d_\infty = 4$. A distance is symmetric, $d(\mathbf{x}, \mathbf{y}) = d(\mathbf{y}, \mathbf{x})$, because $\|-\mathbf{v}\| = \|\mathbf{v}\|$. It is zero only between identical points.

The choice changes who your nearest neighbour is. Euclidean distance rewards points that are close in every coordinate. Manhattan distance is less swayed by one large coordinate gap, so it is often preferred when a single noisy feature should not dominate. Max distance asks only for the worst coordinate.

## Norms in machine learning

**Squared norms.** Loss functions often use $\|\mathbf{x}\|_2^2 = \sum_i x_i^2$ rather than the norm itself. The square has no square root, so it is smooth everywhere, including at $\mathbf{0}$, and its gradient is simply $2\mathbf{x}$ (you will derive this in Module 9). It is not itself a norm, since $\|2\mathbf{x}\|_2^2 = 4\,\|\mathbf{x}\|_2^2$ breaks the scaling rule. Mean squared error is the squared $L_2$ distance between predictions and targets, divided by $n$.

**Regularisation.** Adding $\lambda \|\mathbf{w}\|_2^2$ to a loss (ridge, or weight decay) pushes weights towards zero. Adding $\lambda \|\mathbf{w}\|_1$ (lasso) does so too, but tends to drive many weights exactly to zero. One way to see why: shrinking a weight $w$ by a small step $\delta$ lowers the $L_1$ penalty by about $\lambda\delta$ no matter how small $w$ already is, while the $L_2^2$ penalty drops by about $2\lambda w\delta$, which vanishes as $w$ approaches zero. A constant pull reaches zero; a weakening pull does not. Vectors with many exact zeros are called **sparse**.

**Robustness.** An $L_2$-based loss squares large errors, so one wild outlier can dominate the fit. An $L_1$-based loss grows only linearly and is far less sensitive.

```python
import numpy as np

x = np.array([3.0, -4.0])
print(np.linalg.norm(x, 1), np.linalg.norm(x), np.linalg.norm(x, np.inf))  # 7.0 5.0 4.0
print(x / np.linalg.norm(x))                                               # [ 0.6 -0.8]
```

```check
question: 'Which statement about $\|\mathbf{x}\|_2^2$ is true?'
choices:
  - 'It is a norm, because it is never negative.'
  - 'It is not a norm, because doubling the vector multiplies it by 4, not 2.'
  - 'It is not a norm, because it can be zero for a non-zero vector.'
  - 'It equals $\|\mathbf{x}\|_1$ for every vector.'
answer: 1
explanation: 'The scaling rule requires $\|2\mathbf{x}\| = 2\|\mathbf{x}\|$, but squaring gives $\|2\mathbf{x}\|_2^2 = 4\|\mathbf{x}\|_2^2$. It is zero only at $\mathbf{0}$, and it differs from $\|\mathbf{x}\|_1$ in general: for $(3, -4)$ they are $25$ and $7$.'
```
