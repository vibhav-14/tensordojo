---
slug: kkt-and-duality
title: "Inequality constraints, KKT conditions and duality"
summary: "Extend Lagrange multipliers to inequality constraints with the KKT conditions and complementary slackness, build the Lagrangian dual and see weak and strong duality, and recognise these ideas in support vector machines, constrained policy updates and projected gradient methods."
estimated_minutes: 25
prerequisites: [lagrange-multipliers, convexity]
notation: [nonnegative-multiplier, complementary-slackness, dual-function, lagrangian-function, subject-to]
readings:
  - kind: book
    title: "Mathematics for Machine Learning"
    authors: ["Marc Peter Deisenroth", "A. Aldo Faisal", "Cheng Soon Ong"]
    year: 2020
    where: "Section 7.2, Constrained Optimization and Lagrange Multipliers"
    url: "https://mml-book.github.io/"
    level: intro
    why: "Builds the Lagrangian and the dual problem step by step, with ML in mind."
  - kind: book
    title: "Convex Optimization"
    authors: ["Stephen Boyd", "Lieven Vandenberghe"]
    year: 2004
    where: "Chapter 5, Duality"
    url: "https://web.stanford.edu/~boyd/cvxbook/"
    level: advanced
    why: "The full treatment of Lagrange duality, strong duality and the KKT conditions."
---

Equality constraints say what must hold exactly. More often a limit is a bound: a weight must be non-negative, a norm at most $R$, a margin at least $1$. An inequality constraint $g(\mathbf{x}) \le 0$ is either **active** at the solution (the solution sits on its boundary, $g = 0$) or **inactive** (the solution is strictly inside, $g < 0$, and the constraint does nothing). The KKT conditions, named after Karush, Kuhn and Tucker, are Lagrange multipliers with the extra rules that this distinction requires.

## The problem and the KKT conditions

Consider

$$\min_{\mathbf{x}} f(\mathbf{x}) \quad \text{s.t.} \quad g_i(\mathbf{x}) \le 0 \;\; (i = 1, \ldots, m), \qquad h_j(\mathbf{x}) = 0 \;\; (j = 1, \ldots, k).$$

Its Lagrangian has one multiplier per constraint,

$$\mathcal{L}(\mathbf{x}, \boldsymbol{\lambda}, \boldsymbol{\mu}) = f(\mathbf{x}) + \sum_j \lambda_j h_j(\mathbf{x}) + \sum_i \mu_i g_i(\mathbf{x}).$$

A point $\mathbf{x}^*$ with multipliers $(\boldsymbol{\lambda}^*, \boldsymbol{\mu}^*)$ satisfies the **KKT conditions** if:

1. **Stationarity:** $\nabla f(\mathbf{x}^*) + \sum_j\lambda_j\nabla h_j(\mathbf{x}^*) + \sum_i\mu_i\nabla g_i(\mathbf{x}^*) = \mathbf{0}$.
2. **Primal feasibility:** $g_i(\mathbf{x}^*) \le 0$ and $h_j(\mathbf{x}^*) = 0$.
3. **Dual feasibility:** $\mu_i \ge 0$ for every inequality.
4. **Complementary slackness:** $\mu_i\,g_i(\mathbf{x}^*) = 0$ for every $i$.

Under a constraint qualification (a mild regularity condition, such as the gradients of the active constraints being linearly independent), every local minimiser satisfies them. If the problem is **convex** (convex $f$ and $g_i$, affine $h_j$), the KKT conditions are also **sufficient**: any point satisfying them is a global minimiser.

Each condition has a reason.

- **Why $\mu_i \ge 0$.** At a boundary solution the objective would like to go past the boundary into the forbidden region, so $-\nabla f$ points outward, which is the direction of $\nabla g$. Stationarity says $-\nabla f = \mu\nabla g$, so $\mu \ge 0$. If $\mu$ were negative, the objective would be pushing *into* the feasible region, and the constraint would not be holding anything back.
- **Why complementary slackness.** If the constraint is inactive ($g < 0$), it exerts no force, so its multiplier must be $0$. If its multiplier is positive, it must be active ($g = 0$). Either $\mu_i = 0$ or $g_i = 0$ (or both).

## Worked example: an active and an inactive constraint

Minimise $f(x, y) = (x - 2)^2 + (y - 2)^2$, the squared distance to $(2, 2)$, subject to $x + y \le 2$. Write $g = x + y - 2 \le 0$. The Lagrangian is $f + \mu g$, and stationarity gives $2(x - 2) + \mu = 0$ and $2(y - 2) + \mu = 0$, so $x = y = 2 - \mu/2$.

