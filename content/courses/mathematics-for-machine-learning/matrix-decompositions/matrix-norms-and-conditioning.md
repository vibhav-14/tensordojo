---
slug: matrix-norms-and-conditioning
title: "Matrix norms and the condition number"
summary: "Measure the size of a matrix with the spectral, Frobenius and nuclear norms, and use the condition number to bound how much errors in the data are amplified when solving a linear system."
estimated_minutes: 20
prerequisites: [computing-the-svd, norms-and-distances]
labs: [svd-stretch]
notation: [spectral-norm, nuclear-norm, condition-number, frobenius-norm, singular-value]
---

How big is a matrix? There are several honest answers, and each one answers a different question. How far can the matrix stretch a vector? How much total energy do its entries hold? How many independent directions does it use? The SVD answers all three at once, because every one of these sizes is a function of the singular values. The ratio of the largest to the smallest singular value, the condition number, then tells you how much to trust a computed solution.

## Operator norms

The **induced (operator) norm** of $\mathbf{A}$ is the largest factor by which it can lengthen a vector:

$$\|\mathbf{A}\|_p = \max_{\mathbf{x} \ne \mathbf{0}}\frac{\|\mathbf{A}\mathbf{x}\|_p}{\|\mathbf{x}\|_p}$$

It depends on which vector norm measures the lengths. For $p = 1$ it is the largest absolute column sum, and for $p = \infty$ the largest absolute row sum. For $p = 2$ we get the **spectral norm**. The SVD lesson showed that unit vectors map to an ellipse whose longest semi-axis is $\sigma_1$, so

$$\|\mathbf{A}\|_2 = \sigma_1$$

Two consequences are used constantly: $\|\mathbf{A}\mathbf{x}\| \le \|\mathbf{A}\|_2\|\mathbf{x}\|$ for every $\mathbf{x}$, and $\|\mathbf{A}\mathbf{B}\|_2 \le \|\mathbf{A}\|_2\|\mathbf{B}\|_2$. In a network the second one says that the amplification of a stack of linear layers is at most the product of their spectral norms.

## Frobenius and nuclear norms

Two other norms treat the matrix as a collection of numbers. The Frobenius norm is $\|\mathbf{A}\|_F = \sqrt{\sum_{ij}a_{ij}^2}$. Since $\|\mathbf{A}\|_F^2 = \operatorname{tr}(\mathbf{A}^\top\mathbf{A}) = \operatorname{tr}(\mathbf{V}\boldsymbol{\Sigma}^\top\boldsymbol{\Sigma}\mathbf{V}^\top) = \sum_i\sigma_i^2$,

$$\|\mathbf{A}\|_F = \sqrt{\sum_i\sigma_i^2}, \qquad \|\mathbf{A}\|_* = \sum_i\sigma_i$$

The second formula defines the **nuclear norm**, the sum of the singular values. It stands to rank as the $L_1$ norm stands to the count of non-zero entries: it is a convex stand-in that encourages many singular values to be exactly zero. Matrix completion and some low-rank regularisers penalise it for that reason. Because $\sigma_1 \le \sqrt{\sum\sigma_i^2} \le \sum\sigma_i$,

$$\|\mathbf{A}\|_2 \le \|\mathbf{A}\|_F \le \|\mathbf{A}\|_*$$

For $\operatorname{diag}(3, -7)$ the singular values are $3$ and $7$, giving $\|\cdot\|_2 = 7$, $\|\cdot\|_F = \sqrt{58} \approx 7.62$ and $\|\cdot\|_* = 10$.

### Worked example

For $\mathbf{A} = \begin{bmatrix} 5 & 0 \\ 3 & 4 \end{bmatrix}$, with $\sigma_1 = 2\sqrt{10} \approx 6.32$ and $\sigma_2 = \sqrt{10} \approx 3.16$:

- Spectral norm: $6.32$.
- Frobenius norm: $\sqrt{40 + 10} = \sqrt{50} \approx 7.07$, which agrees with the entries, $\sqrt{25 + 0 + 9 + 16} = \sqrt{50}$.
- Nuclear norm: $3\sqrt{10} \approx 9.49$.

The order $6.32 \le 7.07 \le 9.49$ is as predicted.

```check
question: 'A matrix has singular values $3$ and $4$. What is its Frobenius norm?'
answer: "5"
accept: ["5.0"]
explanation: 'The Frobenius norm is the square root of the sum of squared singular values: $\sqrt{9 + 16} = 5$. The spectral norm would be $4$ and the nuclear norm $7$.'
```

## The condition number

For an $m \times n$ matrix let $\sigma_{\max} = \sigma_1$ be the largest singular value and $\sigma_{\min}$ the last of its $\min(m, n)$ singular values. The **condition number** is their ratio:

$$\kappa(\mathbf{A}) = \frac{\sigma_{\max}}{\sigma_{\min}} \ge 1$$

It equals $1$ for orthogonal matrices and for multiples of them, and it is infinite when $\sigma_{\min} = 0$, which for a square matrix means it is singular. The sensitivity bound below assumes $\mathbf{A}$ is square and invertible. For the example above, $\kappa = 2\sqrt{10}/\sqrt{10} = 2$: the ellipse is only twice as long as it is wide.

**Sensitivity.** Solve $\mathbf{A}\mathbf{x} = \mathbf{b}$ and perturb the right-hand side by $\delta\mathbf{b}$, which perturbs the solution by $\delta\mathbf{x}$ with $\mathbf{A}\,\delta\mathbf{x} = \delta\mathbf{b}$. The inverse stretches by at most $1/\sigma_{\min}$, so $\|\delta\mathbf{x}\| \le \|\delta\mathbf{b}\|/\sigma_{\min}$. Also $\|\mathbf{b}\| \le \sigma_{\max}\|\mathbf{x}\|$. Dividing the first by the second,

