---
slug: hessians
title: "The Hessian and second-order behaviour"
summary: "Collect the second partial derivatives into the Hessian, use it for a second-order Taylor approximation, classify critical points as minima, maxima or saddles from its eigenvalues, and see why saddles are common in high dimensions."
estimated_minutes: 22
prerequisites: [multivariate-chain-rule, quadratic-forms]
notation: [hessian, hessian-entry, second-order-taylor, quadratic-form, positive-definite]
---

The gradient says which way is downhill, but not how the ground curves. Is the point you are standing on the bottom of a bowl, a ridge, or a saddle that falls away in one direction? Curvature answers these questions, and in several variables curvature is a matrix.

## The Hessian

For a scalar function $f : \mathbb{R}^n \to \mathbb{R}$ the **Hessian** is the matrix of all second partial derivatives:

$$\mathbf{H} = \nabla^2 f(\mathbf{x}), \qquad H_{ij} = \frac{\partial^2 f}{\partial x_i\,\partial x_j}$$

It is the Jacobian of the gradient: differentiate each entry of $\nabla f$ again. When the second partials are continuous, the order of differentiation does not matter, so $H_{ij} = H_{ji}$ and the Hessian is a **symmetric** matrix. That fact is what lets us use eigenvalues and the spectral theorem on it.

For $f(x, y) = x^2 + xy + 2y^2$, the gradient is $(2x + y,\; x + 4y)$ and so

$$\mathbf{H} = \begin{pmatrix} 2 & 1 \\ 1 & 4 \end{pmatrix}$$

For a quadratic function the Hessian is constant, and its eigenvalues are $3 \pm \sqrt{2} \approx 1.586$ and $4.414$ (the trace is $6$ and the determinant is $7$).

```check
question: 'For $f(x, y) = x^2 y^3$, what is the mixed second partial $\dfrac{\partial^2 f}{\partial x\,\partial y}$ at $(1, 1)$?'
answer: "6"
accept: ["6.0"]
explanation: 'First $\partial f/\partial y = 3x^2y^2$, then $\partial/\partial x$ of that is $6xy^2$, which is $6$ at $(1, 1)$. Differentiating in the other order gives $\partial_x f = 2xy^3$ and then $6xy^2$, the same, as symmetry of the Hessian promises.'
```

## Second-order Taylor approximation

The gradient gives a linear approximation of $f$. The Hessian adds the next term, the curvature:

$$f(\mathbf{x} + \boldsymbol{\delta}) \approx f(\mathbf{x}) + \nabla f(\mathbf{x})^\top\boldsymbol{\delta} + \tfrac{1}{2}\,\boldsymbol{\delta}^\top\mathbf{H}\,\boldsymbol{\delta}$$

This is the several-variable version of the Taylor expansion to second order. The last term is a quadratic form in the step $\boldsymbol{\delta}$.

Try $f(x, y) = x\,e^{y}$ at $(1, 0)$. We get $f = 1$, $\nabla f = (e^y, x e^y) = (1, 1)$, and

$$\mathbf{H} = \begin{pmatrix} 0 & e^y \\ e^y & x e^y \end{pmatrix} = \begin{pmatrix} 0 & 1 \\ 1 & 1 \end{pmatrix}$$

For the step $\boldsymbol{\delta} = (0.1, 0.2)^\top$, the first-order estimate is $1 + 0.1 + 0.2 = 1.3$. The curvature term is $\tfrac{1}{2}\boldsymbol{\delta}^\top\mathbf{H}\boldsymbol{\delta} = \tfrac{1}{2}(2 \cdot 0.1 \cdot 0.2 + 0.2^2) = 0.04$, so the second-order estimate is $1.34$. The true value is $f(1.1, 0.2) = 1.1\,e^{0.2} \approx 1.3435$. Adding the Hessian term cut the error from $0.0435$ to $0.0035$.

## Curvature along a direction

For a unit direction $\mathbf{u}$, the number $\mathbf{u}^\top\mathbf{H}\mathbf{u}$ is the second derivative of $f$ along the line through $\mathbf{x}$ in direction $\mathbf{u}$: how fast the slope changes as you walk that way. A positive value means the surface curves up (like a valley floor), a negative value means it curves down (like a hilltop).

Because $\mathbf{H}$ is symmetric, its eigenvectors are orthogonal directions, and along each eigenvector the curvature is the eigenvalue. The largest eigenvalue is the strongest upward curvature over all directions, and the smallest is the weakest (or the most downward). This links to the quadratic forms lesson: the second-order term is exactly a quadratic form, and the eigenvalues say whether it is a bowl, a ridge or a saddle.

## Classifying critical points

A **critical point** is a point where $\nabla f = \mathbf{0}$. There the linear term of the Taylor expansion vanishes and the Hessian decides what $f$ does:

| Eigenvalues of $\mathbf{H}$ at the point | Shape | Meaning |
|---|---|---|
| all positive ($\mathbf{H}$ positive definite) | bowl | local minimum |
| all negative | upside-down bowl | local maximum |
| some positive, some negative | saddle | neither: down in some directions, up in others |
| some zero, the rest of one sign | flat in some directions | inconclusive: need higher-order terms |

