---
slug: orthonormal-bases
title: "Orthonormal bases and orthogonal matrices"
summary: "Use orthonormal bases, where coordinates are just dot products, and orthogonal matrices, which preserve lengths and angles. Recognise rotations and reflections as orthogonal matrices."
estimated_minutes: 15
prerequisites: [orthogonal-complements, change-of-basis]
labs: [matrix-transform-2d]
notation: [orthogonal-matrix, standard-basis-vector, rotation-matrix, unit-vector]
---

Finding the coordinates of a vector in a general basis means solving a linear system. In an orthonormal basis it means taking dot products. This lesson shows why, and then studies the matrices whose columns form such a basis. They are the well-behaved transformations: they move vectors around without stretching anything.

## Orthonormal sets

A set $\mathbf{q}_1, \dots, \mathbf{q}_k$ is **orthonormal** if its vectors are orthogonal to each other and each has length $1$:

$$\mathbf{q}_i \cdot \mathbf{q}_j = \begin{cases} 1 & i = j \\ 0 & i \neq j. \end{cases}$$

Any orthogonal set of non-zero vectors becomes orthonormal after dividing each vector by its length. The standard basis $\mathbf{e}_1, \dots, \mathbf{e}_n$ is the simplest example. A less obvious one in $\mathbb{R}^2$ is

$$\mathbf{q}_1 = (0.6,\ 0.8), \qquad \mathbf{q}_2 = (-0.8,\ 0.6).$$

Check: $\|\mathbf{q}_1\|^2 = 0.36 + 0.64 = 1$, $\|\mathbf{q}_2\|^2 = 0.64 + 0.36 = 1$ and $\mathbf{q}_1 \cdot \mathbf{q}_2 = -0.48 + 0.48 = 0$. By the previous lesson, $n$ orthonormal vectors in $\mathbb{R}^n$ are independent, hence a basis.

## Coordinates are dot products

Suppose $\mathbf{x} = c_1\mathbf{q}_1 + \cdots + c_n\mathbf{q}_n$ in an orthonormal basis. Dot both sides with $\mathbf{q}_j$. Every cross term vanishes and $\mathbf{q}_j \cdot \mathbf{q}_j = 1$, leaving $c_j = \mathbf{q}_j \cdot \mathbf{x}$. So

$$\mathbf{x} = (\mathbf{q}_1 \cdot \mathbf{x})\,\mathbf{q}_1 + \cdots + (\mathbf{q}_n \cdot \mathbf{x})\,\mathbf{q}_n.$$

For $\mathbf{x} = (2, 1)$ in the basis above, the coordinates are $\mathbf{q}_1 \cdot \mathbf{x} = 1.2 + 0.8 = 2$ and $\mathbf{q}_2 \cdot \mathbf{x} = -1.6 + 0.6 = -1$. Rebuild: $2\mathbf{q}_1 - \mathbf{q}_2 = (1.2 + 0.8,\ 1.6 - 0.6) = (2, 1)$. No system was solved. Compare this with the change-of-basis lesson, where the coordinates required $\mathbf{S}^{-1}$.

Each coefficient is also the length of a shadow: $\mathbf{q}_j \cdot \mathbf{x}$ is the signed length of the component of $\mathbf{x}$ along $\mathbf{q}_j$. The next lesson turns this idea into projection.

## Orthogonal matrices

Put the orthonormal vectors in the columns of a matrix $\mathbf{Q}$. The entry $(i, j)$ of $\mathbf{Q}^\top\mathbf{Q}$ is $\mathbf{q}_i \cdot \mathbf{q}_j$, so the orthonormality conditions say exactly

$$\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}.$$

When $\mathbf{Q}$ is square, this means $\mathbf{Q}^\top$ is a left inverse, hence the inverse: $\mathbf{Q}^{-1} = \mathbf{Q}^\top$, and also $\mathbf{Q}\mathbf{Q}^\top = \mathbf{I}$. Such a $\mathbf{Q}$ is called an **orthogonal matrix**. Inverting it costs nothing but a transpose, and the coordinate formula above reads $[\mathbf{x}]_\mathcal{Q} = \mathbf{Q}^\top\mathbf{x}$.

A rectangular $\mathbf{Q}$ with orthonormal columns still satisfies $\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}$, but $\mathbf{Q}\mathbf{Q}^\top$ is then not the identity. For instance, with $\mathbf{q}_1 = \tfrac13(1, 2, 2)$ and $\mathbf{q}_2 = \tfrac13(-2, -1, 2)$ as the columns of a $3 \times 2$ matrix, $\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}_2$, while $\mathbf{Q}\mathbf{Q}^\top$ is a $3 \times 3$ matrix of rank $2$ and cannot be $\mathbf{I}_3$. It turns out to be a projection, the subject of the next lesson. The word "orthogonal matrix" is reserved for the square case.

## What orthogonal matrices preserve

For any $\mathbf{x}, \mathbf{y}$,

$$(\mathbf{Q}\mathbf{x}) \cdot (\mathbf{Q}\mathbf{y}) = \mathbf{x}^\top\mathbf{Q}^\top\mathbf{Q}\mathbf{y} = \mathbf{x}^\top\mathbf{y}.$$

So dot products survive. Taking $\mathbf{y} = \mathbf{x}$ shows $\|\mathbf{Q}\mathbf{x}\| = \|\mathbf{x}\|$ (lengths survive), and since angles come from dot products and lengths, angles survive too. With the $\mathbf{Q} = \begin{pmatrix} 0.6 & -0.8 \\ 0.8 & 0.6 \end{pmatrix}$ built from the basis above and $\mathbf{x} = (2, 1)$:

