---
slug: optimisation-problems
title: "Objectives, constraints and critical points"
summary: "Formulate an optimisation problem with variables, an objective and constraints, find critical points with the gradient, classify them with second-order information, and tell local from global and attained from unattained optima."
estimated_minutes: 20
prerequisites: [argmax-and-argmin, quadratic-forms, hessians]
notation: [minimise-over-set, optimal-point, subject-to, empirical-risk-objective]
---

Training a model means choosing numbers, the parameters, so that some measure of error is as small as possible. That sentence is already an optimisation problem, and the rest of this module is about solving problems of that shape. This lesson fixes the vocabulary and the first tools: what a problem consists of, where its candidate solutions are, and how to tell a minimum from a maximum or a saddle.

## The anatomy of a problem

An **optimisation problem** has three parts.

- **Decision variables** $\mathbf{x} \in \mathbb{R}^d$: the things you are free to choose. In machine learning these are the parameters $\boldsymbol{\theta}$.
- An **objective** $f(\mathbf{x})$: one number to make small. (Maximising $f$ is the same as minimising $-f$, so we only ever write minimisation.)
- **Constraints**: conditions the choice must satisfy, such as $g(\mathbf{x}) = 0$ or $h(\mathbf{x}) \le 0$.

The points that satisfy every constraint form the **feasible set** $\mathcal{X}$. A problem is written

$$\min_{\mathbf{x} \in \mathcal{X}} f(\mathbf{x}) \qquad\text{or}\qquad \min_{\mathbf{x}} f(\mathbf{x}) \;\; \text{s.t.} \;\; g(\mathbf{x}) = 0,\; h(\mathbf{x}) \le 0.$$

A point $\mathbf{x}^*$ is a **global minimiser** if $f(\mathbf{x}^*) \le f(\mathbf{x})$ for every feasible $\mathbf{x}$; the number $f(\mathbf{x}^*)$ is the **minimum value**. This is the $\operatorname{arg\,min}$ of the language-of-mathematics module: $\mathbf{x}^*$ is the argument, and $f(\mathbf{x}^*)$ is the value. When there are no constraints the problem is **unconstrained** and $\mathcal{X} = \mathbb{R}^d$.

### Training as an optimisation problem

Given $n$ training examples, let $\ell_i(\boldsymbol{\theta})$ be the loss the parameters incur on example $i$. **Empirical risk minimisation** chooses the parameters that minimise the average:

$$\min_{\boldsymbol{\theta}} \; L(\boldsymbol{\theta}) = \frac{1}{n}\sum_{i=1}^{n} \ell_i(\boldsymbol{\theta}).$$

Take the one-parameter model $\hat{y} = \theta x$ with squared error, and the data $x = (1, 2)$, $y = (2, 3)$. Then

$$L(\theta) = \tfrac12\big[(\theta - 2)^2 + (2\theta - 3)^2\big], \qquad L'(\theta) = (\theta - 2) + 2(2\theta - 3) = 5\theta - 8.$$

Setting $L'(\theta) = 0$ gives $\theta^* = 1.6$. The slope is negative to the left of $1.6$ and positive to the right, so the loss falls and then rises: a minimum.

```check
question: 'Using the data $x = (1, 2)$, $y = (2, 3)$ and the model $\hat{y} = \theta x$ with squared error, which $\theta$ minimises the average loss $L(\theta) = \frac{1}{2}\big[(\theta - 2)^2 + (2\theta - 3)^2\big]$?'
answer: "1.6"
accept: ["8/5", "1.60"]
explanation: 'The derivative is $L''(\theta) = (\theta - 2) + 2(2\theta - 3) = 5\theta - 8$, which is zero at $\theta = 8/5 = 1.6$. The second derivative is $5 > 0$, so this is a minimum.'
```

## Critical points

Let $\nabla f(\mathbf{x})$ be the **gradient**, the vector of the $d$ partial derivatives of $f$. For an unconstrained problem the first fact to use is the **first-order necessary condition**:

$$\mathbf{x}^* \text{ is a local minimiser (and } f \text{ is differentiable)} \;\Longrightarrow\; \nabla f(\mathbf{x}^*) = \mathbf{0}.$$

Why? If the gradient were not zero, a small step in the direction $-\nabla f$ would lower $f$ to first order, so $\mathbf{x}^*$ would not be a minimum. A point with $\nabla f = \mathbf{0}$ is a **critical point** (or stationary point). The condition is only necessary: maxima and saddles are critical points too, so a critical point is a candidate, not an answer.

## Local versus global

A point is a **local minimiser** if $f(\mathbf{x}^*) \le f(\mathbf{x})$ for all feasible $\mathbf{x}$ in some small ball around it, and a **global minimiser** if that holds everywhere. Every global minimiser is local; the converse can fail badly.

Take $f(x) = x^4 - 2x^2 + 0.5x$. Its derivative $4x^3 - 4x + 0.5$ has three roots, found numerically:

| critical point $x$ | $f(x)$ | $f''(x) = 12x^2 - 4$ | type |
|---|---|---|---|
| $-1.0575$ | $-1.5148$ | $9.42$ | global minimum |
| $0.1271$ | $0.0315$ | $-3.81$ | local maximum |
| $0.9304$ | $-0.5167$ | $6.39$ | local minimum only |

