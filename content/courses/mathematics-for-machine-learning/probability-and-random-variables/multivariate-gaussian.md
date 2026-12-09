---
slug: multivariate-gaussian
title: "The multivariate Gaussian"
summary: "Write the multivariate normal density, read its covariance as an ellipse through eigenvectors, derive marginals, conditionals and linear transforms, and sample from it with a Cholesky factor."
estimated_minutes: 16
prerequisites: [sums-of-random-variables, cholesky-and-choosing-factorisations, spectral-theorem]
notation: [multivariate-normal, mahalanobis-distance, covariance-matrix, normal-distribution]
---

The Gaussian is the workhorse distribution of ML, and its multivariate form is where linear algebra and probability meet: the mean is a vector, the spread is a symmetric positive definite matrix, and every property of the distribution reads as a fact about that matrix.

## The density

A random vector $\mathbf{X} \in \mathbb{R}^d$ is **multivariate normal**, $\mathbf{X} \sim \mathcal{N}(\boldsymbol{\mu}, \boldsymbol{\Sigma})$, with mean vector $\boldsymbol{\mu}$ and symmetric positive definite covariance matrix $\boldsymbol{\Sigma}$, when it has density

$$p(\mathbf{x}) = \frac{1}{(2\pi)^{d/2}\,|\boldsymbol{\Sigma}|^{1/2}}\exp\!\left(-\tfrac12(\mathbf{x} - \boldsymbol{\mu})^\top\boldsymbol{\Sigma}^{-1}(\mathbf{x} - \boldsymbol{\mu})\right)$$

where $|\boldsymbol{\Sigma}|$ is the determinant. The prefactor is the normalising constant: it makes the integral equal $1$. For $d = 1$ it is the usual normal density with $\boldsymbol{\Sigma} = \sigma^2$.

The quantity in the exponent, $\Delta^2 = (\mathbf{x} - \boldsymbol{\mu})^\top\boldsymbol{\Sigma}^{-1}(\mathbf{x} - \boldsymbol{\mu})$, is the squared **Mahalanobis distance** from $\mathbf{x}$ to the mean. With $\boldsymbol{\Sigma} = \mathbf{I}$ it is the squared Euclidean distance. In general it measures distance in units of the distribution's own spread, so a displacement along a high-variance direction counts for less than the same displacement along a low-variance one.

**Running example.** Take $\boldsymbol{\mu} = (1, 2)^\top$ and $\boldsymbol{\Sigma} = \begin{pmatrix} 4 & 2 \\ 2 & 3 \end{pmatrix}$, so $|\boldsymbol{\Sigma}| = 12 - 4 = 8$. The density at the mean is $\frac{1}{2\pi\sqrt8} \approx 0.0563$. For $\mathbf{x} = (3, 3)^\top$, the displacement is $\mathbf{d} = (2, 1)^\top$ and $\boldsymbol{\Sigma}^{-1} = \frac18\begin{pmatrix} 3 & -2 \\ -2 & 4 \end{pmatrix}$, so

$$\Delta^2 = \tfrac18\big(3\cdot 4 - 2\cdot 2\cdot 2 \cdot 1 + 4\cdot 1\big) = \tfrac18(12 - 8 + 4) = 1$$

and the density there is $0.0563\,e^{-1/2} \approx 0.0341$.

```check
question: 'For $\boldsymbol{\Sigma} = \begin{pmatrix} 4 & 0 \\ 0 & 1 \end{pmatrix}$ and $\boldsymbol{\mu} = \mathbf{0}$, which point is closer to the mean in Mahalanobis distance?'
choices:
  - '$(2, 0)$, with $\Delta^2 = 1$'
  - '$(0, 2)$, with $\Delta^2 = 4$'
  - 'They are equally close, since both are at Euclidean distance $2$.'
  - 'Neither, since the distance is $\infty$ when $\boldsymbol{\Sigma}$ is not the identity.'
answer: 0
explanation: 'With a diagonal $\boldsymbol{\Sigma}$, $\Delta^2 = x_1^2/4 + x_2^2/1$. For $(2, 0)$ this is $1$; for $(0, 2)$ it is $4$. The first coordinate has four times the variance, so a displacement of $2$ there is less surprising.'
```

