---
slug: dot-product
title: "The dot product and cosine similarity"
summary: "Compute dot products from components, read them geometrically through angles and projections, and use cosine similarity to compare embeddings, including its edge cases."
estimated_minutes: 20
prerequisites: [norms-and-distances]
problems: [cosine-similarity-matrix]
labs: [vector-playground]
notation: [dot-product, inner-product, orthogonal, cosine-angle]
---

The dot product is the most used operation in machine learning. A neuron's pre-activation is one, an attention score is one, and a search engine for embeddings is a pile of them. It turns two vectors into a single number that measures how much they point the same way.

## The algebraic definition

For two vectors of the same dimension,

$$\mathbf{u} \cdot \mathbf{v} = \sum_{i=1}^{n} u_i v_i = u_1 v_1 + u_2 v_2 + \cdots + u_n v_n$$

Multiply matching components, then add. The result is a scalar, not a vector. Other books write it $\langle \mathbf{u}, \mathbf{v} \rangle$ (the **inner product** notation), and a later lesson will show the form $\mathbf{u}^\top \mathbf{v}$ that matrix code prefers. All three mean the same number for the vectors in this module.

### Worked example

$$\begin{bmatrix} 1 \\ 2 \\ 3 \end{bmatrix} \cdot \begin{bmatrix} 4 \\ -5 \\ 6 \end{bmatrix} = 1 \cdot 4 + 2 \cdot (-5) + 3 \cdot 6 = 4 - 10 + 18 = 12$$

The dot product is symmetric, $\mathbf{u} \cdot \mathbf{v} = \mathbf{v} \cdot \mathbf{u}$, and it distributes over sums, $\mathbf{u} \cdot (\mathbf{v} + \mathbf{w}) = \mathbf{u} \cdot \mathbf{v} + \mathbf{u} \cdot \mathbf{w}$, and over scalars, $(\alpha\mathbf{u}) \cdot \mathbf{v} = \alpha(\mathbf{u} \cdot \mathbf{v})$. A vector dotted with itself gives its squared length: $\mathbf{u} \cdot \mathbf{u} = \|\mathbf{u}\|_2^2$.

```check
question: 'What is $\begin{bmatrix} 2 \\ -1 \\ 3 \end{bmatrix} \cdot \begin{bmatrix} 1 \\ 4 \\ 0 \end{bmatrix}$?'
answer: "-2"
accept: ["-2.0"]
explanation: 'Multiply matching components and add: $2 \cdot 1 + (-1) \cdot 4 + 3 \cdot 0 = 2 - 4 + 0 = -2$. The third pair contributes nothing because one of its components is zero.'
```

In a linear model the prediction is $\hat{y} = \mathbf{w} \cdot \mathbf{x} + b$: each feature is weighted by its coefficient and the results are added. Learning is the search for a good $\mathbf{w}$.

## The geometric meaning

The same number has a second formula. If $\theta$ is the angle between the two arrows when you place their tails together,

$$\mathbf{u} \cdot \mathbf{v} = \|\mathbf{u}\|\,\|\mathbf{v}\|\cos\theta$$

In two and three dimensions the two formulas agree, which follows from the law of cosines. In higher dimensions there is no picture to measure an angle on, so the same formula is used to *define* the angle $\theta$ between two vectors. Either way it lets you read the sign of the dot product as a statement about direction:

- positive when the angle is below $90^\circ$ (the arrows lean the same way),
- zero when the angle is exactly $90^\circ$,
- negative when the angle is above $90^\circ$ (they lean opposite ways).

Take $\mathbf{u} = (1, 0)$ and $\mathbf{v} = (1, 1)$. Then $\mathbf{u} \cdot \mathbf{v} = 1$, $\|\mathbf{u}\| = 1$ and $\|\mathbf{v}\| = \sqrt{2}$, so $\cos\theta = 1/\sqrt{2}$ and $\theta = 45^\circ$. That is right: $\mathbf{v}$ lies halfway between the two axes.

Try it in the lab: drag $\mathbf{v}$ around $\mathbf{u}$ and watch the sign of $\mathbf{u} \cdot \mathbf{v}$ follow the angle, passing through $0$ exactly at $90^\circ$. The readout multiplies out $\|\mathbf{u}\|\,\|\mathbf{v}\|\cos\theta$ so you can check it against the components.

```lab
key: vector-playground
```

### Orthogonality

Two vectors are **orthogonal**, written $\mathbf{u} \perp \mathbf{v}$, when $\mathbf{u} \cdot \mathbf{v} = 0$. For non-zero vectors this means a right angle. For example $(2, 1) \cdot (-1, 2) = -2 + 2 = 0$. The zero vector is orthogonal to everything, since every product in the sum is zero. Orthogonal directions carry independent information, and later modules lean on that idea heavily.

```check
question: 'For which value of $k$ is $(k, 2)$ orthogonal to $(3, -6)$?'
answer: "4"
accept: ["4.0", "k=4", "k = 4"]
explanation: 'We need $3k + 2 \cdot (-6) = 3k - 12 = 0$, so $k = 4$. Check: $(4, 2) \cdot (3, -6) = 12 - 12 = 0$.'
```

