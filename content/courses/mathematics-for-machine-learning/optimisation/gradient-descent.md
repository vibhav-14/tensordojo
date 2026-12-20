---
slug: gradient-descent
title: "Gradient descent"
summary: "Derive the gradient descent update from the first-order model of a loss, choose a step size, analyse convergence on quadratic bowls, and see how the condition number causes zig-zagging and slow progress."
estimated_minutes: 25
prerequisites: [convexity, matrix-norms-and-conditioning]
problems: [linear-regression-gd-step]
labs: [gradient-descent-path]
notation: [gradient-descent-update, learning-rate, condition-number]
readings:
  - kind: book
    title: "Mathematics for Machine Learning"
    authors: ["Marc Peter Deisenroth", "A. Aldo Faisal", "Cheng Soon Ong"]
    year: 2020
    where: "Section 7.1, Optimization Using Gradient Descent"
    url: "https://mml-book.github.io/"
    level: intro
    why: "Gradient descent, step sizes and momentum, in the same notation as the rest of the book."
  - kind: paper
    title: "Optimization Methods for Large-Scale Machine Learning"
    authors: ["Léon Bottou", "Frank E. Curtis", "Jorge Nocedal"]
    year: 2018
    where: "SIAM Review 60(2)"
    url: "https://arxiv.org/abs/1606.04838"
    level: advanced
    why: "A survey of why gradient methods dominate ML, with convergence results for deterministic and stochastic steps."
---

Almost every model in this course family is trained by one idea: stand at the current parameters, find the direction in which the loss falls fastest, take a small step that way, and repeat. This is **gradient descent**. It is simple enough to analyse completely on a quadratic bowl, and that analysis explains most of what goes wrong in practice: steps that are too big, steps that are too small, and training that zig-zags.

## The update rule

Write the training loss as $L(\boldsymbol{\theta})$. Near the current point $\boldsymbol{\theta}_t$ the first-order Taylor model is

$$L(\boldsymbol{\theta}_t + \mathbf{d}) \approx L(\boldsymbol{\theta}_t) + \nabla L(\boldsymbol{\theta}_t)^\top\mathbf{d}.$$

Among all steps of a given length, the dot product $\nabla L^\top\mathbf{d}$ is most negative when $\mathbf{d}$ points opposite the gradient. So we move that way, scaled by a **learning rate** $\eta > 0$:

$$\boldsymbol{\theta}_{t+1} = \boldsymbol{\theta}_t - \eta\,\nabla L(\boldsymbol{\theta}_t).$$

To first order the loss changes by $-\eta\|\nabla L(\boldsymbol{\theta}_t)\|^2$, which is never positive. But "first order" is a promise only for small steps, and choosing $\eta$ is exactly the question of how small is small enough.

### Worked example: one step of linear regression

Fit $\hat{y} = wx + b$ with mean squared error to the points $x = (1, 2, 4)$, $y = (3, 5, 9)$. These lie exactly on the line $y = 2x + 1$, so the best parameters are $w = 2$, $b = 1$. Start at $w = b = 0$ with $\eta = 0.05$. The residuals $r_i = \hat{y}_i - y_i$ are $(-3, -5, -9)$ and the loss is $\frac13(9 + 25 + 81) = 38.33$. The gradients are

$$\frac{\partial L}{\partial w} = \frac{2}{3}\sum_i r_i x_i = \frac{2}{3}(-3 - 10 - 36) = -32.67, \qquad \frac{\partial L}{\partial b} = \frac{2}{3}\sum_i r_i = -11.33.$$

The update gives $w = 0 + 0.05 \cdot 32.67 = 1.633$ and $b = 0.567$. The loss drops to $1.870$. Repeating, the loss after further steps is $0.106$, then $0.0199$, and the parameters approach $(2, 1)$. The practice problem asks you to implement exactly this step in code.

```check
question: 'A loss is $L(\theta) = \theta^2$. Gradient descent starts at $\theta_0 = 3$ with learning rate $\eta = 0.25$. What is $\theta_1$?'
answer: "1.5"
accept: ["3/2", "1.50"]
explanation: 'The gradient is $L''(\theta) = 2\theta$, which is $6$ at $\theta_0 = 3$. The update is $\theta_1 = 3 - 0.25 \cdot 6 = 1.5$.'
```