## Covariance ellipses

The contours of the density are the sets $\Delta^2 = c^2$, which are ellipses (ellipsoids in higher dimensions). Use the spectral theorem: $\boldsymbol{\Sigma} = \mathbf{Q}\boldsymbol{\Lambda}\mathbf{Q}^\top$ with orthonormal eigenvectors in $\mathbf{Q}$ and eigenvalues $\lambda_i > 0$. Then $\Delta^2 = \sum_i (\mathbf{q}_i^\top(\mathbf{x} - \boldsymbol{\mu}))^2/\lambda_i$, so:

- the **axes** of the ellipse point along the eigenvectors of $\boldsymbol{\Sigma}$;
- the **semi-axis** lengths along $\mathbf{q}_i$ are $c\sqrt{\lambda_i}$;
- $\lambda_i$ is the variance of the distribution along $\mathbf{q}_i$.

In the example the eigenvalues satisfy $\lambda^2 - 7\lambda + 8 = 0$, so $\lambda \approx 5.56$ and $1.44$, with the long axis along about $(0.79, 0.62)$. The one-standard-deviation ellipse ($c = 1$) has semi-axes $\sqrt{5.56} \approx 2.36$ and $\sqrt{1.44} \approx 1.20$, tilted upwards because the covariance $2$ is positive. A diagonal $\boldsymbol{\Sigma}$ gives an ellipse aligned with the coordinate axes, and $\sigma^2\mathbf{I}$ gives circles. In $d$ dimensions, $\Delta^2$ for a sample follows a chi-squared distribution with $d$ degrees of freedom, so in two dimensions about $95\%$ of the mass lies inside $c^2 \approx 5.99$.

## Marginals and conditionals

Partition the vector into two blocks, $\mathbf{X} = (\mathbf{X}_1, \mathbf{X}_2)$, with the matching blocks of the mean and covariance:

$$\boldsymbol{\mu} = \begin{pmatrix} \boldsymbol{\mu}_1 \\ \boldsymbol{\mu}_2 \end{pmatrix}, \qquad \boldsymbol{\Sigma} = \begin{pmatrix} \boldsymbol{\Sigma}_{11} & \boldsymbol{\Sigma}_{12} \\ \boldsymbol{\Sigma}_{21} & \boldsymbol{\Sigma}_{22} \end{pmatrix}$$

Two remarkable closure properties hold.

**Marginals are Gaussian**, and you read them off the blocks: $\mathbf{X}_1 \sim \mathcal{N}(\boldsymbol{\mu}_1, \boldsymbol{\Sigma}_{11})$. In the example $X_1 \sim \mathcal{N}(1, 4)$ and $X_2 \sim \mathcal{N}(2, 3)$.

**Conditionals are Gaussian**:

$$\mathbf{X}_1 \mid \mathbf{X}_2 = \mathbf{x}_2 \;\sim\; \mathcal{N}\!\Big(\boldsymbol{\mu}_1 + \boldsymbol{\Sigma}_{12}\boldsymbol{\Sigma}_{22}^{-1}(\mathbf{x}_2 - \boldsymbol{\mu}_2),\;\; \boldsymbol{\Sigma}_{11} - \boldsymbol{\Sigma}_{12}\boldsymbol{\Sigma}_{22}^{-1}\boldsymbol{\Sigma}_{21}\Big)$$

The conditional mean is *linear* in the observed $\mathbf{x}_2$, which makes it the regression function from the previous lesson, and the conditional covariance does not depend on the observed value. Observing $\mathbf{X}_2$ can only shrink the uncertainty. In the example, with $X_2 = 3$:

$$\text{mean} = 1 + \tfrac23(3 - 2) = \tfrac53 \approx 1.67, \qquad \text{variance} = 4 - \tfrac{2\cdot 2}{3} = \tfrac83 \approx 2.67$$

The variance fell from $4$ to $2.67$. These formulas power Gaussian processes, Kalman filters and linear-Gaussian regression.

