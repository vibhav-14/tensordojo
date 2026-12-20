---
slug: convexity
title: "Convex sets and convex functions"
summary: "Recognise convex sets and convex functions, test convexity with the chord, derivative and Hessian criteria, see why every local minimum of a convex function is global, and apply Jensen's inequality."
estimated_minutes: 25
prerequisites: [optimisation-problems]
problems: [binary-cross-entropy]
notation: [convexity-inequality, jensen-inequality, positive-semidefinite, positive-definite]
readings:
  - kind: book
    title: "Mathematics for Machine Learning"
    authors: ["Marc Peter Deisenroth", "A. Aldo Faisal", "Cheng Soon Ong"]
    year: 2020
    where: "Section 7.3, Convex Optimization"
    url: "https://mml-book.github.io/"
    level: intro
    why: "A short ML-oriented introduction to convex sets, convex functions and why they make optimisation easy."
  - kind: book
    title: "Convex Optimization"
    authors: ["Stephen Boyd", "Lieven Vandenberghe"]
    year: 2004
    where: "Chapter 3, Convex functions"
    url: "https://web.stanford.edu/~boyd/cvxbook/"
    level: core
    why: "The standard reference: every convexity test, the operations that preserve it, and many examples."
---

The last lesson ended with a warning: a local minimum may not be the best one. There is a large and useful class of problems where that warning does not apply, because every local minimum is already global. Those are the **convex** problems. Linear regression and logistic regression belong to it; deep networks do not. Knowing which side of the line you are on tells you how much to trust an optimiser.

## Convex sets

A set $C$ is **convex** if the straight segment between any two of its points lies inside it. Formally, for all $\mathbf{x}, \mathbf{y} \in C$ and all $\lambda \in [0, 1]$,

$$\lambda\mathbf{x} + (1 - \lambda)\mathbf{y} \in C.$$

As $\lambda$ runs from $1$ to $0$, the point $\lambda\mathbf{x} + (1 - \lambda)\mathbf{y}$ slides from $\mathbf{x}$ to $\mathbf{y}$ along the segment. Discs, balls, half-planes, hyperplanes, boxes and the $L_1$ and $L_2$ norm balls are convex. An intersection of convex sets is convex, so a feasible set cut out by linear inequalities (a polyhedron) is convex too.

A ring is not. Take the annulus $1 \le \|\mathbf{x}\| \le 3$ in the plane, and the points $(-2, 0)$ and $(2, 0)$ in it. Their midpoint is the origin, which has norm $0 < 1$ and lies in the hole.

```check
question: 'Which of these subsets of the plane is NOT convex?'
choices:
  - 'the unit disc $\{\mathbf{x} : \|\mathbf{x}\| \le 1\}$'
  - 'the half-plane $\{(x, y) : x + y \ge 2\}$'
  - 'the ring $\{\mathbf{x} : 1 \le \|\mathbf{x}\| \le 3\}$'
  - 'the square $[0, 1] \times [0, 1]$'
answer: 2
explanation: 'The points $(-2, 0)$ and $(2, 0)$ are in the ring, but their midpoint $(0, 0)$ is in the hole. The disc, the half-plane and the square contain every segment between their own points.'
```

## Convex functions

A function $f$ is **convex** if its domain is convex and, for all $\mathbf{x}, \mathbf{y}$ in it and $\lambda \in [0, 1]$,

$$f(\lambda\mathbf{x} + (1 - \lambda)\mathbf{y}) \le \lambda f(\mathbf{x}) + (1 - \lambda)f(\mathbf{y}).$$

The right side is the height of the **chord**, the straight line joining the points $(\mathbf{x}, f(\mathbf{x}))$ and $(\mathbf{y}, f(\mathbf{y}))$ on the graph. The left side is the height of the graph itself in between. Convex means the graph never rises above any of its chords. It is **strictly convex** if the inequality is strict whenever $\mathbf{x} \ne \mathbf{y}$ and $0 < \lambda < 1$. A function is **concave** if $-f$ is convex.

Test $f(x) = x^2$ with $x = 1$, $y = 5$ and $\lambda = 0.4$. The blend is $0.4(1) + 0.6(5) = 3.4$. Then $f(3.4) = 11.56$, while the chord height is $0.4(1) + 0.6(25) = 15.4$, and $11.56 \le 15.4$ as required.

Now test $f(x) = x^3$ with $x = -2$, $y = 0$ and $\lambda = 0.5$. The blend is $-1$, so $f(-1) = -1$, but the chord height is $0.5(-8) + 0.5(0) = -4$. Since $-1 > -4$ the graph rises above its chord, so $x^3$ is not convex on all of $\mathbb{R}$. (It is convex on $x \ge 0$.)

## Tests using derivatives

Checking the chord inequality for every pair of points is impractical. For differentiable functions there are two better tests.

**First-order condition.** $f$ is convex exactly when its graph lies above every tangent:

