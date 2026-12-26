---
slug: svd-geometry
title: "The SVD as rotate, stretch, rotate"
summary: "Describe any matrix as a rotation or reflection, an axis-aligned stretch and another rotation or reflection, and read the singular values as the lengths of the axes of the ellipse that the unit circle becomes."
estimated_minutes: 20
prerequisites: [linear-transformations, transpose-and-symmetry, determinants, spectral-theorem]
labs: [svd-stretch]
notation: [svd, singular-value, diagonal-matrix, determinant]
readings:
  - kind: book
    title: "Mathematics for Machine Learning"
    authors: ["Marc Peter Deisenroth", "A. Aldo Faisal", "Cheng Soon Ong"]
    year: 2020
    where: "Section 4.5, Singular Value Decomposition"
    url: "https://mml-book.com"
    level: intro
    why: "Derives the SVD and illustrates it geometrically as rotations and a stretch."
---

A matrix can look like an arbitrary table of numbers, yet as a map it does something simple. Feed it every unit-length input and the outputs trace out an ellipse (or its higher-dimensional cousin). The **singular value decomposition**, or SVD, says exactly which ellipse and which inputs land where. It works for every real matrix, square or not, invertible or not, which is why it is the workhorse of numerical linear algebra and shows up all over machine learning.

## Two ingredients

**Orthogonal matrices.** A square matrix $\mathbf{Q}$ is *orthogonal* when its columns are unit vectors that are perpendicular to each other. Equivalently $\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}$. Such a matrix preserves lengths, because

$$\|\mathbf{Q}\mathbf{x}\|^2 = (\mathbf{Q}\mathbf{x})^\top(\mathbf{Q}\mathbf{x}) = \mathbf{x}^\top\mathbf{Q}^\top\mathbf{Q}\mathbf{x} = \mathbf{x}^\top\mathbf{x} = \|\mathbf{x}\|^2$$

and it preserves angles too. In the plane the orthogonal matrices are exactly the rotations and the reflections. They move things around without stretching them, so they cannot change the shape of anything.

**Diagonal stretches.** A diagonal matrix with non-negative entries $\sigma_1, \sigma_2, \dots$ multiplies the first coordinate by $\sigma_1$, the second by $\sigma_2$, and so on. It turns a circle into an axis-aligned ellipse and stretches nothing else.

## The decomposition

Every $m \times n$ matrix $\mathbf{A}$ can be written as (the next lesson shows why such a factorisation always exists)

$$\mathbf{A} = \mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top$$

where

- $\mathbf{V}$ is an $n \times n$ orthogonal matrix, whose columns $\mathbf{v}_1, \dots, \mathbf{v}_n$ are the **right singular vectors**;
- $\mathbf{U}$ is an $m \times m$ orthogonal matrix, whose columns $\mathbf{u}_1, \dots, \mathbf{u}_m$ are the **left singular vectors**;
- $\boldsymbol{\Sigma}$ is an $m \times n$ matrix that is zero everywhere except on its main diagonal, where the **singular values** $\sigma_1 \ge \sigma_2 \ge \dots \ge 0$ sit, largest first.

Read the product from right to left, the order in which it acts on an input $\mathbf{x}$:

1. $\mathbf{V}^\top$ rotates (or reflects) the input so that the directions $\mathbf{v}_i$ line up with the coordinate axes.
2. $\boldsymbol{\Sigma}$ stretches axis $i$ by the factor $\sigma_i$. If $m \ne n$ it also adds or drops coordinates, as explained below.
3. $\mathbf{U}$ rotates (or reflects) the result so that axis $i$ ends up pointing along $\mathbf{u}_i$.

Putting the three steps together gives the key identity

$$\mathbf{A}\mathbf{v}_i = \sigma_i\mathbf{u}_i$$

The right singular vector $\mathbf{v}_i$ is the input direction, the left singular vector $\mathbf{u}_i$ is the matching output direction, and the singular value $\sigma_i$ is how much the length gets multiplied on the way.

## Unit circle to ellipse

Take every input of length $1$. The rotation $\mathbf{V}^\top$ keeps them on the unit circle. The stretch $\boldsymbol{\Sigma}$ turns the circle into an ellipse with semi-axes $\sigma_1$ and $\sigma_2$. The last rotation $\mathbf{U}$ tilts the ellipse. The result: **the image of the unit circle is an ellipse whose semi-axes point along $\mathbf{u}_1, \mathbf{u}_2$ and have lengths $\sigma_1, \sigma_2$.** Consequently, for a square matrix and any unit vector $\mathbf{x}$,