## Analysis on a quadratic bowl

Take the bowl $f(\mathbf{x}) = \tfrac12(\lambda_1 x_1^2 + \lambda_2 x_2^2)$ with $\lambda_1, \lambda_2 > 0$. The gradient is $(\lambda_1 x_1, \lambda_2 x_2)$, so one step gives

$$x_1 \leftarrow (1 - \eta\lambda_1)\,x_1, \qquad x_2 \leftarrow (1 - \eta\lambda_2)\,x_2.$$

The two coordinates do not interact. Each is multiplied by a fixed factor on every step, and after $t$ steps it has been multiplied by $(1 - \eta\lambda_i)^t$. Everything follows from these factors:

- It converges when both factors lie strictly between $-1$ and $1$, which means $0 < \eta < 2/\lambda_{\max}$.
- A factor between $0$ and $1$ means a smooth approach; a factor between $-1$ and $0$ means each step overshoots the minimum and lands on the other side, a **zig-zag** that still shrinks.
- A factor below $-1$ means every step lands further away than the last: **divergence**.

Use $\lambda = (1, 4)$ and start at $(-4, 2)$, where the loss is $\tfrac12(16 + 16) = 16$. This is the bowl in the lab below.

With $\eta = 0.4$ the factors are $0.6$ and $-0.6$. The points are $(-4, 2) \to (-2.4, -1.2) \to (-1.44, 0.72) \to (-0.864, -0.432)$, the loss is $16,\ 5.76,\ 2.07,\ 0.746$, and each step multiplies it by $0.36$. The second coordinate flips sign every step.

With $\eta = 0.55$ the second factor is $1 - 2.2 = -1.2$, below $-1$. The losses are $16,\ 13.14,\ 16.92,\ 23.95,\ 34.41$: after a brief dip the loss grows and keeps growing. The safe limit here is $2/\lambda_{\max} = 0.5$.

```lab
key: gradient-descent-path
```

Run the lab and try $\eta$ near $0.1$, then $0.4$, then $0.6$. At $\eta = 0.5$ the steep coordinate has factor exactly $-1$, so it bounces between $y = 2$ and $y = -2$ forever, and the loss never falls below $8$.

### The best fixed step and the condition number

Small $\eta$ is safe but slow for the flat direction; large $\eta$ is fast for the flat direction but destabilises the steep one. The best compromise equalises the worst factors, $1 - \eta\lambda_{\min} = -(1 - \eta\lambda_{\max})$, which gives

$$\eta^* = \frac{2}{\lambda_{\min} + \lambda_{\max}}, \qquad \text{error factor per step} = \frac{\lambda_{\max} - \lambda_{\min}}{\lambda_{\max} + \lambda_{\min}} = \frac{\kappa - 1}{\kappa + 1},$$

where $\kappa = \lambda_{\max}/\lambda_{\min}$ is the **condition number** of the Hessian. For $(1, 4)$ the best step is $\eta^* = 0.4$ and the factor is $0.6$. Counting steps until the loss falls below $10^{-6}$ from $(-4, 2)$ gives a U-shaped dependence on $\eta$:

| $\eta$ | 0.05 | 0.1 | 0.2 | 0.3 | 0.4 | 0.45 |
|---|---|---|---|---|---|---|
| steps | 155 | 76 | 36 | 23 | 17 | 36 |

Past the optimum, steps get worse again because the zig-zag in the steep direction decays slowly: at $0.45$ its factor is $-0.8$.

Now make the bowl more ill-conditioned, $\lambda = (1, 100)$, so $\kappa = 100$. The best step is $2/101 \approx 0.0198$, the factor per step is $99/101 \approx 0.980$, and the same task takes $479$ steps instead of $17$. The path is a long **valley**: the steep wall forces a tiny $\eta$, and then the flat floor is crossed at a crawl. The paths zig-zag across the valley while creeping along it. A condition number of $100$ is modest for real losses.

