---
slug: lagrange-multipliers
title: "Constrained optimisation with Lagrange multipliers"
summary: "Solve equality-constrained problems by finding where the objective's gradient is parallel to the constraint's gradient, build the Lagrangian, and read the multiplier as the sensitivity of the optimal value to the constraint."
estimated_minutes: 25
prerequisites: [optimisation-problems, gradients]
notation: [lagrangian-function, subject-to, optimal-point]
---

Many problems come with a rule the answer must obey: the probabilities must sum to $1$, a weight vector must have length $1$, a budget must be spent exactly. You cannot minimise freely, because the unconstrained minimum usually breaks the rule. The method of **Lagrange multipliers** turns a constrained problem into a system of equations, and it has a geometric meaning that is worth seeing once and remembering.

## The problem and the geometry

We study

$$\min_{\mathbf{x}} f(\mathbf{x}) \quad \text{s.t.} \quad g(\mathbf{x}) = 0.$$

Here $g(\mathbf{x}) = 0$ defines a **constraint surface**: a curve in the plane, a surface in space. Write the gradients as $\nabla f$ and $\nabla g$ (vectors of partial derivatives). Two facts about gradients drive the method:

- $\nabla f$ is perpendicular to the level sets of $f$ (curves along which $f$ is constant) and points in the direction of fastest increase.
- $\nabla g$ is perpendicular to the constraint surface itself, since that surface is a level set of $g$.

Now stand at a point on the constraint surface. You are allowed to move along the surface, so the only motions that matter are the tangent ones. If $\nabla f$ has a component along the surface, sliding that way (or the opposite way) changes $f$ at first order and you can improve. So you can only be stuck when $\nabla f$ has no tangent component: it points entirely along the normal, which means it is parallel to $\nabla g$. At such a point the level set of $f$ **touches the constraint surface tangentially**, instead of crossing it. This gives the condition for a constrained optimum:

$$\nabla f(\mathbf{x}) = -\lambda\,\nabla g(\mathbf{x}) \quad\text{for some number } \lambda, \qquad g(\mathbf{x}) = 0.$$

The number $\lambda$ is the **Lagrange multiplier**. (The sign in front is a convention; many texts write $\nabla f = \lambda\nabla g$ and the multiplier changes sign. This lesson uses the convention that makes the Lagrangian below a sum.)

## The Lagrangian

Package both conditions into one function, the **Lagrangian**,

$$\mathcal{L}(\mathbf{x}, \lambda) = f(\mathbf{x}) + \lambda\,g(\mathbf{x}).$$

Setting its partial derivatives to zero gives exactly the conditions above:

$$\nabla_{\mathbf{x}}\mathcal{L} = \nabla f + \lambda\nabla g = \mathbf{0}, \qquad \frac{\partial\mathcal{L}}{\partial\lambda} = g(\mathbf{x}) = 0.$$

So a constrained problem in $d$ variables becomes an unconstrained **stationarity** problem in $d + 1$ variables. With several constraints $g_1, \ldots, g_k$ use a multiplier for each, $\mathcal{L} = f + \boldsymbol{\lambda}^\top\mathbf{g}$, and the gradients of the constraints must be linearly independent at the solution (a "constraint qualification" that rules out degenerate cases).

## Worked example: minimise on a line

Minimise $f(x, y) = 2x^2 + y^2$ subject to $x + y = 3$. Write the constraint as $g = x + y - 3 = 0$, so

$$\mathcal{L} = 2x^2 + y^2 + \lambda(x + y - 3).$$

The conditions are $\partial_x\mathcal{L} = 4x + \lambda = 0$, $\partial_y\mathcal{L} = 2y + \lambda = 0$ and $x + y = 3$. The first two give $x = -\lambda/4$ and $y = -\lambda/2$. Substituting, $-\tfrac{3\lambda}{4} = 3$, so $\lambda = -4$, $x = 1$, $y = 2$, and $f = 2 + 4 = 6$.

Check by substitution: with $y = 3 - x$ we need to minimise $2x^2 + (3 - x)^2$, whose derivative $4x - 2(3 - x) = 6x - 6$ vanishes at $x = 1$. Same answer. At that point $\nabla f = (4, 4)$ and $\nabla g = (1, 1)$, which are parallel, as the geometry demanded: $\nabla f = 4\nabla g = -\lambda\nabla g$.

Stationarity is a necessary condition. Whether the point is a minimum needs a further argument: here $f$ is convex and the constraint is linear, so the problem is convex and any such point is the global minimum. Without convexity you must compare candidates, or examine second-order conditions on the constraint surface.

```check
question: 'Minimise $x^2 + y^2$ subject to $x + y = 4$. What is the minimum value?'
answer: "8"
accept: ["8.0"]
explanation: 'With $g = x + y - 4$ the conditions $2x + \lambda = 0$ and $2y + \lambda = 0$ give $x = y$. The constraint then gives $x = y = 2$, so $x^2 + y^2 = 8$. The nearest point of the line to the origin is $(2, 2)$, at distance $2\sqrt{2}$, whose square is $8$.'
```

