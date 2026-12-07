---
slug: inner-products
title: "Inner products and the geometry they induce"
summary: "Generalise the dot product to inner products, derive norms, distances and angles from them, and recognise weighted inner products and where they appear."
estimated_minutes: 20
prerequisites: [dot-product, subspaces]
notation: [inner-product, weighted-inner-product, induced-norm, orthogonal]
---

The dot product gave us lengths, angles and a test for right angles. Almost everything it did can be done by any operation that shares its key properties. Such an operation is called an inner product, and the geometry that comes with it is the subject of this module. The point of generalising is practical: models regularly measure similarity with a weighted dot product, or, in kernel methods, with an inner product between functions, and the same theorems keep working.

## The axioms

An **inner product** on a real vector space $V$ is a rule $\langle \mathbf{x}, \mathbf{y} \rangle$ that turns two vectors into one real number and satisfies three properties for all vectors $\mathbf{x}, \mathbf{y}, \mathbf{z}$ and scalars $c$:

1. **Symmetry:** $\langle \mathbf{x}, \mathbf{y} \rangle = \langle \mathbf{y}, \mathbf{x} \rangle$.
2. **Linearity:** $\langle c\mathbf{x} + \mathbf{z}, \mathbf{y} \rangle = c\langle \mathbf{x}, \mathbf{y} \rangle + \langle \mathbf{z}, \mathbf{y} \rangle$ (and by symmetry the same in the second slot).
3. **Positive definiteness:** $\langle \mathbf{x}, \mathbf{x} \rangle \ge 0$, and $\langle \mathbf{x}, \mathbf{x} \rangle = 0$ only when $\mathbf{x} = \mathbf{0}$.

The ordinary dot product $\mathbf{x}^\top\mathbf{y}$ passes all three. The third is the one that makes it possible to measure length: a vector that is not zero must have positive squared length.

## Norms, distances and angles for free

Once an inner product is fixed, define the **induced norm**

$$\|\mathbf{x}\| = \sqrt{\langle \mathbf{x}, \mathbf{x} \rangle}$$

and the distance $d(\mathbf{x}, \mathbf{y}) = \|\mathbf{x} - \mathbf{y}\|$. Two vectors are **orthogonal**, written $\mathbf{x} \perp \mathbf{y}$, when $\langle \mathbf{x}, \mathbf{y} \rangle = 0$. The Cauchy-Schwarz inequality survives the generalisation,

$$|\langle \mathbf{x}, \mathbf{y} \rangle| \le \|\mathbf{x}\|\,\|\mathbf{y}\|,$$

and it is proved from the axioms alone, so it holds for every inner product. That is what allows the angle to be defined as before:

$$\cos\theta = \frac{\langle \mathbf{x}, \mathbf{y} \rangle}{\|\mathbf{x}\|\,\|\mathbf{y}\|}$$

always lands in $[-1, 1]$. The triangle inequality $\|\mathbf{x} + \mathbf{y}\| \le \|\mathbf{x}\| + \|\mathbf{y}\|$ and the Pythagorean identity follow too. In particular, if $\mathbf{x} \perp \mathbf{y}$ then

$$\|\mathbf{x} + \mathbf{y}\|^2 = \|\mathbf{x}\|^2 + \|\mathbf{y}\|^2,$$

because expanding the left side gives the two squared norms plus $2\langle \mathbf{x}, \mathbf{y} \rangle$, which is zero.

## Weighted inner products

Pick a matrix $\mathbf{M}$ and define

$$\langle \mathbf{x}, \mathbf{y} \rangle_\mathbf{M} = \mathbf{x}^\top\mathbf{M}\mathbf{y}.$$

Linearity holds for every $\mathbf{M}$. Symmetry holds exactly when $\mathbf{M}$ is symmetric. Positive definiteness needs $\mathbf{x}^\top\mathbf{M}\mathbf{x} > 0$ for every non-zero $\mathbf{x}$; a symmetric matrix with that property is called **positive definite**. For a symmetric $2 \times 2$ matrix $\begin{pmatrix} a & b \\ b & d \end{pmatrix}$ the test is $a > 0$ and $ad - b^2 > 0$. (Larger matrices need a more general test, which the course returns to later.)