```check
question: 'A quadratic loss has Hessian eigenvalues $2$ and $8$. What is the best fixed learning rate $2/(\lambda_{\min} + \lambda_{\max})$?'
answer: "0.2"
accept: ["1/5", "0.20", ".2"]
explanation: 'With $\lambda_{\min} = 2$ and $\lambda_{\max} = 8$ the best step is $2/(2 + 8) = 0.2$. Both factors are then $1 - 0.2 \cdot 2 = 0.6$ and $1 - 0.2 \cdot 8 = -0.6$, equal in size, so neither direction is the bottleneck.'
```

```check
question: 'A loss $\frac{1}{2}(2x^2 + 10y^2)$ is minimised by gradient descent with a fixed learning rate. Which learning rate makes it diverge?'
choices:
  - '$\eta = 0.05$'
  - '$\eta = 0.15$'
  - '$\eta = 0.19$'
  - '$\eta = 0.25$'
answer: 3
explanation: 'The Hessian eigenvalues are $2$ and $10$, so the iteration converges only for $\eta < 2/10 = 0.2$. At $\eta = 0.25$ the factor for $y$ is $1 - 2.5 = -1.5$, below $-1$, so $y$ grows. The values $0.05$, $0.15$ and $0.19$ all give factors in $(-1, 1)$.'
```

## Beyond quadratics

A general loss behaves like a quadratic bowl locally, with the Hessian's eigenvalues playing the role of the $\lambda_i$. Two standard results make that precise. Suppose $L$ is convex and **$\beta$-smooth**, meaning its Hessian eigenvalues never exceed $\beta$. Then gradient descent with $\eta \le 1/\beta$ satisfies

$$L(\boldsymbol{\theta}_T) - L(\boldsymbol{\theta}^*) \le \frac{\|\boldsymbol{\theta}_0 - \boldsymbol{\theta}^*\|^2}{2\eta T},$$

a sublinear rate: the gap shrinks like $1/T$. If $L$ is also $m$-strongly convex, the gap shrinks by a constant factor per step, a linear rate whose speed is governed by $\kappa = \beta/m$. These results say what to expect on convex problems. For non-convex losses gradient descent still decreases the loss for small enough steps, but it may stop at a saddle point or a poor local minimum.

## Practical matters

**Stopping.** Common rules are a gradient norm below a tolerance, $\|\nabla L\| < \varepsilon$; a loss change below a tolerance; a cap on the number of steps; and, in machine learning, validation loss that has stopped improving (early stopping), which guards against overfitting rather than slow convergence.

**Line search.** Instead of a fixed $\eta$, pick one each step. **Backtracking** starts with a large $\eta$ and halves it until the loss decreases enough, for example until $L(\boldsymbol{\theta} - \eta\mathbf{g}) \le L(\boldsymbol{\theta}) - c\,\eta\|\mathbf{g}\|^2$ with a small constant $c$ such as $10^{-4}$. It spends extra loss evaluations to remove the need to guess $\eta$. In deep learning a fixed schedule is more usual, since each evaluation is expensive.

**Scaling.** Because the condition number controls speed, it pays to make the problem better conditioned: standardise input features so no direction is much steeper than another. A careful change of coordinates, or a method that rescales per parameter (later lessons), attacks the same cause.

```check
question: 'Gradient descent on a quadratic with $\lambda_{\max} = 10$ uses $\eta = 0.15$. The factor for the steepest direction is $1 - \eta\lambda_{\max} = -0.5$. Which description fits?'
choices:
  - 'Each step overshoots the minimum along that direction, but the error still shrinks.'
  - 'The iterates diverge along that direction.'
  - 'The iterates approach smoothly from one side with no overshoot.'
  - 'The iterates stay exactly where they are.'
answer: 0
explanation: 'A factor of $-0.5$ is negative, so each step crosses to the other side of the minimum, and its size is $0.5 < 1$, so the distance halves every step. Smooth one-sided approach needs a factor in $[0, 1)$; divergence needs magnitude above $1$; staying put needs a factor of exactly $1$.'
```