```check
question: 'At a constrained minimum of $f$ on the surface $g(\mathbf{x}) = 0$, which condition holds (assuming $\nabla g \ne \mathbf{0}$)?'
choices:
  - '$\nabla f = \mathbf{0}$'
  - '$\nabla f$ is parallel to $\nabla g$, so it is perpendicular to the constraint surface'
  - '$\nabla f$ is perpendicular to $\nabla g$'
  - '$\nabla f$ points along the constraint surface'
answer: 1
explanation: 'If $\nabla f$ had a component along the surface, a small move along it would change $f$ to first order and the point could be improved. So $\nabla f$ must be entirely normal to the surface, which is the direction of $\nabla g$. The gradient of $f$ need not be zero; the constraint is what holds the point in place.'
```

## The multiplier as a sensitivity

The value $\lambda = -4$ in the example is not just a by-product. Let the constraint be $x + y = c$ and let $f^*(c)$ be the optimal value. The same calculation gives $x = c/3$, $y = 2c/3$ and

$$f^*(c) = 2\left(\tfrac{c}{3}\right)^2 + \left(\tfrac{2c}{3}\right)^2 = \tfrac{2c^2}{3}, \qquad \frac{df^*}{dc} = \frac{4c}{3} = 4 \text{ at } c = 3.$$

So the rate at which the optimal value grows as the constraint is relaxed is $4 = -\lambda$. Moving $c$ from $3$ to $3.01$ raises $f^*$ from $6$ to $6.0401$, change $0.0401$, which matches $4 \times 0.01$. In general, if the constraint is $g(\mathbf{x}) = h(\mathbf{x}) - c$, then $\partial f^*/\partial c = -\lambda$ with this sign convention. The multiplier is a **shadow price**: how much the optimum would improve (here, worsen) per unit of change in the constraint. A large $|\lambda|$ says the constraint is expensive.

```check
question: 'In the example the multiplier is $\lambda = -4$ for the constraint $x + y = 3$, and $\frac{df^*}{dc} = -\lambda = 4$. Using the multiplier alone, about how much does the optimal value grow when the constraint changes to $x + y = 3.5$?'
answer: "2"
accept: ["2.0", "about 2", "~2"]
explanation: 'The first-order estimate is the sensitivity times the change: $4 \times 0.5 = 2$. The exact change is $\frac{2}{3}(3.5^2 - 3^2) = 2.17$, so the estimate is close, because the sensitivity itself changes as $c$ moves.'
```

## More examples

**Maximum entropy.** The entropy of a probability vector $\mathbf{p}$ is $H(\mathbf{p}) = -\sum_i p_i\ln p_i$, a measure of how spread out it is (the information-theory module returns to it). Among distributions on three outcomes, which maximises $H$? Minimise $-H$ subject to $\sum_i p_i = 1$: the stationarity condition is $\ln p_i + 1 + \lambda = 0$ for every $i$, so all $p_i$ are equal and $\mathbf{p} = (\tfrac13, \tfrac13, \tfrac13)$. With no information, spread the probability evenly. Add a second constraint, that the mean over the values $(1, 2, 3)$ is $2.3$. Stationarity becomes $\ln p_i + 1 + \lambda_1 + \lambda_2 x_i = 0$, so $p_i \propto e^{-\lambda_2 x_i}$, a geometric form. Solving numerically for $\lambda_2$ gives $\mathbf{p} = (0.1948,\ 0.3104,\ 0.4948)$, whose mean is $2.30$ and entropy is $1.030$, against $\ln 3 = 1.099$ for the uniform distribution (whose mean is $2$). The constraint costs entropy, and this is the least committal distribution that satisfies it. The softmax-style exponential form arises from exactly this argument.

**Projection onto a sphere.** Find the point on the unit sphere nearest to $\mathbf{q} = (3, 4, 12)$. Minimise $\|\mathbf{x} - \mathbf{q}\|^2$ subject to $g = \|\mathbf{x}\|^2 - 1 = 0$. Stationarity: $2(\mathbf{x} - \mathbf{q}) + 2\lambda\mathbf{x} = \mathbf{0}$, so $\mathbf{x} = \mathbf{q}/(1 + \lambda)$. Then $\|\mathbf{x}\| = 1$ forces $1 + \lambda = \pm\|\mathbf{q}\| = \pm 13$. The nearest point takes $+13$: $\mathbf{x} = \mathbf{q}/13 = (0.2308,\ 0.3077,\ 0.9231)$, found by normalising $\mathbf{q}$. The other root gives the farthest point, $-\mathbf{q}/13$.

**Eigenvectors as constrained optima.** Maximise $\mathbf{x}^\top\mathbf{A}\mathbf{x}$ for a symmetric $\mathbf{A}$ subject to $\|\mathbf{x}\|^2 = 1$. Here $\nabla f = 2\mathbf{A}\mathbf{x}$ and $\nabla g = 2\mathbf{x}$, so stationarity says $\mathbf{A}\mathbf{x} = \mu\mathbf{x}$ for some number $\mu$: the constrained optimum is an eigenvector, and its value $\mathbf{x}^\top\mathbf{A}\mathbf{x}$ is the eigenvalue $\mu$. This is how principal component analysis finds the direction of greatest variance, and the multiplier is, up to sign, the eigenvalue itself.

## Limits to remember

- Stationarity of the Lagrangian is **necessary**, not sufficient. It finds candidates, including maxima and saddles of the constrained problem.
- The method needs the constraint gradients to be independent and nonzero at the solution; otherwise a true optimum can fail the multiplier condition.
- It handles equalities only. Inequalities such as $x \ge 1$ need the extra sign and activity conditions of the next lesson.