```check
question: 'In the running example, $X_1 \mid X_2 = x_2$ has mean $1 + \tfrac23(x_2 - 2)$. What is the conditional mean of $X_1$ when $X_2 = 5$?'
answer: "3"
accept: ["3.0"]
explanation: 'Substitute $x_2 = 5$: $1 + \tfrac23(5 - 2) = 1 + 2 = 3$.'
```

## Linear transformations and sums

If $\mathbf{X} \sim \mathcal{N}(\boldsymbol{\mu}, \boldsymbol{\Sigma})$ and $\mathbf{Y} = \mathbf{A}\mathbf{X} + \mathbf{b}$, then

$$\mathbf{Y} \sim \mathcal{N}\big(\mathbf{A}\boldsymbol{\mu} + \mathbf{b},\;\; \mathbf{A}\boldsymbol{\Sigma}\mathbf{A}^\top\big)$$

The mean and covariance follow from linearity and the variance rules of the previous lesson; the surprising part is that the result is still exactly Gaussian. With $\mathbf{A} = (1\;\;1)$ in the example, $X_1 + X_2$ is normal with mean $3$ and variance $4 + 3 + 2\cdot 2 = 11$. Sums of independent Gaussians are Gaussian with the means and covariances added. In deep learning, a linear layer maps a Gaussian input to a Gaussian output; in wide random networks the pre-activations are also approximately Gaussian, by the central limit theorem over many random weights, which makes them analysable.

One more special property: for jointly Gaussian variables, **uncorrelated implies independent**. If $\boldsymbol{\Sigma}_{12} = \mathbf{0}$ the density factors into a product of the two marginals. This fails for general distributions, as the earlier $Y = X^2$ example showed.

## Sampling with a Cholesky factor

To draw samples we need a matrix $\mathbf{L}$ with $\mathbf{L}\mathbf{L}^\top = \boldsymbol{\Sigma}$, such as the Cholesky factor. Take $\mathbf{z} \sim \mathcal{N}(\mathbf{0}, \mathbf{I})$ (independent standard normals, which software generates) and set

$$\mathbf{x} = \boldsymbol{\mu} + \mathbf{L}\mathbf{z}$$

By the rule for linear maps, $\mathbf{x} \sim \mathcal{N}(\boldsymbol{\mu}, \mathbf{L}\mathbf{I}\mathbf{L}^\top) = \mathcal{N}(\boldsymbol{\mu}, \boldsymbol{\Sigma})$. For the running example,

$$\mathbf{L} = \begin{pmatrix} 2 & 0 \\ 1 & \sqrt2 \end{pmatrix}, \qquad \mathbf{L}\mathbf{L}^\top = \begin{pmatrix} 4 & 2 \\ 2 & 3 \end{pmatrix}$$

For the draw $\mathbf{z} = (0.5, -1)^\top$: $\mathbf{L}\mathbf{z} = (1,\; 0.5 - \sqrt2) \approx (1, -0.914)$, so $\mathbf{x} \approx (2, 1.086)$. This is the multivariate version of $\mu + \sigma\varepsilon$ from the lesson on transformations, and it is what makes Gaussian latent variables differentiable in variational autoencoders.

```check
question: 'The Cholesky factor of $\boldsymbol{\Sigma} = \begin{pmatrix} 4 & 2 \\ 2 & 3 \end{pmatrix}$ is $\mathbf{L} = \begin{pmatrix} 2 & 0 \\ 1 & \sqrt2 \end{pmatrix}$, and $\boldsymbol{\mu} = (1, 2)^\top$. For $\mathbf{z} = (1, 0)^\top$, what is $\mathbf{x} = \boldsymbol{\mu} + \mathbf{L}\mathbf{z}$?'
choices:
  - '$(3, 3)$'
  - '$(3, 2)$'
  - '$(1, 3)$'
  - '$(2, 2 + \sqrt2)$'
answer: 0
explanation: '$\mathbf{L}\mathbf{z}$ is the first column of $\mathbf{L}$, $(2, 1)^\top$. Adding $\boldsymbol{\mu}$ gives $(3, 3)^\top$. This is the point with $\Delta^2 = 1$ computed earlier, since $\mathbf{z}$ has length $1$.'
```