$$f(\mathbf{y}) \ge f(\mathbf{x}) + \nabla f(\mathbf{x})^\top(\mathbf{y} - \mathbf{x}) \quad \text{for all } \mathbf{x}, \mathbf{y}.$$

The right side is the linear approximation at $\mathbf{x}$, so convexity says the linear approximation always underestimates. A consequence: if $\nabla f(\mathbf{x}^*) = \mathbf{0}$, the right side is $f(\mathbf{x}^*)$ and so $f(\mathbf{y}) \ge f(\mathbf{x}^*)$ for every $\mathbf{y}$. For a convex function, **a critical point is a global minimiser**.

**Second-order condition.** A twice-differentiable $f$ of one variable is convex exactly when $f''(x) \ge 0$ everywhere. In several variables, $f$ is convex exactly when the Hessian $\mathbf{H}(\mathbf{x})$ is positive semidefinite at every $\mathbf{x}$. If $\mathbf{H}$ is positive definite everywhere, $f$ is strictly convex. The converse fails: $f(x) = x^4$ is strictly convex although $f''(0) = 0$.

### Worked example: a Hessian test

Let $f(x, y) = x^2 + 4xy + y^2$. Its Hessian is the constant matrix $\begin{pmatrix} 2 & 4 \\ 4 & 2 \end{pmatrix}$. Its determinant is $4 - 16 = -12 < 0$, so one eigenvalue is negative; they are $6$ and $-2$. The function is not convex: along the direction $(1, -1)$ it equals $x^2 - 4x^2 + x^2 = -2x^2$, a downward parabola. Positive diagonal entries are not enough; the off-diagonal terms matter.

Change the middle term to get $f(x, y) = x^2 + 2xy + 3y^2$. The Hessian is $\begin{pmatrix} 2 & 2 \\ 2 & 6 \end{pmatrix}$, with determinant $12 - 4 = 8 > 0$ and trace $8 > 0$. Both eigenvalues are positive, so this $f$ is strictly convex.

```check
question: 'The function $f(x, y) = x^2 + 4xy + y^2$ has Hessian $\begin{pmatrix} 2 & 4 \\ 4 & 2 \end{pmatrix}$, with eigenvalues $6$ and $-2$. What follows?'
choices:
  - 'It is convex, because both diagonal entries are positive.'
  - 'It is not convex, because the Hessian has a negative eigenvalue.'
  - 'It is convex, because the trace is positive.'
  - 'It is concave, because one eigenvalue is negative.'
answer: 1
explanation: 'Convexity needs the Hessian to be positive semidefinite everywhere, which means every eigenvalue is at least $0$. The eigenvalue $-2$ rules that out. Positive diagonal entries and a positive trace do not suffice. It is not concave either, since the other eigenvalue, $6$, is positive.'
```

## Strong convexity

Many results need a quantitative version. A function is **$m$-strongly convex** ($m > 0$) if $f(\mathbf{x}) - \tfrac{m}{2}\|\mathbf{x}\|^2$ is still convex, which for twice-differentiable $f$ means every eigenvalue of $\mathbf{H}$ is at least $m$. Strong convexity forces a bowl shape with a unique minimiser and curvature bounded away from zero.

Least-squares regression is a good example. For $L(\mathbf{w}) = \frac{1}{n}\|\mathbf{X}\mathbf{w} - \mathbf{y}\|^2$ the Hessian is $\frac{2}{n}\mathbf{X}^\top\mathbf{X}$, which is positive semidefinite for any $\mathbf{X}$, so $L$ is always convex. With $\mathbf{X} = \begin{pmatrix} 1 & 2 \\ 3 & 4 \\ 5 & 6 \end{pmatrix}$ the Hessian is about $\begin{pmatrix} 23.3 & 29.3 \\ 29.3 & 37.3 \end{pmatrix}$ with eigenvalues $0.176$ and $60.49$. Both are positive, so $L$ is strongly convex with $m = 0.176$. The ratio of the largest to the smallest eigenvalue, about $343$, is the condition number that will govern how fast gradient descent runs. If two columns of $\mathbf{X}$ were identical, an eigenvalue would be $0$ and the minimiser would no longer be unique.

## Local minima are global

The reason convexity matters is this. **Claim:** if $f$ is convex, every local minimiser is a global minimiser.

*Proof.* Suppose $\mathbf{x}$ is a local minimiser but some $\mathbf{y}$ has $f(\mathbf{y}) < f(\mathbf{x})$. For $\lambda$ close to $1$, the point $\mathbf{z} = \lambda\mathbf{x} + (1 - \lambda)\mathbf{y}$ is as close to $\mathbf{x}$ as we like, and convexity gives $f(\mathbf{z}) \le \lambda f(\mathbf{x}) + (1 - \lambda)f(\mathbf{y}) < f(\mathbf{x})$. So there are points arbitrarily near $\mathbf{x}$ with lower value, contradicting local minimality. $\blacksquare$

