---
slug: regularisation-as-optimisation
title: "Regularisation through penalties and constraints"
summary: "Add L2 and L1 penalties to an objective, show that each is equivalent to a norm constraint through the KKT conditions, see geometrically why L1 produces sparse solutions, and connect weight decay and soft thresholding to the optimisers of this module."
estimated_minutes: 25
prerequisites: [kkt-and-duality, norms-and-distances]
notation: [l2-penalty, l1-penalty, soft-threshold-operator, weight-decay-coefficient, norm-l1, norm-l2]
---

A model with enough freedom can fit the noise in its training data. **Regularisation** discourages that by preferring simple parameter vectors, and almost all forms of it can be read as a change to the optimisation problem. You can add a *penalty* to the objective or impose a *constraint* on the parameters. This lesson shows that those are two views of one problem, and uses the geometry to explain why one kind of penalty zeroes parameters out while the other merely shrinks them.

## Penalties: ridge and lasso

Start from a training loss $L(\boldsymbol{\theta})$ and add a term that grows with the size of the parameters, weighted by $\lambda \ge 0$:

$$\min_{\boldsymbol{\theta}} \; L(\boldsymbol{\theta}) + \lambda\|\boldsymbol{\theta}\|_2^2 \qquad \text{(}L_2\text{, ridge)} \qquad\qquad \min_{\boldsymbol{\theta}} \; L(\boldsymbol{\theta}) + \lambda\|\boldsymbol{\theta}\|_1 \qquad \text{(}L_1\text{, lasso)}.$$

Here $\|\boldsymbol{\theta}\|_2^2 = \sum_i\theta_i^2$ and $\|\boldsymbol{\theta}\|_1 = \sum_i|\theta_i|$. The coefficient $\lambda$ is the exchange rate between fitting the data and keeping parameters small: $\lambda = 0$ is no regularisation, and as $\lambda \to \infty$ every parameter is forced to $0$. **Elastic net** uses both, $\lambda_1\|\boldsymbol{\theta}\|_1 + \lambda_2\|\boldsymbol{\theta}\|_2^2$.

### Worked example: one parameter

The simplest case isolates the effect. Suppose the unpenalised problem is $\min_w \tfrac12(w - a)^2$, with solution $w = a$. With an $L_2$ penalty $\lambda w^2$ the derivative is $(w - a) + 2\lambda w = 0$, so

$$w = \frac{a}{1 + 2\lambda}.$$

The answer is the old answer divided by a constant: **proportional shrinkage**. With $a = 3$ and $\lambda = 0.5$, $w = 3/2 = 1.5$.

With an $L_1$ penalty $\lambda|w|$ the absolute value has a kink at $0$. For $w > 0$ the derivative is $(w - a) + \lambda = 0$, so $w = a - \lambda$, valid only if that is positive. For $w < 0$ similarly $w = a + \lambda$. If $|a| \le \lambda$ neither works, and the minimum sits at the kink, $w = 0$. All three cases are one formula, the **soft-thresholding operator**:

$$S_\lambda(a) = \operatorname{sign}(a)\max(|a| - \lambda,\, 0).$$

With $\lambda = 0.5$ and $a = 3$ it gives $2.5$. It shifts every value toward zero by a fixed amount $\lambda$, and any value within $\lambda$ of zero becomes exactly zero. On the vector $\mathbf{a} = (3,\ -0.4,\ 1.2,\ -2)$ with $\lambda = 0.5$:

| | $3$ | $-0.4$ | $1.2$ | $-2$ |
|---|---|---|---|---|
| ridge, $a/(1 + 2\lambda)$ | $1.5$ | $-0.2$ | $0.6$ | $-1$ |
| lasso, $S_{0.5}(a)$ | $2.5$ | $0$ | $0.7$ | $-1.5$ |

Ridge scales everything by $\frac12$ and never produces an exact zero; the lasso shifts by $0.5$ and removes the small entry entirely.

```check
question: 'What is the soft-thresholding value $S_1(-2.5) = \operatorname{sign}(z)\max(|z| - 1, 0)$ at $z = -2.5$?'
answer: "-1.5"
accept: ["−1.5", "-3/2"]
explanation: 'The sign of $-2.5$ is $-1$. The magnitude is $|{-2.5}| - 1 = 1.5$, which is positive, so the max is $1.5$. The result is $-1 \cdot 1.5 = -1.5$.'
```