$$\sigma_{\min} \le \|\mathbf{A}\mathbf{x}\| \le \sigma_1$$

where $\sigma_{\min}$ is the last singular value, and both ends are reached, at $\mathbf{v}_1$ and at the last right singular vector.

### Worked example

Let

$$\mathbf{A} = \begin{bmatrix} 5 & 0 \\ 3 & 4 \end{bmatrix}$$

Its SVD is $\mathbf{A} = \mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top$ with

$$\mathbf{U} = \frac{1}{\sqrt{2}}\begin{bmatrix} 1 & 1 \\ 1 & -1 \end{bmatrix}, \qquad \boldsymbol{\Sigma} = \begin{bmatrix} 2\sqrt{10} & 0 \\ 0 & \sqrt{10} \end{bmatrix}, \qquad \mathbf{V} = \frac{1}{\sqrt{5}}\begin{bmatrix} 2 & 1 \\ 1 & -2 \end{bmatrix}$$

(The next lesson shows how to find these.) Check the key identity on the first right singular vector $\mathbf{v}_1 = (2, 1)/\sqrt{5}$:

$$\mathbf{A}\mathbf{v}_1 = \frac{1}{\sqrt{5}}\begin{bmatrix} 5 \cdot 2 + 0 \\ 3 \cdot 2 + 4 \cdot 1 \end{bmatrix} = \frac{1}{\sqrt{5}}\begin{bmatrix} 10 \\ 10 \end{bmatrix} = 2\sqrt{5}\begin{bmatrix} 1 \\ 1 \end{bmatrix}$$

On the other side, $\sigma_1\mathbf{u}_1 = 2\sqrt{10}\cdot\frac{1}{\sqrt{2}}(1, 1) = 2\sqrt{5}\,(1, 1)$. They agree. The unit vector $(2, 1)/\sqrt{5}$ comes out with length $2\sqrt{10} \approx 6.32$, pointing along $(1, 1)$. In the same way $\mathbf{A}\mathbf{v}_2 = \sqrt{10}\,\mathbf{u}_2$, with $\mathbf{u}_2$ along $(1, -1)$.

So the unit circle becomes an ellipse with semi-axes of length $6.32$ along $(1, 1)$ and $3.16$ along $(1, -1)$. Any other unit input lands in between: the unit vector $(1, 0)$ goes to $(5, 3)$, of length $\sqrt{34} \approx 5.83$, which lies between $3.16$ and $6.32$.

The determinants lesson showed that $|\det \mathbf{A}|$ is the area scale factor. Orthogonal matrices do not change area, so only $\boldsymbol{\Sigma}$ matters: $|\det\mathbf{A}| = \sigma_1\sigma_2 = 2\sqrt{10}\cdot\sqrt{10} = 20$, and indeed $5 \cdot 4 - 0 \cdot 3 = 20$. For a square matrix, $|\det\mathbf{A}|$ is always the product of the singular values.

Try it: the lab opens with $\tfrac12\mathbf{A} = \begin{bmatrix} 2.5 & 0 \\ 1.5 & 2 \end{bmatrix}$ (the entries of $\mathbf{A}$ itself are too large for it). Halving the matrix halves both singular values, to $3.16$ and $1.58$, and leaves the directions alone. The lab shows $\mathbf{v}_2$ and $\mathbf{u}_2$ with the opposite signs to the ones above. Both choices are right: flipping the two together leaves $\mathbf{A}$ unchanged. Press **Next step** three times and follow the two marked arrows: $\mathbf{V}^\top$ turns $\mathbf{v}_1$ onto the horizontal axis, $\boldsymbol{\Sigma}$ stretches it to length $3.16$, and $\mathbf{U}$ turns it to point along $(1, 1)$. Then try **Reflection**, where $\mathbf{U}$ has to flip the plane as well as turn it.

```lab
key: svd-stretch
```

```check
question: 'A $2 \times 2$ matrix has singular values $\sigma_1 = 6$ and $\sigma_2 = 2$. What is the largest length that $\mathbf{A}\mathbf{x}$ can have when $\mathbf{x}$ has length $1$?'
choices:
  - '$2$'
  - '$6$'
  - '$8$'
  - '$12$'
answer: 1
explanation: 'The unit circle becomes an ellipse with semi-axes $6$ and $2$, and the farthest point from the origin is the end of the longer axis, at distance $\sigma_1 = 6$. The value $2$ is the shortest output length, $8$ is the sum and $12$ is the product, which gives the area scale factor, not a length.'
```