- **Try $\mu = 0$ (inactive).** Then $x = y = 2$, but $g = 2 > 0$ violates the constraint. Rejected.
- **Try $g = 0$ (active).** Then $x + y = 2$ gives $x = y = 1$, so $\mu = 2$, which is $\ge 0$. All four conditions hold.

The solution is $(1, 1)$ with $f = 2$ and $\mu = 2$. The multiplier reads as a sensitivity again: loosening to $x + y \le 2 + \epsilon$ would lower the optimal value by about $2\epsilon$.

Now change the constraint to $x + y \le 6$, so $g = x + y - 6$. The unconstrained minimiser $(2, 2)$ has $g = -2 < 0$, feasible, so take $\mu = 0$. The solution is $(2, 2)$ with $f = 0$: the constraint is inactive and the multiplier vanishes.

```check
question: 'At the solution of a convex problem one constraint $g_1(\mathbf{x}) \le 0$ is strictly satisfied, $g_1(\mathbf{x}^*) < 0$. What does complementary slackness say about its multiplier?'
answer: "0"
accept: ["zero", "mu = 0", "0.0", "it is 0", "it is zero"]
explanation: 'Complementary slackness requires $\mu_1 g_1(\mathbf{x}^*) = 0$. Since $g_1(\mathbf{x}^*) \ne 0$, the multiplier must be $0$: an inactive constraint exerts no force on the solution.'
```

```check
question: 'Minimise $x^2$ subject to $x \ge 1$. Write the constraint as $g(x) = 1 - x \le 0$. At the solution $x^* = 1$, stationarity reads $2x + \mu\,g''(x) = 0$ where $g''(x) = -1$. What is the multiplier $\mu$?'
answer: "2"
accept: ["2.0", "mu = 2"]
explanation: 'Stationarity is $2x^* + \mu\cdot(-1) = 0$, so $\mu = 2x^* = 2$. It is positive, as dual feasibility requires, and the constraint is active ($g = 0$), so complementary slackness holds. This is the "$\nabla f$ is not zero at the boundary" situation from the first lesson, now explained by a force of size $2$.'
```

## Duality

The Lagrangian also gives a way to *bound* the optimal value. For fixed multipliers with $\boldsymbol{\mu} \ge \mathbf{0}$, define the **dual function**

$$q(\boldsymbol{\lambda}, \boldsymbol{\mu}) = \inf_{\mathbf{x}} \mathcal{L}(\mathbf{x}, \boldsymbol{\lambda}, \boldsymbol{\mu}),$$

the lowest value the Lagrangian takes over all $\mathbf{x}$, unconstrained. (Many texts write $g$ for it; here $g_i$ is a constraint.)

**Weak duality.** For every $\boldsymbol{\mu} \ge \mathbf{0}$ and every $\boldsymbol{\lambda}$, $q(\boldsymbol{\lambda}, \boldsymbol{\mu}) \le p^*$, where $p^*$ is the optimal value of the original (the *primal*) problem. Proof in one line: for any feasible $\mathbf{x}$, $h_j = 0$ and $\mu_i g_i \le 0$, so $\mathcal{L}(\mathbf{x}, \boldsymbol{\lambda}, \boldsymbol{\mu}) \le f(\mathbf{x})$; hence $q \le \mathcal{L}(\mathbf{x}) \le f(\mathbf{x})$ for all feasible $\mathbf{x}$, in particular the best one.

The **dual problem** looks for the best bound: maximise $q$ over $\boldsymbol{\mu} \ge \mathbf{0}$ and $\boldsymbol{\lambda}$. Its value $d^*$ satisfies $d^* \le p^*$. The difference $p^* - d^*$ is the **duality gap**. **Strong duality** means the gap is zero. For convex problems it holds under mild conditions, the simplest being **Slater's condition**: some point satisfies every equality constraint and strictly satisfies every inequality constraint (affine inequalities need only hold).

### Worked example: a one-variable dual

Take the problem $\min x^2$ s.t. $1 - x \le 0$ again, with $p^* = 1$. The Lagrangian is $x^2 + \mu(1 - x)$. For fixed $\mu$ its minimum over $x$ is at $2x = \mu$, so $x = \mu/2$ and

$$q(\mu) = \tfrac{\mu^2}{4} + \mu - \tfrac{\mu^2}{2} = \mu - \tfrac{\mu^2}{4}.$$