### Worked example: a diagonal weighting

Let $\mathbf{M} = \operatorname{diag}(4, 1)$, which counts the first coordinate four times as heavily. For $\mathbf{x} = (1, 2)$ and $\mathbf{y} = (3, 1)$:

$$\langle \mathbf{x}, \mathbf{y} \rangle_\mathbf{M} = 4 \cdot 1 \cdot 3 + 1 \cdot 2 \cdot 1 = 14, \qquad \|\mathbf{x}\|_\mathbf{M} = \sqrt{4 \cdot 1 + 1 \cdot 4} = \sqrt{8} = 2\sqrt{2}.$$

The plain dot product would give $5$ and $\sqrt{5}$. The "unit circle" $\{\mathbf{x} : \|\mathbf{x}\|_\mathbf{M} = 1\}$ is $4x_1^2 + x_2^2 = 1$, an ellipse with half-width $\tfrac12$ along the first axis and $1$ along the second. A weighted inner product reshapes what "length one" means, so the ball of vectors within distance $r$ of a point is an ellipse instead of a circle.

### Worked example: a matrix that fails

Try $\mathbf{M} = \begin{pmatrix} 1 & 2 \\ 2 & 1 \end{pmatrix}$. It is symmetric, but $a = 1 > 0$ and $ad - b^2 = 1 - 4 = -3 < 0$. Check directly with $\mathbf{x} = (1, -1)$:

$$\mathbf{x}^\top\mathbf{M}\mathbf{x} = 1 - 2 - 2 + 1 = -2 < 0.$$

A "squared length" of $-2$ is nonsense, so this $\mathbf{M}$ does not define an inner product.

### Orthogonality depends on the inner product

Take $\mathbf{M} = \begin{pmatrix} 2 & 1 \\ 1 & 2 \end{pmatrix}$ (positive definite: $a = 2$, $ad - b^2 = 3$). The standard basis vectors $\mathbf{e}_1 = (1, 0)$ and $\mathbf{e}_2 = (0, 1)$ are orthogonal for the dot product, but $\langle \mathbf{e}_1, \mathbf{e}_2 \rangle_\mathbf{M} = 1 \neq 0$. A vector orthogonal to $\mathbf{e}_1$ under $\mathbf{M}$ must satisfy $\mathbf{e}_1^\top\mathbf{M}\mathbf{y} = 2y_1 + y_2 = 0$, for example $(1, -2)$. Right angles are a property of the pair "vectors plus inner product", not of the vectors alone.

```check
question: 'Under $\langle \cdot, \cdot \rangle_\mathbf{M}$ with $\mathbf{M} = \operatorname{diag}(4, 1)$, which vector is orthogonal to $\mathbf{x} = (1, 2)$?'
choices:
  - '$(2, -1)$'
  - '$(1, -2)$'
  - '$(1, -1)$'
  - '$(-2, 1)$'
answer: 1
explanation: 'Under $\mathbf{M}$ the product is $4x_1y_1 + x_2y_2$. For $(1, -2)$ it is $4 - 4 = 0$. For $(2, -1)$ and $(-2, 1)$ it is $\pm 6$: these vectors are orthogonal to $(1, 2)$ for the plain dot product, which is the trap. For $(1, -1)$ it is $4 - 2 = 2$.'
```

## Mahalanobis distance

In data analysis the natural weights come from the spread of the data. If a feature varies a lot, a difference of 2 in it is unremarkable; if it hardly varies, the same difference is surprising. Choose $\mathbf{M} = \boldsymbol{\Sigma}^{-1}$, where $\boldsymbol{\Sigma}$ is the covariance matrix of the data (a later module defines it properly). The **Mahalanobis distance** is the induced distance:

