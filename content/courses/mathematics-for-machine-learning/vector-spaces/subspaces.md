---
slug: subspaces
title: "Subspaces of a vector space"
summary: "Check the three subspace conditions, recognise lines and planes through the origin and the sets that fail, and see matrices, polynomials and functions as vectors."
estimated_minutes: 15
prerequisites: [linear-independence]
notation: [vector-space, subspace-of, polynomial-space, span-of-vectors]
---

Spans, such as the line $y = 2x$ or a plane through the origin, are flat pieces of a bigger space that carry their own structure. This lesson names that structure. It also stretches the word "vector" to cover things that are not lists of numbers, which is useful because machine learning treats whole functions and images as points in a space.

## Vector spaces in outline

A **vector space** $V$ is a set of objects with two operations, addition of two objects and multiplication of an object by a real number, obeying the familiar rules: addition is commutative and associative, there is a zero object, every object has a negative, and scaling distributes over addition. You do not need to memorise the full list. What matters is that anything satisfying it supports linear combinations, spans, and everything in this module.

$\mathbb{R}^n$ is the model example. But these are vector spaces too:

- All $m \times n$ matrices, added entry by entry and scaled entry by entry.
- All polynomials of degree at most $n$, written $\mathcal{P}_n$. Adding $(1 + 2x)$ and $(3 - x + x^2)$ gives $4 + x + x^2$, still in $\mathcal{P}_2$.
- All functions $f: \mathbb{R} \to \mathbb{R}$, with $(f + g)(x) = f(x) + g(x)$ and $(cf)(x) = c\,f(x)$.

In each case "vector" means "member of such a space". A grayscale image with $28 \times 28$ pixels is a vector of $784$ numbers; a neural network's full list of parameters is one very long vector.

## The subspace test

A **subspace** of $V$ is a subset $W \subseteq V$ that is itself a vector space using the same addition and scaling. We write $W \le V$. You do not recheck every axiom: they are inherited. Three conditions are enough.

1. **Contains zero:** $\mathbf{0} \in W$.
2. **Closed under addition:** if $\mathbf{u}, \mathbf{w} \in W$ then $\mathbf{u} + \mathbf{w} \in W$.
3. **Closed under scaling:** if $\mathbf{w} \in W$ and $c \in \mathbb{R}$ then $c\mathbf{w} \in W$.

"Closed" means you cannot leave the set by using the operation. Combining members always lands back inside. Conditions 2 and 3 together say that any linear combination of members is a member.

Every span is a subspace, because a sum of two combinations of $\mathbf{v}_1, \dots, \mathbf{v}_k$ is again a combination of them, and so is a scaled one.

### Worked example: a line and a plane

Is $W = \{(x, y) \in \mathbb{R}^2 \mid y = 2x\}$ a subspace?

- Zero: $(0, 0)$ satisfies $0 = 2 \cdot 0$.
- Addition: if $y_1 = 2x_1$ and $y_2 = 2x_2$ then $y_1 + y_2 = 2(x_1 + x_2)$.
- Scaling: if $y = 2x$ then $cy = 2(cx)$.

All three hold, so $W \le \mathbb{R}^2$. It is also $\operatorname{span}\{(1, 2)\}$.

Now the plane $U = \{(x, y, z) \mid x + y + z = 0\}$ in $\mathbb{R}^3$. Zero works. For two members, the sums of coordinates add to $0 + 0 = 0$, and scaling a member by $c$ gives coordinate sum $c \cdot 0 = 0$. So $U \le \mathbb{R}^3$. Every plane through the origin is a subspace this way.

## Non-examples

A failed condition is a quick way to show a set is not a subspace. Three typical failures:

- **A line that misses the origin.** $L = \{(x, y) \mid y = 2x + 1\}$ is an *affine* set. It is a shifted copy of a subspace. Zero fails: $0 \ne 2 \cdot 0 + 1$. Affine sets show up as solution sets of $\mathbf{A}\mathbf{x} = \mathbf{b}$ with $\mathbf{b} \ne \mathbf{0}$.
- **The first quadrant.** $Q = \{(x, y) \mid x \ge 0,\ y \ge 0\}$ contains zero and is closed under addition, but not scaling: $(1, 1) \in Q$ while $-1 \cdot (1, 1) = (-1, -1) \notin Q$.
- **Two axes together.** $T = \{(x, y) \mid xy = 0\}$ is the union of the two coordinate axes. Both $(1, 0)$ and $(0, 1)$ are members, but their sum $(1, 1)$ has $xy = 1 \ne 0$. Closure under addition fails. (A union of subspaces is almost never a subspace; the span of the union is what you want.)

```check
question: 'Which subset of $\mathbb{R}^2$ is a subspace?'
choices:
  - '$\{(x, y) \mid x \ge 0\}$'
  - '$\{(x, y) \mid x = y\}$'
  - '$\{(x, y) \mid x + y = 1\}$'
  - '$\{(x, y) \mid x^2 = y\}$'
answer: 1
explanation: 'Points with $x = y$ contain $(0, 0)$, and sums and multiples of such points also have equal entries. The set $x \ge 0$ fails scaling by a negative number. The set $x + y = 1$ misses the origin. The parabola $y = x^2$ is not closed: $(1, 1)$ and $(2, 4)$ are members but their sum $(3, 5)$ is not, since $9 \ne 5$.'
```

## Function and polynomial spaces

Polynomials of degree at most $2$ form $\mathcal{P}_2$, a subspace of the space of all functions. Each member has the form $a_0 + a_1 x + a_2 x^2$, so it is a combination of $1$, $x$ and $x^2$ and $\mathcal{P}_2 = \operatorname{span}\{1, x, x^2\}$. These three are independent, since $a_0 + a_1 x + a_2 x^2$ is the zero function only if all $a_i = 0$. A polynomial of degree at most $2$ is, in this sense, a vector with three components.

Not every set of polynomials is a subspace. Take those of degree *exactly* $2$. Then $x^2$ and $-x^2 + x$ are both in it, but their sum is $x$, which has degree $1$. Closure fails; "degree at most" is the right condition.

Other useful subspaces: the symmetric $n \times n$ matrices (the sum of two symmetric matrices is symmetric, as is a scaled one), and the continuous functions inside all functions.

```check
question: 'Is the set of all $2 \times 2$ matrices with trace $0$ (the sum of the diagonal entries is $0$) a subspace of the $2 \times 2$ matrices?'
choices:
  - 'Yes: it contains the zero matrix, and sums and multiples of trace-zero matrices have trace zero'
  - 'No: it does not contain the zero matrix'
  - 'No: the sum of two trace-zero matrices can have nonzero trace'
  - 'No: multiplying by $-1$ changes the trace to a positive number'
answer: 0
explanation: 'The zero matrix has trace $0$. Trace is linear, so $\operatorname{tr}(A + B) = \operatorname{tr}A + \operatorname{tr}B = 0$ and $\operatorname{tr}(cA) = c \operatorname{tr}A = 0$. All three conditions hold.'
```

## Where this shows up in ML

- **Solution sets.** The inputs a linear map sends to zero form a subspace (the next lesson), and solutions of a consistent system are a shifted copy of it.
- **Low-dimensional structure.** Data of dimension $784$ often cluster near a low-dimensional subspace. Principal component analysis estimates that subspace.
- **Function spaces.** A model class such as "all polynomials of degree at most $d$" is a vector space of functions. Fitting inside it is linear regression on the monomial features $1, x, \dots, x^d$.
- **Linear layers.** The set of all outputs of a linear layer is a subspace of the output space, a fact we make exact next.

## Summary

- A subspace $W \le V$ contains $\mathbf{0}$ and is closed under addition and scaling.
- Lines and planes through the origin, and every span, are subspaces. Shifted lines and planes, quadrants and unions of axes are not.
- Polynomials of degree at most $n$, matrices and functions are vector spaces too.