## Constraints: the same problem in another form

Instead of penalising size, bound it:

$$\min_{\boldsymbol{\theta}} L(\boldsymbol{\theta}) \quad \text{s.t.} \quad \|\boldsymbol{\theta}\|_2^2 \le R^2 \quad \text{or} \quad \|\boldsymbol{\theta}\|_1 \le R.$$

The KKT lesson shows how the two forms relate. The Lagrangian of the constrained problem is $L(\boldsymbol{\theta}) + \mu(\|\boldsymbol{\theta}\|^2 - R^2)$, and for fixed $\mu$ the $\boldsymbol{\theta}$-dependent part is exactly the penalised objective with $\lambda = \mu$. So:

- If a constrained solution has the constraint active, it is the solution of the penalised problem with $\lambda = \mu^*$, the optimal multiplier.
- Conversely, a penalised solution with penalty $\lambda$ solves the constrained problem whose radius is the norm that solution happens to have.

For convex problems every $\lambda \ge 0$ matches some radius $R$ and the correspondence runs the other way, with **larger $\lambda$ corresponding to smaller $R$**. In the one-parameter example above with $a = 3$ and $\lambda = 0.5$, the ridge solution is $w = 1.5$, and the constrained problem $\min\frac12(w - 3)^2$ s.t. $|w| \le 1.5$ also has solution $1.5$, because the unconstrained minimum $3$ is infeasible and the closest allowed point is the boundary. Likewise the lasso solution $2.5$ solves the problem with $|w| \le 2.5$. The multiplier is the shadow price of the budget on the size of the parameters.

## Why $L_1$ gives sparse solutions

Picture the problem in two parameters. The loss has elliptical level sets around the unconstrained minimiser; the constraint region is a ball of the chosen norm. The solution is the first point where an expanding level set touches the ball (the tangency picture of the Lagrange lesson).

- The $L_2$ ball is a disc. It has no corners, so tangency can happen at any point of its boundary, and generically both coordinates are nonzero.
- The $L_1$ ball is a diamond with corners on the axes, where one coordinate is exactly zero. A level set expanding from a point away from the axes will usually touch a corner first, since the corner sticks out.

A concrete case. Take the loss $\|\boldsymbol{\theta} - \mathbf{c}\|^2$ with $\mathbf{c} = (2, 0.5)$ (circular level sets) and the constraint radius $1$.

- Over the $L_2$ disc, the nearest point is $\mathbf{c}/\|\mathbf{c}\| = (0.970,\ 0.243)$. Both coordinates are nonzero.
- Over the $L_1$ diamond, the nearest point is the corner $(1, 0)$. Check against the edge: the closest point of the line $\theta_1 + \theta_2 = 1$ to $\mathbf{c}$ is $(1.25, -0.25)$, which lies off the edge, because $\theta_2 < 0$, so the nearest point of the diamond is its vertex. The second coordinate is exactly zero.

In high dimensions the $L_1$ ball has many such corners and edges where several coordinates vanish. That is why the lasso selects features: coefficients whose evidence is weaker than $\lambda$ are set to zero, and the rest are shrunk. Sparse solutions use fewer features and are easier to interpret. Ridge keeps every coordinate, which is usually better when many features each contribute a little, such as correlated features.

```check
question: 'Which penalty typically sets some parameters to exactly zero?'
choices:
  - 'The $L_2$ penalty $\lambda\|\boldsymbol{\theta}\|_2^2$, because it is smooth at zero.'
  - 'The $L_1$ penalty $\lambda\|\boldsymbol{\theta}\|_1$, because its kink at zero lets the optimum sit exactly on the axes.'
  - 'Both, equally.'
  - 'Neither; only constraints can produce exact zeros.'
answer: 1
explanation: 'The $L_1$ penalty is not differentiable at $0$. For a small gradient the penalty term dominates and the minimum stays at the kink, which is soft-thresholding. The $L_2$ penalty has gradient $2\lambda\theta$, which is zero only at zero, so it shrinks without reaching zero except by coincidence. The constraint view of the $L_1$ ball shows the same effect through its corners.'
```

## Weight decay