For a strictly convex function the global minimiser, if it exists, is unique. A convex problem needs the objective **and** the feasible set to be convex, and then the same conclusion holds.

## Building convex functions

You rarely check the definition directly. Instead, build functions from pieces known to be convex:

- A sum of convex functions is convex, and so is a non-negative multiple $c f$ with $c \ge 0$.
- If $f$ is convex then $\mathbf{x} \mapsto f(\mathbf{A}\mathbf{x} + \mathbf{b})$ is convex: composing with an affine map preserves convexity.
- The pointwise maximum of convex functions is convex. This makes $\max(0, x)$ (ReLU), $|x|$ and the hinge loss convex.
- Every norm is convex, and so is log-sum-exp, the smoothed maximum from the exponential-and-log lesson.

Take the logistic loss for one example with label $+1$ and logit $z$, $\ell(z) = \ln(1 + e^{-z})$. Its second derivative is $\sigma(z)\,\sigma(-z)$, where $\sigma$ is the sigmoid; this is $0.25$ at $z = 0$ and about $0.105$ at $z = \pm 2$, positive everywhere, so $\ell$ is convex in the logit. The logit of a linear model is $\mathbf{w}^\top\mathbf{x} + b$, which is affine in the parameters, so the cross-entropy loss of logistic regression is a sum of convex functions composed with affine maps: convex in $(\mathbf{w}, b)$. That is why logistic regression has no bad local minima. The binary cross-entropy problem in the practice set computes this loss from predicted probabilities. As a function of the probability $p$ the pieces $-\ln p$ and $-\ln(1 - p)$ are convex as well.

## A non-convex example

Neural networks lose convexity because they compose parameters multiplicatively. Take the two-parameter "network" $\hat{y} = w_1 w_2$ with target $1$ and loss $L(w_1, w_2) = (w_1 w_2 - 1)^2$. The points $(1, 1)$ and $(-1, -1)$ both have loss $0$, so both are global minimisers. Their midpoint $(0, 0)$ has loss $1$, above the chord height of $0$, so $L$ violates the convexity inequality. At the origin the Hessian is $\begin{pmatrix} 0 & -2 \\ -2 & 0 \end{pmatrix}$ with eigenvalues $\pm 2$: a saddle. Real networks have far more of these symmetries and saddles. For them, a good optimiser finds a good solution in practice, but there is no general guarantee that it is the best one.

## Jensen's inequality

Convexity says something about averages. Let $X$ be a quantity that takes finitely many values $x_k$ with probabilities $p_k$, and write $\mathbb{E}[X] = \sum_k p_k x_k$ for its expected value, the probability-weighted average. **Jensen's inequality** says that for convex $f$,

$$\mathbb{E}[f(X)] \ge f(\mathbb{E}[X]).$$

With two values it is the chord inequality; with more it follows by repeating the argument. For $f(x) = x^2$ and $X$ taking the values $1, 2, 6$ with probabilities $0.5, 0.25, 0.25$: $\mathbb{E}[X] = 0.5 + 0.5 + 1.5 = 2.5$, so $f(\mathbb{E}[X]) = 6.25$, while $\mathbb{E}[X^2] = 0.5 + 1 + 9 = 10.5$. The gap, $4.25$, is the variance of $X$. For concave functions such as $\ln$ the inequality reverses, $\mathbb{E}[\ln X] \le \ln\mathbb{E}[X]$. Jensen's inequality is the standard way to turn an average inside a logarithm or a loss into a bound.

```check
question: '$X$ equals $0$ or $4$, each with probability $\frac{1}{2}$. With the convex function $f(x) = x^2$, what is the Jensen gap $\mathbb{E}[f(X)] - f(\mathbb{E}[X])$?'
answer: "4"
accept: ["4.0"]
explanation: 'We have $\mathbb{E}[X] = 2$, so $f(\mathbb{E}[X]) = 4$. And $\mathbb{E}[X^2] = \frac{1}{2}(0) + \frac{1}{2}(16) = 8$. The gap is $8 - 4 = 4$, which is non-negative as Jensen''s inequality requires.'
```

```check
question: 'A training loss is convex in the parameters and gradient descent reaches a point with $\nabla L = \mathbf{0}$. What can you conclude?'
choices:
  - 'It is a global minimiser.'
  - 'It is a local minimiser that might not be global.'
  - 'It could be a saddle point.'
  - 'Nothing, since a critical point only gives a necessary condition.'
answer: 0
explanation: 'For a convex differentiable function the first-order condition gives $f(\mathbf{y}) \ge f(\mathbf{x}^*) + \nabla f(\mathbf{x}^*)^\top(\mathbf{y} - \mathbf{x}^*) = f(\mathbf{x}^*)$ for every $\mathbf{y}$, so a critical point is a global minimiser. Saddles cannot occur for convex functions, and for convex functions the necessary condition is also sufficient.'
```