$$d_\mathbf{M}(\mathbf{x}, \mathbf{y}) = \sqrt{(\mathbf{x} - \mathbf{y})^\top\boldsymbol{\Sigma}^{-1}(\mathbf{x} - \mathbf{y})}.$$

Suppose the first feature has variance $4$ and the second variance $1$, uncorrelated, so $\boldsymbol{\Sigma}^{-1} = \operatorname{diag}(\tfrac14, 1)$. A step of $(2, 0)$ and a step of $(0, 1)$ have Euclidean lengths $2$ and $1$, but both have Mahalanobis length $\sqrt{\tfrac44} = \sqrt{1} = 1$: each is one "natural unit" of spread in its own direction. This is why Mahalanobis distance is used to flag outliers and to compare points when features are on different scales.

## Inner products of functions

The idea is not limited to $\mathbb{R}^n$. On the space of continuous functions on $[0, 1]$, define

$$\langle f, g \rangle = \int_0^1 f(x)g(x)\,dx.$$

It is symmetric and linear, and $\langle f, f \rangle = \int_0^1 f^2\,dx$ is positive unless $f$ is zero everywhere. So functions get lengths, distances and angles. For $f(x) = 1$ and $g(x) = 2x - 1$:

$$\langle f, g \rangle = \int_0^1 (2x - 1)\,dx = \left[x^2 - x\right]_0^1 = 0,$$

so these two functions are orthogonal. Also, for $h(x) = x$, $\|h\|^2 = \int_0^1 x^2\,dx = \tfrac13$. Fourier series and many kernel methods are built from this construction. A vector in $\mathbb{R}^n$ is a function on $n$ points, and the sum $\sum_i x_iy_i$ is the discrete version of the integral.

```check
question: 'Which statement about $\langle \mathbf{x}, \mathbf{y} \rangle_\mathbf{M} = \mathbf{x}^\top\mathbf{M}\mathbf{y}$ is correct?'
choices:
  - 'It is an inner product for every square matrix $\mathbf{M}$.'
  - 'It is an inner product when $\mathbf{M}$ is symmetric and $\mathbf{x}^\top\mathbf{M}\mathbf{x} > 0$ for every non-zero $\mathbf{x}$.'
  - 'It is an inner product whenever $\mathbf{M}$ has no zero entries.'
  - 'It is an inner product only when $\mathbf{M}$ is the identity.'
answer: 1
explanation: 'Linearity holds for any $\mathbf{M}$, but symmetry needs $\mathbf{M} = \mathbf{M}^\top$ and positive definiteness needs the squared length to be positive for non-zero vectors. The matrix $\begin{pmatrix} 1 & 2 \\ 2 & 1 \end{pmatrix}$ has no zero entries and still gives a negative squared length, so the third option fails. The identity is just one choice among many, so the fourth option is also wrong.'
```

## Where inner products show up in ML

- **Attention scores.** Scaled dot products between queries and keys are inner products; some variants insert a learned matrix $\mathbf{M}$ between them, which is a learned (possibly not positive definite) bilinear score.
- **Whitening and Mahalanobis scoring.** Rescaling features by the data's spread turns the weighted inner product back into a plain dot product.
- **Weighted losses.** A weighted squared error $\sum_i m_i r_i^2$ is the squared norm of the residuals under $\operatorname{diag}(m)$.
- **Kernels.** A kernel function computes an inner product between transformed data points without forming them, and what makes a function a legitimate kernel is that it behaves like an inner product.

## Summary

- An inner product is symmetric, linear and positive definite. It induces a norm, a distance and (through Cauchy-Schwarz) an angle.
- $\mathbf{x}^\top\mathbf{M}\mathbf{y}$ is an inner product exactly when $\mathbf{M}$ is symmetric positive definite. Its unit ball is an ellipse in 2D and an ellipsoid in general.
- Orthogonality is relative to the inner product chosen.
- Functions can have inner products too, usually through an integral.