$$\mathbf{Q}\mathbf{x} = (1.2 - 0.8,\ 1.6 + 0.6) = (0.4,\ 2.2), \qquad \|\mathbf{Q}\mathbf{x}\|^2 = 0.16 + 4.84 = 5 = \|\mathbf{x}\|^2.$$

The determinant is also constrained. From $\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}$ we get $\det(\mathbf{Q})^2 = 1$, so $\det\mathbf{Q} = \pm 1$. Products and inverses of orthogonal matrices are orthogonal, since $(\mathbf{Q}_1\mathbf{Q}_2)^\top(\mathbf{Q}_1\mathbf{Q}_2) = \mathbf{Q}_2^\top\mathbf{Q}_1^\top\mathbf{Q}_1\mathbf{Q}_2 = \mathbf{I}$.

## Rotations and reflections

In the plane every orthogonal matrix is one of two kinds.

- **Rotations,** $\det = +1$: the matrix $\begin{pmatrix} \cos\theta & -\sin\theta \\ \sin\theta & \cos\theta \end{pmatrix}$. The example above is a rotation with $\cos\theta = 0.6$, $\sin\theta = 0.8$, about $53°$ counter-clockwise.
- **Reflections,** $\det = -1$: for example $\begin{pmatrix} 0.6 & 0.8 \\ 0.8 & -0.6 \end{pmatrix}$. Its columns are orthonormal, and its determinant is $-0.36 - 0.64 = -1$. It flips the plane over a line through the origin and fixes the vectors on that line: $(2, 1)$ is sent to $(1.2 + 0.8,\ 1.6 - 0.6) = (2, 1)$.

Permutation matrices, which reorder coordinates, are orthogonal too; swapping two coordinates is a reflection.

Try it in the lab. Choose the presets "Rotate 90°" and "Reflect", and then type in $\begin{pmatrix} 0.6 & -0.8 \\ 0.8 & 0.6 \end{pmatrix}$. The grid turns or flips but the squares stay squares, and the readout keeps reporting a parallelogram of area 1.00, flipped over (negative orientation) for the reflection.

```lab
key: matrix-transform-2d
```

```check
question: 'Which of these matrices is orthogonal?'
choices:
  - '$\begin{pmatrix} 1 & 1 \\ 1 & -1 \end{pmatrix}$'
  - '$\begin{pmatrix} 0.6 & 0.8 \\ 0.8 & 0.6 \end{pmatrix}$'
  - '$\begin{pmatrix} 0 & 1 \\ -1 & 0 \end{pmatrix}$'
  - '$\begin{pmatrix} 1 & 2 \\ 0 & 1 \end{pmatrix}$'
answer: 2
explanation: 'The columns of the third matrix are $(0, -1)$ and $(1, 0)$: both have length $1$ and their dot product is $0$ (it is a rotation by $-90°$). In the first, the columns have length $\sqrt{2}$. In the second, the columns have length $1$ but dot product $0.96$. In the fourth, the columns $(1, 0)$ and $(2, 1)$ are neither orthogonal nor of unit length.'
```

```check
question: 'In the orthonormal basis $\mathbf{q}_1 = (0.6, 0.8)$, $\mathbf{q}_2 = (-0.8, 0.6)$, what are the coordinates of $\mathbf{x} = (7, 1)$?'
choices:
  - '$(5, -5)$'
  - '$(5, 5)$'
  - '$(7, 1)$'
  - '$(-5, 5)$'
answer: 0
explanation: 'Coordinates are dot products with the basis vectors: $\mathbf{q}_1 \cdot \mathbf{x} = 4.2 + 0.8 = 5$ and $\mathbf{q}_2 \cdot \mathbf{x} = -5.6 + 0.6 = -5$. Check: $5\mathbf{q}_1 - 5\mathbf{q}_2 = (3 + 4,\ 4 - 3) = (7, 1)$.'
```

```check
question: 'What can the determinant of a square orthogonal matrix be?'
choices:
  - 'Only $+1$.'
  - 'Only $-1$.'
  - 'Either $+1$ or $-1$.'
  - 'Any real number, since orthogonal matrices can have any scale.'
answer: 2
explanation: '$\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}$ gives $\det(\mathbf{Q})^2 = 1$, so the determinant is $\pm 1$. Both signs occur: $\mathbf{I}$ has determinant $+1$, a reflection has $-1$. A scale factor other than $1$ would stretch lengths, which orthogonal matrices never do.'
```

## Where this shows up in ML

- **Orthogonal initialisation.** A random Gaussian weight matrix tends to stretch or shrink vectors, and across many layers the stretching compounds into exploding or vanishing signals. Initialising a square weight matrix as an orthogonal matrix (often by the QR factorisation of a random matrix, two lessons from now) makes the linear part of each layer preserve lengths exactly.
- **Rotations as features.** Rotary position embeddings in transformers rotate pairs of coordinates of the query and key vectors by position-dependent angles. Because rotations preserve dot products, the content similarity is unaffected apart from the controlled position effect.
- **Stable computation.** Multiplying by an orthogonal matrix does not amplify rounding errors, which is why numerical algorithms prefer to build on them.

## Summary

- An orthonormal basis has unit-length, mutually orthogonal vectors; coordinates are the dot products $c_j = \mathbf{q}_j \cdot \mathbf{x}$.
- $\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}$ characterises orthonormal columns; a square such $\mathbf{Q}$ has $\mathbf{Q}^{-1} = \mathbf{Q}^\top$.
- Orthogonal matrices preserve dot products, lengths and angles, and have determinant $\pm 1$. In the plane they are rotations ($+1$) and reflections ($-1$).