## The Cauchy-Schwarz inequality

In every dimension, with no appeal to angles, one can prove that

$$|\mathbf{u} \cdot \mathbf{v}| \le \|\mathbf{u}\|\,\|\mathbf{v}\|$$

This is the **Cauchy-Schwarz inequality**. Equality holds exactly when one vector is a scalar multiple of the other, that is, when they lie on the same line. It is what makes the definition of the angle legitimate: dividing by $\|\mathbf{u}\|\,\|\mathbf{v}\|$ always lands in $[-1, 1]$, so a $\theta$ with that cosine exists. It also guarantees that the next quantity stays in a fixed range.

## Cosine similarity

The raw dot product grows with the lengths of the vectors, so it mixes two things: direction and magnitude. To keep only direction, divide the lengths out:

$$\cos\theta = \frac{\mathbf{u} \cdot \mathbf{v}}{\|\mathbf{u}\|\,\|\mathbf{v}\|}$$

This is the **cosine similarity**. By Cauchy-Schwarz it always lies in $[-1, 1]$: $1$ for the same direction, $0$ for orthogonal vectors and $-1$ for opposite directions. Scaling either vector by a positive number leaves it unchanged, so $(1, 2, 2)$ and $(10, 20, 20)$ have similarity $1$.

### Worked example

For $\mathbf{a} = (1, 2, 2)$ and $\mathbf{b} = (2, 1, 2)$: $\mathbf{a} \cdot \mathbf{b} = 2 + 2 + 4 = 8$, and $\|\mathbf{a}\| = \|\mathbf{b}\| = \sqrt{1 + 4 + 4} = 3$. So the cosine similarity is $8/9 \approx 0.89$, close to $1$: the two vectors point in similar directions.

An equivalent way to compute it is to normalise first. If $\hat{\mathbf{a}}$ and $\hat{\mathbf{b}}$ are the unit vectors, the cosine similarity is just $\hat{\mathbf{a}} \cdot \hat{\mathbf{b}}$. Doing this for every pair of rows of two matrices at once is how retrieval systems score a query against millions of stored embeddings.

**Edge cases.** If either vector is $\mathbf{0}$ the denominator is zero and the cosine is undefined; implementations pick a convention, commonly $0$, and the linked practice problem asks for exactly that. Cosine similarity also ignores length on purpose, so a short and a long vector with the same direction look identical. When length carries information (a document's word count, a confident activation), keep the raw dot product or use a distance.

```check
question: 'The cosine similarity of $(2, 0)$ and $(-3, 0)$ is...'
choices:
  - '$-1$'
  - '$0$'
  - '$1$'
  - '$-6$'
answer: 0
explanation: 'Both vectors lie on the horizontal axis and point in opposite directions, so the angle is $180^\circ$ and the cosine is $-1$. Directly: the dot product is $-6$ and the lengths are $2$ and $3$, giving $-6/6 = -1$. The value $-6$ is the raw dot product, not a similarity.'
```

## Projections

The dot product also answers "how much of $\mathbf{a}$ lies along $\mathbf{b}$?" The **scalar projection** of $\mathbf{a}$ onto $\mathbf{b}$ is

$$\operatorname{comp}_{\mathbf{b}}\,\mathbf{a} = \frac{\mathbf{a} \cdot \mathbf{b}}{\|\mathbf{b}\|} = \|\mathbf{a}\| \cos\theta$$

It is the signed length of the shadow of $\mathbf{a}$ on the line through $\mathbf{b}$. Multiplying by the unit vector $\hat{\mathbf{b}}$ turns it into the **vector projection**, the shadow itself.

For $\mathbf{a} = (1, 3)$ and $\mathbf{b} = (3, 4)$: $\mathbf{a} \cdot \mathbf{b} = 15$ and $\|\mathbf{b}\| = 5$, so the scalar projection is $3$. The shadow is $3 \cdot \hat{\mathbf{b}} = 3 \cdot (0.6, 0.8) = (1.8, 2.4)$. What is left, $\mathbf{a} - (1.8, 2.4) = (-0.8, 0.6)$, is orthogonal to $\mathbf{b}$: $-0.8 \cdot 3 + 0.6 \cdot 4 = 0$. Splitting a vector into a part along a direction and a part across it is the idea behind least squares, covered in Module 5.

## Dot products in models

An **attention score** between a query $\mathbf{q}$ and a key $\mathbf{k}$ is their dot product, divided by $\sqrt{d}$ so that the scores do not grow with the dimension. A **neuron** computes $\mathbf{w} \cdot \mathbf{x} + b$ and passes it through an activation. A **retrieval** index ranks documents by the dot product or the cosine similarity of their embeddings with the query's. In all three the dot product is an unnormalised similarity: large and positive when the vectors agree, near zero when unrelated, negative when opposed.

```python
import numpy as np

a = np.array([1.0, 2.0, 2.0])
b = np.array([2.0, 1.0, 2.0])
cos = a @ b / (np.linalg.norm(a) * np.linalg.norm(b))
print(a @ b, cos)   # 8.0 0.8888888888888888
```