| $\mu$ | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| $q(\mu)$ | 0 | 0.75 | 1 | 0.75 | 0 |

Every entry is at most $p^* = 1$, as weak duality requires, and the best bound is $q(2) = 1 = p^*$: strong duality, with the maximising multiplier $\mu = 2$ equal to the KKT multiplier found by stationarity. For the distance problem above the dual function is $q(\mu) = 2\mu - \mu^2/2$, which gives $0,\ 1.5,\ 2,\ 1.5$ at $\mu = 0, 1, 2, 3$: it peaks at $q(2) = 2 = p^*$.

The dual is always a concave maximisation problem, whether or not the primal is convex, and it often has fewer or simpler variables. Solving the dual and recovering $\mathbf{x}$ is a standard technique.

```check
question: 'For a minimisation problem, evaluating the dual function at some $\mu \ge 0$ gives $q(\mu) = 0.75$. What does weak duality tell you about the primal optimal value $p^*$?'
choices:
  - '$p^* \ge 0.75$'
  - '$p^* \le 0.75$'
  - '$p^* = 0.75$'
  - 'Nothing, unless the problem is convex.'
answer: 0
explanation: 'Weak duality holds for every problem: $q(\boldsymbol{\mu}) \le p^*$ for each $\boldsymbol{\mu} \ge \mathbf{0}$, so $0.75$ is a lower bound on the optimum. Equality needs strong duality, which can fail, and convexity is not required for the bound.'
```

## Where it shows up in machine learning

**Support vector machines.** The hard-margin SVM separates labelled points $(\mathbf{x}_i, y_i)$, with $y_i = \pm 1$, using the widest margin:

$$\min_{\mathbf{w}, b} \tfrac12\|\mathbf{w}\|^2 \quad \text{s.t.} \quad 1 - y_i(\mathbf{w}^\top\mathbf{x}_i + b) \le 0 \;\; \text{for every } i.$$

Each training point has a multiplier $\mu_i \ge 0$. Stationarity gives $\mathbf{w} = \sum_i\mu_i y_i\mathbf{x}_i$, and complementary slackness says $\mu_i > 0$ only for points sitting exactly on the margin, $y_i(\mathbf{w}^\top\mathbf{x}_i + b) = 1$. Those are the **support vectors**; all other points have $\mu_i = 0$ and do not influence the solution. In the dual problem the data enter only through inner products $\mathbf{x}_i^\top\mathbf{x}_j$, which is what lets kernels replace them.

**Constrained policy optimisation.** In reinforcement learning one may maximise expected reward subject to a bound on expected cost, or on how far a new policy may move from the old one. A common practical recipe is to put the constraint into a Lagrangian and adapt the multiplier: increase $\mu$ while the constraint is violated, decrease it while it has slack. That is a gradient step on the dual problem, and complementary slackness is the signal that tells the multiplier to settle at zero when the constraint is not binding.

**Projected gradient descent.** Sometimes the feasible set $C$ is simple enough that you can project onto it: find the nearest point of $C$. Then run gradient descent, and after each step project back:

$$\boldsymbol{\theta}_{t+1} = \Pi_C\big(\boldsymbol{\theta}_t - \eta\nabla L(\boldsymbol{\theta}_t)\big).$$

For a box $[0, 1]^d$ the projection is clipping each coordinate to $[0, 1]$. Minimise $(x - 2)^2 + (y - 0.4)^2$ over the box, starting from $(0.5, 0.5)$ with $\eta = 0.25$. The gradient is $(-3, 0.2)$, the unprojected step is $(1.25, 0.45)$ and the projected point is $(1, 0.45)$. The next steps give $(1, 0.425)$, $(1, 0.4125)$ and $(1, 0.40625)$, approaching $(1, 0.4)$. The $x$-constraint is active, since it has been clipped to $1$ at every step; the $y$-constraints are never active. That matches the KKT picture: the active constraint pins the coordinate, and the free coordinate descends normally.

```check
question: 'Projected gradient descent on the box $[0, 1]^2$ reaches the unprojected point $(2, -0.5)$. What is its projection onto the box?'
choices:
  - '$(1, 0)$'
  - '$(2, 0)$'
  - '$(1, -0.5)$'
  - '$(0.5, 0.5)$'
answer: 0
explanation: 'Projecting onto a box clips each coordinate separately to $[0, 1]$: $2$ becomes $1$ and $-0.5$ becomes $0$. The point $(1, 0)$ is the nearest point of the box to $(2, -0.5)$. The other choices leave a coordinate outside the box or move a coordinate that was already acceptable.'
```