For an $L_2$ penalty written $\frac{\lambda}{2}\|\boldsymbol{\theta}\|^2$ the gradient of the penalty is $\lambda\boldsymbol{\theta}$, and a gradient descent step on $L + \frac{\lambda}{2}\|\boldsymbol{\theta}\|^2$ is

$$\boldsymbol{\theta}_{t+1} = \boldsymbol{\theta}_t - \eta\big(\nabla L + \lambda\boldsymbol{\theta}_t\big) = (1 - \eta\lambda)\,\boldsymbol{\theta}_t - \eta\nabla L(\boldsymbol{\theta}_t).$$

So shrinking the weights by the factor $(1 - \eta\lambda)$ each step, called **weight decay**, is the same thing as an $L_2$ penalty. (With the penalty written $\lambda\|\boldsymbol{\theta}\|^2$ the factor becomes $1 - 2\eta\lambda$, so always check the convention.) For $\boldsymbol{\theta} = (2, -1)$, $\eta = 0.1$, $\lambda = 0.5$ and loss gradient $(0.3, 0.1)$, both forms give $(1.87,\ -0.96)$.

The two views agree for plain SGD but diverge for adaptive methods. In Adam an $L_2$ term inside the gradient is rescaled by $1/\sqrt{\hat{v}}$ like any other gradient, so parameters with small gradients are decayed far more than the rest. AdamW applies the decay term $\eta\lambda\boldsymbol{\theta}$ outside the adaptive scaling, which restores the meaning "shrink every weight by the same proportion." In large-model training this decoupled form is the standard choice.

```check
question: 'Weight decay on a parameter with no loss gradient: $\theta = 4$, learning rate $\eta = 0.1$ and penalty $\frac{\lambda}{2}\|\theta\|^2$ with $\lambda = 0.5$. What is $\theta$ after one SGD step?'
answer: "3.8"
accept: ["3.80", "19/5"]
explanation: 'The update is $\theta \leftarrow (1 - \eta\lambda)\theta - \eta\nabla L$. With $\nabla L = 0$ this is $(1 - 0.05) \cdot 4 = 3.8$.'
```

## Proximal steps, in outline

The $L_1$ penalty is not differentiable at zero, so plain gradient descent on it wobbles around zero but never lands exactly on it. **Proximal gradient descent** handles the two terms separately. Take a gradient step on the smooth loss $L$, then apply the soft-threshold operator, with the threshold scaled by the step size:

$$\boldsymbol{\theta}_{t+1} = S_{\eta\lambda}\big(\boldsymbol{\theta}_t - \eta\nabla L(\boldsymbol{\theta}_t)\big),$$

with $S$ applied to each coordinate. Example: $\boldsymbol{\theta} = (1,\ -0.05,\ 0.5)$, gradient $(0.2,\ -0.1,\ 0.1)$, $\eta = 0.5$ and $\lambda = 0.2$. The gradient step gives $(0.9,\ 0,\ 0.45)$ and the threshold is $\eta\lambda = 0.1$, so the new point is $(0.8,\ 0,\ 0.35)$. The small coordinate is exactly zero. This update is known as ISTA; accelerated variants add momentum to it.

Penalties and constraints are the common vocabulary of a good deal of machine learning. The statistics module later shows that the $L_2$ penalty is what a Gaussian prior on the parameters amounts to (MAP estimation). The tools of this lesson, Lagrangians, multipliers and projections, also underlie the other regularisers you will meet, from early stopping to explicit norm bounds on layers.

```check
question: 'A model is trained with a norm constraint $\|\boldsymbol{\theta}\| \le R$, and the same model is trained with the penalty form of the problem. Making the penalty weight $\lambda$ larger corresponds to what change in the constraint?'
choices:
  - 'A larger radius $R$, so the model is allowed bigger parameters.'
  - 'A smaller radius $R$, so the model is held to smaller parameters.'
  - 'No change, since $\lambda$ and $R$ are unrelated.'
  - 'The constraint becomes an equality.'
answer: 1
explanation: 'A bigger penalty weight charges more for large parameters, so the solution has a smaller norm, which is the solution of the constrained problem with a smaller $R$. The multiplier of an active constraint equals $\lambda$, and a more valuable (tighter) budget has a higher price.'
```