Example: $g(x, y) = x^3 - 3x + y^2$ has $\nabla g = (3x^2 - 3,\; 2y)$, which is zero at $(1, 0)$ and $(-1, 0)$. The Hessian is $\begin{pmatrix} 6x & 0 \\ 0 & 2 \end{pmatrix}$. At $(1, 0)$ the eigenvalues are $6$ and $2$, both positive: a local minimum. At $(-1, 0)$ they are $-6$ and $2$: a saddle: along $x$ the function has a local maximum at $x = -1$ (the slice $x^3 - 3x$ peaks there), while along $y$ it has a minimum.

```check
question: 'At a critical point, the Hessian is $\begin{pmatrix} 1 & 2 \\ 2 & 1 \end{pmatrix}$. What is the point?'
choices:
  - 'A saddle point.'
  - 'A local minimum.'
  - 'A local maximum.'
  - 'It cannot be classified because the entries are positive.'
answer: 0
explanation: 'The eigenvalues are $1 + 2 = 3$ (eigenvector $(1, 1)$) and $1 - 2 = -1$ (eigenvector $(1, -1)$). One positive and one negative eigenvalue means a saddle. The fact that all entries are positive says nothing about definiteness: the determinant $1 - 4 = -3$ is negative, which for a $2 \times 2$ symmetric matrix already rules out a minimum or maximum.'
```

```check
question: 'At a critical point of a function of three variables, the Hessian has eigenvalues $2$, $5$ and $-0.1$. What is the point?'
choices:
  - 'A saddle point.'
  - 'A local minimum, because the negative eigenvalue is tiny.'
  - 'A local maximum.'
  - 'A flat region.'
answer: 0
explanation: 'Any negative eigenvalue gives a direction of downward curvature, however small, while the positive ones give upward curvature. The mix of signs makes it a saddle. A zero eigenvalue would have made the test inconclusive, but $-0.1$ is not zero.'
```

## The Hessian of least squares

Let $L(\mathbf{w}) = \frac{1}{n}\|\mathbf{X}\mathbf{w} - \mathbf{y}\|^2$. Its gradient is $\frac{2}{n}\mathbf{X}^\top(\mathbf{X}\mathbf{w} - \mathbf{y})$, so the Hessian is

$$\mathbf{H} = \frac{2}{n}\mathbf{X}^\top\mathbf{X}$$

which is constant and positive semidefinite (it is a Gram matrix). So the least-squares loss never curves downward in any direction, and every critical point is a minimum. For the three-point line fit of the first lesson, the design matrix has rows $(x_i, 1)$, giving

$$\mathbf{H} = \frac{2}{3}\begin{pmatrix} 5 & 3 \\ 3 & 3 \end{pmatrix} = \begin{pmatrix} 10/3 & 2 \\ 2 & 2 \end{pmatrix}$$

with eigenvalues $\approx 4.775$ and $0.558$. The two curvatures differ by a factor of $8.5$. Compare with the compact form from the first lesson, $L = \tfrac{5}{3}\Delta w^2 + 2\Delta w\Delta b + \Delta b^2$: it is exactly $\tfrac{1}{2}\boldsymbol{\Delta}^\top\mathbf{H}\boldsymbol{\Delta}$. The eigenvectors of $\mathbf{H}$ are the axes of the tilted elliptical contours, and the ratio of the eigenvalues sets how elongated they are. Gradient descent struggles on such valleys, which is a topic of the optimisation module.

## Saddle points in high dimensions

In one variable a critical point is a minimum, a maximum or an inflection. With $n$ variables there are $n$ eigenvalues and signs can be mixed. To be a minimum, all $n$ must be positive. A rough heuristic: if the sign of each eigenvalue were an independent coin flip, the chance that all are positive would be $2^{-n}$, which is tiny for large $n$, so most critical points would be saddles. A simulation with random symmetric Gaussian matrices (200,000 draws for $n \le 4$, 400,000 above) gives positive definite in $49.99\%$ of draws for $n = 1$, $14.7\%$ for $n = 2$, $2.5\%$ for $n = 3$, $0.26\%$ for $n = 4$, $0.012\%$ for $n = 5$ and none in 400,000 for $n = 8$. The rate falls faster than the coin-flip rate $2^{-n}$ (which would be $12.5\%$ at $n = 3$), because eigenvalues of a random matrix repel one another, so all-positive is even rarer than independent signs would suggest.

This is a heuristic rather than a theorem about trained networks, but it matches a common empirical observation: in the loss of a large model, the places where the gradient is small are often saddle regions and flat plateaus rather than bad local minima, and optimisers need to escape them. A practical method must work without ever seeing the sign pattern of millions of eigenvalues.

## Hessian-vector products

For a model with $n$ parameters the Hessian has $n^2$ entries, which is far too large to store when $n$ is in the millions. Often only the product $\mathbf{H}\mathbf{v}$ is needed. It is the directional derivative of the gradient,

$$\mathbf{H}\mathbf{v} = \lim_{\varepsilon \to 0}\frac{\nabla f(\mathbf{x} + \varepsilon\mathbf{v}) - \nabla f(\mathbf{x})}{\varepsilon}$$

so it costs about two gradient evaluations. For $g(x, y) = x^3 - 3x + y^2$ at $(0.5, 1)$ and $\mathbf{v} = (1, 2)^\top$, central differences of the gradient with $\varepsilon = 10^{-4}$ give $(3.0, 4.0)$, and the exact Hessian $\operatorname{diag}(3, 2)$ gives $(3, 4)$. Automatic differentiation computes the same product exactly, without forming $\mathbf{H}$. Methods that need curvature information, such as conjugate gradients or estimates of the largest eigenvalue by power iteration, are built on these products.
