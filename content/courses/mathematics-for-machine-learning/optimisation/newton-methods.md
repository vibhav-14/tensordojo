---
slug: newton-methods
title: "Newton and quasi-Newton methods"
summary: "Derive Newton's method from the second-order Taylor model of a loss, see its quadratic convergence and its costs, and learn how BFGS, L-BFGS and Gauss-Newton approximate the Hessian cheaply."
estimated_minutes: 25
prerequisites: [gradient-descent, taylor-approximation]
notation: [newton-update, second-order-taylor, positive-definite]
---

Gradient descent uses only the slope of the loss, so it needs a hand-tuned step and slows down when the curvature differs between directions. Newton's method also uses the curvature, and with it the step size comes out automatically. On a quadratic loss it lands on the minimum in one step; near a minimum of any smooth loss it converges astonishingly fast. The price is paid in the size of the matrices involved, which is why most of deep learning does not use it directly, and why several approximations are worth knowing.

## From the second-order model

Near the current point $\boldsymbol{\theta}$ approximate the loss by its second-order Taylor model, in the step $\mathbf{s}$:

$$L(\boldsymbol{\theta} + \mathbf{s}) \approx L(\boldsymbol{\theta}) + \mathbf{g}^\top\mathbf{s} + \tfrac12\,\mathbf{s}^\top\mathbf{H}\,\mathbf{s},$$

where $\mathbf{g} = \nabla L(\boldsymbol{\theta})$ and $\mathbf{H}$ is the Hessian, the matrix of second derivatives, at $\boldsymbol{\theta}$. Provided $\mathbf{H}$ is positive definite this model is a bowl, and its minimum is where its gradient $\mathbf{g} + \mathbf{H}\mathbf{s}$ vanishes:

$$\mathbf{s} = -\mathbf{H}^{-1}\mathbf{g}, \qquad \boldsymbol{\theta}_{t+1} = \boldsymbol{\theta}_t - \mathbf{H}^{-1}\nabla L(\boldsymbol{\theta}_t).$$

This is the **Newton step**. In one variable it is $\theta \leftarrow \theta - L'(\theta)/L''(\theta)$: the slope divided by the curvature. Gradient descent takes $\eta\,\mathbf{g}$ with one scalar for all directions; Newton replaces $\eta$ by $\mathbf{H}^{-1}$, which takes long steps in flat directions and short ones in steep directions.

In practice you never form $\mathbf{H}^{-1}$. You solve the linear system $\mathbf{H}\,\mathbf{s} = -\mathbf{g}$ and set $\boldsymbol{\theta}_{t+1} = \boldsymbol{\theta}_t + \mathbf{s}$, for example with the Cholesky factorisation of the factorisations lesson.

### Worked example: a quadratic in one step

Let $f(\boldsymbol{\theta}) = \tfrac12\boldsymbol{\theta}^\top\mathbf{H}\boldsymbol{\theta} - \mathbf{b}^\top\boldsymbol{\theta}$ with $\mathbf{H} = \begin{pmatrix} 2 & 1 \\ 1 & 3 \end{pmatrix}$ and $\mathbf{b} = (1, -2)$. The gradient is $\mathbf{H}\boldsymbol{\theta} - \mathbf{b}$, and the Hessian is the constant $\mathbf{H}$. Start at $(4, 3)$:

$$\mathbf{g} = \begin{pmatrix} 2 \cdot 4 + 3 \\ 4 + 3 \cdot 3 \end{pmatrix} - \begin{pmatrix} 1 \\ -2 \end{pmatrix} = \begin{pmatrix} 10 \\ 15 \end{pmatrix}.$$

Solving $\mathbf{H}\mathbf{s} = -\mathbf{g}$ gives $\mathbf{s} = (-3, -4)$, since $2(-3) + (-4) = -10$ and $-3 + 3(-4) = -15$. The new point is $(4, 3) + (-3, -4) = (1, -1)$, and indeed $\mathbf{H}(1, -1) = (1, -2) = \mathbf{b}$: the exact minimiser, in a single step. Gradient descent on this bowl would need many steps and a tuned $\eta$. The reason is that for a quadratic the second-order model *is* the function.

```check
question: 'A one-variable loss has $L''(\theta) = 6$ and $L''''(\theta) = 3$ at $\theta = 5$, with $L'''' > 0$. What is the Newton update $\theta_{\text{new}}$?'
answer: "3"
accept: ["3.0"]
explanation: 'The Newton step is $-L''/L'''' = -6/3 = -2$, so $\theta_{\text{new}} = 5 - 2 = 3$.'
```

