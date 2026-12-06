---
slug: bounds-and-boundaries
title: "Bounds, suprema and boundary points"
summary: "Tell a maximum from a supremum and a minimum from an infimum, classify points as interior or boundary points, and see why an optimum may sit on an edge or never be reached."
estimated_minutes: 20
prerequisites: [reading-set-notation]
notation: [supremum, infimum, maximum, minimum, interior, boundary, closure, open-ball]
---

Optimisation asks for the best value of something: the smallest loss, the largest margin. Before it can work, you have to know whether a best value exists and where it sits. This lesson gives the vocabulary for that question. It covers the difference between the largest member of a set and its least upper bound, and a way of describing the edge of a set precisely.

## Bounds

Let $S$ be a set of real numbers. A number $u$ is an **upper bound** of $S$ if $x \le u$ for every $x \in S$. A number $\ell$ is a **lower bound** if $\ell \le x$ for every $x \in S$. A set with both is **bounded**.

For $S = [0, 3)$, the numbers $3$, $3.5$ and $100$ are all upper bounds, and $0$ and $-7$ are lower bounds. Upper bounds can always be pushed higher, so the interesting one is the smallest.

## Maximum and supremum

The **maximum** of $S$, written $\max S$, is the largest member of $S$, if there is one. The **supremum**, $\sup S$, is the *least upper bound*: the smallest number that is an upper bound of $S$. Dually, the **minimum** is the smallest member and the **infimum**, $\inf S$, is the greatest lower bound.

For $S = [0, 3)$ the least upper bound is $3$, since nothing smaller works: any $u < 3$ is beaten by a member of $S$ between $u$ and $3$. So $\sup S = 3$. But $3 \notin S$, and no member of $S$ is the largest, because for any $x < 3$ the number $\tfrac{x + 3}{2}$ is a bigger member. So $S$ has no maximum.

The relationship is simple:

- $\max S$ exists exactly when $\sup S$ belongs to $S$, and then they are equal.
- Likewise $\min S$ exists exactly when $\inf S$ belongs to $S$.

A bounded non-empty set of real numbers always has a supremum and an infimum. This is the "no gaps" property of the reals from the number systems lesson, and it fails for the rationals: the rational numbers whose square is below $2$ have no least upper bound among the rationals.

### Worked example: a set with no minimum

Let $T = \{1, \tfrac{1}{2}, \tfrac{1}{3}, \tfrac{1}{4}, \dots\}$, the numbers $\tfrac{1}{n}$ for $n = 1, 2, 3, \dots$. It has a maximum, $1$. It has no minimum: whatever member $\tfrac{1}{n}$ you pick, $\tfrac{1}{n+1}$ is smaller. Yet every member is above $0$, and no positive number is a lower bound, because $\tfrac{1}{n}$ eventually drops below any positive number. So $\inf T = 0$, a number that is not in $T$.

```check
question: 'Let $S = [0, 3)$. Which statement is correct?'
choices:
  - '$\max S = 3$'
  - '$\sup S = 3$ and $S$ has no maximum.'
  - '$S$ has no upper bound.'
  - '$\sup S = 2.999$'
answer: 1
explanation: 'The number $3$ is the smallest upper bound, so $\sup S = 3$, but it is not a member of $S$, so there is no maximum. The value $2.999$ is not an upper bound, since $2.9995$ is in $S$.'
```

```check
question: 'What is $\inf \{\tfrac{1}{n} \mid n = 1, 2, 3, \dots\}$?'
answer: "0"
explanation: 'All the numbers are positive, so $0$ is a lower bound. No positive number is a lower bound, because $\tfrac{1}{n}$ becomes smaller than any positive number for large $n$. So the greatest lower bound is $0$, even though $0$ is not in the set.'
```

## Neighbourhoods

To describe the edge of a set we need a notion of "close to". The **open ball** of radius $\varepsilon > 0$ around a point $x$, written $B_\varepsilon(x)$, is the set of points whose distance from $x$ is less than $\varepsilon$. On the real line this is the interval $(x - \varepsilon, x + \varepsilon)$. In the plane it is an open disc around $x$, and in $\mathbb{R}^n$ a solid ball.