A gradient-based method started near $x = 1$ settles at $0.9304$ and reports success, although $-1.0575$ is better. Whether an algorithm can be trusted to find a global minimiser depends on the shape of the problem, which is the subject of the next lesson.

## Second-order conditions

The gradient says the surface is flat; the **Hessian** $\mathbf{H}$, the symmetric matrix of second partial derivatives, says how it curves. At a critical point:

- If $\mathbf{H}$ is positive definite (all eigenvalues $> 0$), the point is a strict local minimum.
- If $\mathbf{H}$ is negative definite (all eigenvalues $< 0$), it is a strict local maximum.
- If $\mathbf{H}$ has both positive and negative eigenvalues, it is a **saddle point**: a minimum along some directions and a maximum along others.
- If $\mathbf{H}$ is only semidefinite (some eigenvalue is $0$), the test is inconclusive. Compare $x^4$, which has a minimum at $0$, with $x^3$, which has none; both have $f' = f'' = 0$ there.

For a necessary condition, a local minimiser must have $\mathbf{H}$ positive semidefinite. These are the definiteness ideas of the quadratic-forms lesson: the second-order Taylor model near a critical point is $f(\mathbf{x}^* + \mathbf{d}) \approx f(\mathbf{x}^*) + \tfrac12\mathbf{d}^\top\mathbf{H}\mathbf{d}$, a quadratic form in the displacement $\mathbf{d}$.

### Worked example: classify the critical points

Let $f(x, y) = x^3 - 3x + y^2$. The gradient is $(3x^2 - 3,\; 2y)$, which is zero when $x = \pm 1$ and $y = 0$. The Hessian is diagonal:

$$\mathbf{H} = \begin{pmatrix} 6x & 0 \\ 0 & 2 \end{pmatrix}.$$

At $(1, 0)$ the eigenvalues are $6$ and $2$, both positive: a local minimum with $f = -2$. At $(-1, 0)$ they are $-6$ and $2$, mixed signs: a saddle with $f = 2$. And $(1, 0)$ is not a global minimum, since $f(x, 0) = x^3 - 3x \to -\infty$ as $x \to -\infty$.

```check
question: 'The function $f(x, y) = 3x^2 - y^2 + 6x$ has gradient $(6x + 6,\; -2y)$ and Hessian $\mathrm{diag}(6, -2)$. What kind of point is its critical point $(-1, 0)$?'
choices:
  - 'a local minimum'
  - 'a local maximum'
  - 'a saddle point'
  - 'the test is inconclusive'
answer: 2
explanation: 'The Hessian has eigenvalues $6 > 0$ and $-2 < 0$. The surface curves up along $x$ and down along $y$, which is the definition of a saddle. Neither a minimum nor a maximum fits because the eigenvalues have different signs, and the test is inconclusive only when an eigenvalue is exactly zero.'
```

Saddles matter in machine learning. A neural network loss has millions of directions, and at a typical critical point some of them curve down. Gradients there are near zero, so training can slow to a crawl even though the point is not a minimum.

## When there is no minimiser

Not every problem has a solution. Three things can happen:

- **Unbounded below.** $f(x) = -x$ has no lowest value on $\mathbb{R}$.
- **Bounded but not attained.** $f(x) = e^{-x}$ is always positive and gets arbitrarily close to $0$, but never reaches it. The greatest lower bound, the infimum from the bounds lesson, is $0$ and no $x$ achieves it. Logistic regression on perfectly separable data behaves like this: the loss keeps falling as the weights grow without limit.
- **Constrained to an open set.** $\min x$ over $x > 0$ has infimum $0$ and no minimiser.

A continuous function on a closed and bounded feasible set always attains its minimum (the extreme value theorem), which is one reason constraints and bounded parameter ranges are convenient.

```check
question: 'Consider minimising $f(x) = e^{-x}$ over all real $x$. Which statement is correct?'
choices:
  - 'The minimum is $0$, attained at $x = 0$.'
  - 'The minimum is $1$, attained at $x = 0$.'
  - 'The infimum is $0$, but no $x$ attains it, so there is no minimiser.'
  - 'The function is unbounded below.'
answer: 2
explanation: 'We have $e^{-x} > 0$ for every $x$, and $e^{-x} \to 0$ as $x \to \infty$, so the infimum is $0$. No finite $x$ gives exactly $0$, so it is never attained. At $x = 0$ the value is $1$, which is not the lowest, and the function is bounded below by $0$.'
```

## Constraints change the rules

With constraints the minimiser need not be a critical point at all. Minimise $f(x) = x^2$ subject to $x \ge 1$. The solution is $x^* = 1$, yet $f'(1) = 2 \ne 0$. The unconstrained minimum $x = 0$ is infeasible, so the best feasible point sits on the boundary, pressed against the constraint. At such a point the correct statement is not "the gradient vanishes" but "the gradient is balanced by the constraint". Making that precise takes Lagrange multipliers and the KKT conditions, later in this module.

## Where this goes

The workflow for every optimiser you will meet is the same: write the objective, check what is feasible, and look for points where the first-order condition holds. Then ask which of them are minima, and whether a local minimum is good enough. Much of what follows is about conditions under which the answer to the last question is yes.