## Newton as root finding, and its speed

Newton's method finds roots too. To solve $\phi(x) = 0$, replace $\phi$ by its tangent line and jump to where that crosses zero: $x \leftarrow x - \phi(x)/\phi'(x)$. Minimising $L$ is solving $L'(\theta) = 0$, which is the same update with $\phi = L'$.

To compute $\sqrt{2}$, solve $x^2 - 2 = 0$, so $x \leftarrow x - \frac{x^2 - 2}{2x}$, starting at $x_0 = 1$:

| step | $x$ | error $\lvert x - \sqrt{2}\rvert$ |
|---|---|---|
| 1 | $1.5$ | $8.6 \times 10^{-2}$ |
| 2 | $1.41667$ | $2.5 \times 10^{-3}$ |
| 3 | $1.4142157$ | $2.1 \times 10^{-6}$ |
| 4 | $1.41421356237469$ | $1.6 \times 10^{-12}$ |

Each error is roughly the square of the previous one (times a constant near $0.35$): $0.0858^2 \approx 0.0074$, $0.00245^2 \approx 6 \times 10^{-6}$. The number of correct digits roughly doubles each step. This is **quadratic convergence**, and it holds for Newton's method near a minimiser where $\mathbf{H}$ is positive definite. Compare gradient descent's *linear* convergence, where the error shrinks by a fixed factor each step.

A second example. The loss $L(x) = \ln(1 + e^{x}) - 0.3x$ has $L'(x) = \sigma(x) - 0.3$, which vanishes at $x^* = \ln(3/7) = -0.8473$, and $L''(x) = \sigma(x)(1 - \sigma(x))$. From $x = 0$ Newton gives $-0.8,\ -0.84687,\ -0.8472978$, with errors $4.7 \times 10^{-2},\ 4.3 \times 10^{-4},\ 3.7 \times 10^{-8}$. Gradient descent with $\eta = 1$ from the same start has errors $0.65,\ 0.50,\ 0.38,\ 0.30,\ 0.23$ after five steps.

```check
question: 'Newton''s method for $x^2 - 9 = 0$ uses $x \leftarrow x - \frac{x^2 - 9}{2x}$. Starting from $x_0 = 5$, what is $x_1$?'
answer: "3.4"
accept: ["3.40", "17/5"]
explanation: 'At $x = 5$: $x^2 - 9 = 16$ and $2x = 10$, so $x_1 = 5 - 16/10 = 3.4$. The next step gives $3.4 - \frac{2.56}{6.8} = 3.0235$, already close to $3$.'
```

## Where Newton fails

The step comes from a local model, and it is only as good as that model.

- **Far from the minimiser.** On the logistic example above, start from $x = 5$ instead. There $L''$ is tiny, so the Newton step is huge: it jumps to $x \approx -99$, and the next step is astronomically large. The model says the loss is a very flat bowl with a minimum far away. A **damped** Newton method takes $\boldsymbol{\theta} + \alpha\mathbf{s}$ with a step fraction $\alpha \in (0, 1]$ chosen by a line search or trust region.
- **Negative curvature.** If $\mathbf{H}$ has a negative eigenvalue, the quadratic model has no minimum, and the Newton step goes to a saddle point or a maximum, since it solves $\nabla = \mathbf{0}$ without caring which kind of point that is. Fixes include adding a multiple of the identity, $(\mathbf{H} + \delta\mathbf{I})\mathbf{s} = -\mathbf{g}$, to force positive definiteness.
- **Cost.** A Hessian for $d$ parameters has $d^2$ entries, and solving a system with it costs about $d^3$ operations. For $d = 10{,}000$ that is already $10^8$ numbers to store; for $d = 10^9$, $10^{18}$, far beyond any memory. Gradient descent needs $O(d)$.

```check
question: 'A model has $d = 10{,}000$ parameters. How many entries does its full Hessian matrix have?'
choices:
  - '$10^4$'
  - '$10^6$'
  - '$10^8$'
  - '$10^{12}$'
answer: 2
explanation: 'The Hessian is a $d \times d$ matrix, so it has $d^2 = (10^4)^2 = 10^8$ entries. Storing it in 32-bit floats takes $400$ MB, and solving with it costs on the order of $d^3 = 10^{12}$ operations.'
```