## Interior, boundary and closure

Let $A$ be a set. Each point of the space falls into one of three kinds relative to $A$.

- An **interior point** has some ball around it that lies completely inside $A$. The set of these is $\operatorname{int} A$.
- A **boundary point** has the property that every ball around it, however small, contains both points of $A$ and points not in $A$. The set of these is $\partial A$. A boundary point may or may not belong to $A$.
- Every other point is **exterior**: some ball around it lies completely outside $A$.

The **closure** $\bar{A}$ is $A$ together with its boundary points. A set is **open** if it contains none of its boundary points, so that $A = \operatorname{int} A$, and **closed** if it contains all of them. A set can be neither, like $[0, 1)$, or both, like $\mathbb{R}$ and $\varnothing$.

Take $A = [0, 1)$. The point $0.5$ is interior, since $B_{0.1}(0.5) = (0.4, 0.6) \subseteq A$. The point $0$ is a boundary point that belongs to $A$: every interval around $0$ contains $-0.01$, which is outside, and $0.01$, which is inside. The point $1$ is a boundary point that does not belong to $A$. Therefore

$$\operatorname{int} A = (0, 1) \qquad \partial A = \{0, 1\} \qquad \bar{A} = [0, 1]$$

and $A$ is neither open (it contains the boundary point $0$) nor closed (it misses the boundary point $1$).

In the plane the same words describe familiar shapes. The disc $\{(x, y) \in \mathbb{R}^2 \mid x^2 + y^2 \le 1\}$ has as interior the points with $x^2 + y^2 < 1$ and as boundary the unit circle $x^2 + y^2 = 1$. Since it contains its boundary it is closed.

```check
question: 'How many boundary points does the interval $(0, 1]$ have?'
answer: "2"
explanation: 'The boundary of an interval consists of its two endpoints, $0$ and $1$, whether or not each belongs to the interval. Every small interval around $0$ holds points inside $(0, 1]$ and points outside it, and so does every small interval around $1$.'
```

## Why optima may sit on an edge, or be missing

Whether a best value exists, and whether it is attained, depends on these properties of the set it is sought in.

- Minimise $f(x) = x^2$ over $(1, 2]$. The values $f(x)$ for $x$ in the set fill $(1, 4]$, so $\inf f = 1$. That value is approached as $x$ gets close to $1$ but never reached, because $1$ is not an allowed input. There is an infimum but no minimum. Over the closed set $[1, 2]$ the minimum $1$ exists and is attained at the boundary point $x = 1$.
- Minimise the linear function $f(x) = -x$ over $[0, 1]$. The slope is never zero, so the smallest value $-1$ occurs at the boundary point $x = 1$. Optimisation with constraints often ends on the boundary of the feasible region for this reason.
- The logistic loss $\ln(1 + e^{-z})$ on a correctly classified example approaches $0$ as the score $z$ grows, but is never exactly $0$. On perfectly separable data, the loss has infimum $0$, no minimum, and the weights grow without limit as training continues. This is why such models are regularised.

```check
question: 'Minimise $f(x) = x^2$ over the set $(1, 2]$. Which statement is correct?'
choices:
  - 'The minimum is $1$, attained at $x = 1$.'
  - 'The infimum of the values is $1$, but there is no minimum.'
  - 'The minimum is $4$, attained at $x = 2$.'
  - 'The infimum of the values is $0$.'
answer: 1
explanation: 'On $(1, 2]$ the function increases, so its values are all above $1$ and get as close to $1$ as you like, giving an infimum of $1$. The input $x = 1$ is not allowed, so $1$ is never attained. The value $4$ is the maximum, not the minimum.'
```

## Where this shows up

Existence theorems for optimisation typically assume that the set of candidates is closed and bounded. Constraints such as $\lambda \ge 0$ produce closed feasible sets, while strict inequalities such as a step size above $0$ produce open ones, where the best step may not exist. The next lesson introduces the notation for where a best value is attained.