```check
question: 'A $2 \times 2$ matrix has singular values $5$ and $4$. What is $|\det \mathbf{A}|$?'
answer: "20"
accept: ["20.0", "twenty"]
explanation: 'Orthogonal matrices preserve area, so the area scale factor of $\mathbf{A}$ is that of $\boldsymbol{\Sigma}$, which is $\sigma_1\sigma_2 = 5 \cdot 4 = 20$.'
```

## Rectangular matrices

Nothing in the argument needed $\mathbf{A}$ to be square. The shapes just adapt.

- A $3 \times 2$ matrix maps the plane into $\mathbb{R}^3$. Here $\mathbf{V}$ is $2 \times 2$, $\mathbf{U}$ is $3 \times 3$, and $\boldsymbol{\Sigma}$ is $3 \times 2$: two singular values on the diagonal and a row of zeros under them. The unit circle becomes an ellipse that lies flat inside a plane of $\mathbb{R}^3$. Only two of the three output directions, $\mathbf{u}_1$ and $\mathbf{u}_2$, are ever reached.
- A $2 \times 3$ matrix maps $\mathbb{R}^3$ to the plane. $\boldsymbol{\Sigma}$ is $2 \times 3$, with a column of zeros on the right. The unit sphere becomes a filled ellipse, and the third right singular vector $\mathbf{v}_3$ is sent to $\mathbf{0}$.

In general there are $\min(m, n)$ singular values. A singular value of $0$ means a collapse: the ellipse is squashed flat in that direction. A matrix of rank $r$ has exactly $r$ positive singular values, which is where the next lesson picks up.

## What is and is not unique

The singular values are determined by $\mathbf{A}$. The singular vectors are determined up to sign when the singular values are distinct and non-zero: flipping $\mathbf{u}_i$ and $\mathbf{v}_i$ together leaves $\sigma_i\mathbf{u}_i\mathbf{v}_i^\top$ unchanged. When two singular values are equal, the ellipse is a circle in that plane and any orthonormal pair of directions in it works. The identity matrix, for instance, has $\sigma_1 = \sigma_2 = 1$ and an SVD with $\mathbf{U} = \mathbf{V}$ equal to any orthogonal matrix. So two libraries can return different but equally valid $\mathbf{U}$ and $\mathbf{V}$ for the same input.

```check
question: 'Which statement about the SVD is correct?'
choices:
  - 'It exists only for square invertible matrices'
  - 'It exists only for symmetric matrices'
  - 'It exists for every real matrix, including rectangular and rank-deficient ones'
  - 'It exists only when the columns of the matrix are orthogonal'
answer: 2
explanation: 'Any real $m \times n$ matrix, whatever its shape or rank, sends the unit sphere to an ellipsoid, and that is all the SVD describes. Rank deficiency simply produces zero singular values.'
```

## Where this shows up in ML

- **How much a layer can amplify.** For a weight matrix $\mathbf{W}$, every input satisfies $\|\mathbf{W}\mathbf{x}\| \le \sigma_1\|\mathbf{x}\|$. The largest singular value bounds how much one linear layer can magnify a signal or a perturbation, and techniques that keep it near $1$ are used to stabilise training of some networks.
- **Lopsided ellipses.** When $\sigma_1$ is far larger than $\sigma_{\min}$, the matrix treats some directions very differently from others. Later lessons turn that into the condition number and into compression.
- **A common language.** Principal component analysis, low-rank approximation, the pseudoinverse and many embedding methods are all statements about the SVD of some data or weight matrix.

## Summary

- $\mathbf{A} = \mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top$: an orthogonal map, a stretch by the singular values, another orthogonal map. It exists for every real matrix.
- $\mathbf{A}\mathbf{v}_i = \sigma_i\mathbf{u}_i$: input direction, output direction and stretch factor.
- The unit circle maps to an ellipse with semi-axes $\sigma_i$ along $\mathbf{u}_i$, and $\sigma_{\min} \le \|\mathbf{A}\mathbf{x}\| \le \sigma_1$ for unit $\mathbf{x}$.
- For a square matrix $|\det\mathbf{A}| = \prod_i \sigma_i$. Zero singular values mean collapsed directions.