## Quasi-Newton methods

**Quasi-Newton** methods build a cheap approximation to the Hessian, or its inverse, from the gradients they have already computed. After a step $\mathbf{s}_t = \boldsymbol{\theta}_{t+1} - \boldsymbol{\theta}_t$ the gradient changes by $\mathbf{y}_t = \nabla L(\boldsymbol{\theta}_{t+1}) - \nabla L(\boldsymbol{\theta}_t)$. For a quadratic, $\mathbf{y}_t = \mathbf{H}\mathbf{s}_t$ exactly, so a good approximation $\mathbf{B}$ should satisfy the **secant condition** $\mathbf{B}\mathbf{s}_t = \mathbf{y}_t$. **BFGS** updates $\mathbf{B}$ (or its inverse) by a rank-two correction that satisfies this condition while staying symmetric and positive definite. It needs only gradients, and it converges superlinearly, between linear and quadratic.

It still stores a $d \times d$ matrix. **L-BFGS** stores only the last $m$ pairs $(\mathbf{s}_t, \mathbf{y}_t)$ (often $m \approx 10$ to $20$) and computes the step direction from them with a short recursion, using about $2md$ numbers instead of $d^2$. It is a standard choice for medium-sized smooth problems such as logistic regression with a few million features. In deep learning, noisy mini-batch gradients make the secant pairs unreliable, so first-order methods dominate; quasi-Newton ideas reappear in some preconditioned optimisers.

## Gauss-Newton and Levenberg-Marquardt

For a least-squares loss $L = \tfrac12\sum_i r_i(\boldsymbol{\theta})^2$ with residuals $r_i$, let $\mathbf{J}$ be the Jacobian of the residual vector: the matrix of derivatives $\partial r_i/\partial\theta_j$. The exact Hessian is $\mathbf{J}^\top\mathbf{J} + \sum_i r_i\nabla^2 r_i$. When the residuals are small the second term is small, and dropping it gives the **Gauss-Newton** step

$$\mathbf{s} = -(\mathbf{J}^\top\mathbf{J})^{-1}\mathbf{J}^\top\mathbf{r}.$$

The matrix $\mathbf{J}^\top\mathbf{J}$ is positive semidefinite by construction, needs no second derivatives, and each step is a linear least-squares problem. **Levenberg-Marquardt** damps it, solving $(\mathbf{J}^\top\mathbf{J} + \delta\mathbf{I})\mathbf{s} = -\mathbf{J}^\top\mathbf{r}$: a large $\delta$ gives a short gradient-descent-like step and a small $\delta$ a Gauss-Newton step, and $\delta$ is adapted by whether the loss falls.

For example, fit the one-parameter curve $y = e^{\theta x}$ to the points $x = (0, 1, 2)$, $y = (1,\ 2.7,\ 7.4)$. Start at $\theta = 0.9$, where the loss $\tfrac12\sum r_i^2$ is $0.941$. Gauss-Newton steps give $\theta = 1.0111$ (loss $0.0131$), then $1.00061$ (loss $2.0 \times 10^{-4}$) and $1.00050$, the least-squares fit. It reaches this in three steps, with no learning rate.

## Natural gradient, in outline

A related idea changes the geometry rather than approximating the Hessian. The **natural gradient** preconditions the gradient with the inverse of the Fisher information matrix, a matrix measuring how much the model's predicted distribution moves when each parameter moves. It takes steps that are equally large in the model's outputs, not in the parameters, and is invariant to how the parameters are written down. For some models it coincides with Gauss-Newton. Practical deep-learning variants approximate the matrix by small blocks (the idea behind methods such as K-FAC).

```check
question: 'For a least-squares loss, why is the Gauss-Newton matrix $\mathbf{J}^\top\mathbf{J}$ cheaper than the full Hessian?'
choices:
  - 'It needs only first derivatives of the residuals, so no second derivatives are computed.'
  - 'It is always diagonal.'
  - 'It does not need to be inverted or solved.'
  - 'It has fewer rows than columns.'
answer: 0
explanation: '$\mathbf{J}$ contains first derivatives of the residuals only, whereas the exact Hessian also needs $\sum_i r_i\nabla^2 r_i$. $\mathbf{J}^\top\mathbf{J}$ is not diagonal in general, it still has to be solved with, and its size is $d \times d$ whichever shape $\mathbf{J}$ has.'
```