$$\frac{\|\delta\mathbf{x}\|}{\|\mathbf{x}\|} \le \kappa(\mathbf{A})\,\frac{\|\delta\mathbf{b}\|}{\|\mathbf{b}\|}$$

Relative errors in the data are amplified by at most $\kappa$. As a rule of thumb, with about $16$ correct digits in double precision, a system with $\kappa \approx 10^{k}$ may lose about $k$ of them.

### An ill-conditioned example

$$\mathbf{C} = \begin{bmatrix} 1 & 2 \\ 1 & 2.001 \end{bmatrix}$$

has singular values about $3.163$ and $0.000316$, so $\kappa \approx 10^4$. The unit square is nearly flattened onto a line: its area is $\det\mathbf{C} = 0.001$. Solve with two nearly equal right-hand sides:

- $\mathbf{b} = (3, 3)$ gives $\mathbf{x} = (3, 0)$.
- $\mathbf{b}' = (3, 3.001)$ gives $\mathbf{x}' = (1, 1)$, because the second equation minus the first reads $0.001\,x_2 = 0.001$.

The data changed by a relative $0.001/\sqrt{18} \approx 2.4 \times 10^{-4}$, while the solution changed by $\|\mathbf{x}' - \mathbf{x}\|/\|\mathbf{x}\| = \sqrt{5}/3 \approx 0.75$, a factor of about $3 \times 10^3$, inside the bound of $10^4$. You can see the flattening in the lab: enter $\mathbf{C}$, step to **2. Σ stretches** and watch the unit circle collapse to a sliver, with the condition number printed beside it. Compare **Rotation**, whose condition number is $1$.

```lab
key: svd-stretch
```

```check
question: 'A matrix has singular values $10$ and $0.5$. What is its condition number?'
answer: "20"
accept: ["20.0"]
explanation: 'The condition number is $\sigma_{\max}/\sigma_{\min} = 10/0.5 = 20$.'
```

## Conditioning in machine learning

- **Regression.** For least squares with design matrix $\mathbf{X}$, forming the normal equations $\mathbf{X}^\top\mathbf{X}$ squares the condition number: $\kappa(\mathbf{X}^\top\mathbf{X}) = \kappa(\mathbf{X})^2$. For $\kappa(\mathbf{X}) = 10^4$ that is $10^8$, which is why QR or the SVD is preferred to the normal equations. This assumes $\mathbf{X}$ has full column rank, so that $\sigma_{\min} > 0$. Nearly collinear features give a tiny $\sigma_{\min}$ and a huge $\kappa$.
- **Optimisation.** Gradient descent on a least-squares loss converges slowly when $\kappa(\mathbf{X}^\top\mathbf{X})$ is large: the loss surface is a long narrow valley, and the iteration zig-zags across it. A later module quantifies this.
- **Preconditioning.** Replace $\mathbf{A}\mathbf{x} = \mathbf{b}$ by $\mathbf{M}^{-1}\mathbf{A}\mathbf{x} = \mathbf{M}^{-1}\mathbf{b}$ with an easy-to-invert $\mathbf{M}$ that resembles $\mathbf{A}$, so that $\mathbf{M}^{-1}\mathbf{A}$ has a small condition number. Standardising features is the simplest instance, and adaptive optimisers can be seen as a diagonal version of the same idea.

```check
question: 'Which statement about the condition number $\kappa(\mathbf{A}) = \sigma_{\max}/\sigma_{\min}$ is correct?'
choices:
  - 'A large $\kappa$ means small changes in $\mathbf{b}$ can cause large changes in the solution of $\mathbf{A}\mathbf{x} = \mathbf{b}$'
  - 'A large $\kappa$ means the matrix has a large determinant'
  - '$\kappa$ is always $0$ for a singular matrix'
  - '$\kappa < 1$ is possible for a well-scaled matrix'
answer: 0
explanation: 'The bound $\|\delta\mathbf{x}\|/\|\mathbf{x}\| \le \kappa\,\|\delta\mathbf{b}\|/\|\mathbf{b}\|$ shows that errors may be amplified by $\kappa$. The determinant measures volume, not conditioning. A singular matrix has $\sigma_{\min} = 0$, so $\kappa$ is infinite, and $\kappa \ge 1$ always since $\sigma_{\max} \ge \sigma_{\min}$.'
```

```python
import numpy as np

C = np.array([[1.0, 2.0], [1.0, 2.001]])
print(np.linalg.cond(C))                  # about 10004
print(np.linalg.solve(C, [3.0, 3.0]))     # [3. 0.]
print(np.linalg.solve(C, [3.0, 3.001]))    # [1. 1.]
```

## Summary

- $\|\mathbf{A}\|_2 = \sigma_1$ is the largest stretch, $\|\mathbf{A}\|_F = \sqrt{\sum\sigma_i^2}$ is the entrywise size and $\|\mathbf{A}\|_* = \sum\sigma_i$ rewards low rank. Always $\|\mathbf{A}\|_2 \le \|\mathbf{A}\|_F \le \|\mathbf{A}\|_*$.
- $\kappa(\mathbf{A}) = \sigma_{\max}/\sigma_{\min}$ bounds the amplification of relative errors in $\mathbf{b}$ into relative errors in $\mathbf{x}$.
- Normal equations square $\kappa$; collinear features and long narrow loss valleys both show up as a large condition number. Preconditioning aims to reduce it.
