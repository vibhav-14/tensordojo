---
slug: span
title: "Everything reachable by combination"
summary: "Describe the span of a set of vectors as a point, line, plane or whole space, and decide whether a given vector lies in it by solving a linear system."
estimated_minutes: 20
prerequisites: [vectors, solution-sets]
notation: [span-of-vectors]
---

Give a model a handful of building-block vectors and let it add them up with any weights it likes. Which vectors can it produce, and which are out of reach? That question sits behind "can a linear layer represent this?", "is this system solvable?" and "how many features do I really have?". The answer has a name: the **span**.

## Linear combinations

A **linear combination** of vectors $\mathbf{v}_1, \dots, \mathbf{v}_k$ is any vector of the form

$$c_1\mathbf{v}_1 + c_2\mathbf{v}_2 + \cdots + c_k\mathbf{v}_k$$

where the numbers $c_1, \dots, c_k$ are called the **coefficients** or weights. You scale each vector, then add. Nothing else is allowed: no squaring, no products of components.

With $\mathbf{v}_1 = (1, 2)$ and $\mathbf{v}_2 = (2, 1)$, the choice $c_1 = 3$, $c_2 = -1$ gives

$$3(1, 2) - 1\,(2, 1) = (3, 6) + (-2, -1) = (1, 5)$$

so $(1, 5)$ is a linear combination of the two. Different weights give different results, and the **span** collects all of them:

$$\operatorname{span}\{\mathbf{v}_1, \dots, \mathbf{v}_k\} = \{\, c_1\mathbf{v}_1 + \cdots + c_k\mathbf{v}_k \mid c_1, \dots, c_k \in \mathbb{R} \,\}$$

This is set-builder notation: the set of every vector you can build by choosing real weights. Two facts follow at once. The zero vector is always in the span (take every $c_i = 0$), and each $\mathbf{v}_j$ is in it (take $c_j = 1$ and the rest $0$).

## What a span looks like

In $\mathbb{R}^2$ and $\mathbb{R}^3$ the span is one of a few shapes, always passing through the origin.

- **One nonzero vector** $\mathbf{v}$: the span is $\{c\mathbf{v}\}$, a line through the origin in the direction of $\mathbf{v}$. For $\mathbf{v} = (1, 2)$ it is the line $y = 2x$.
- **The zero vector alone**: the span is just the single point $\{\mathbf{0}\}$.
- **Two vectors not on a common line**: the span is a plane through the origin. In $\mathbb{R}^2$ that plane is everything. In $\mathbb{R}^3$ it is a flat sheet.
- **Two vectors on a common line**: for example $(1, 2)$ and $(2, 4)$. The second is just twice the first, so combining them gains nothing. The span is still the line $y = 2x$.

The last case is the important one. Adding a vector to a set does not enlarge the span if that vector was already reachable. We will name this "redundancy" in the next lesson.

```check
question: 'In $\mathbb{R}^3$, what is $\operatorname{span}\{(1, 0, 0), (0, 1, 0)\}$?'
choices:
  - 'The line along the $x$-axis'
  - 'The plane of all vectors whose third entry is $0$'
  - 'All of $\mathbb{R}^3$'
  - 'The single point $\mathbf{0}$'
answer: 1
explanation: 'A combination $c_1(1, 0, 0) + c_2(0, 1, 0)$ equals $(c_1, c_2, 0)$. The first two entries are free and the third is always $0$, which describes the $xy$-plane. Two vectors not on a common line give a plane, never all of three-dimensional space.'
```

## Is this vector in the span?

Suppose you are handed $\mathbf{b}$ and asked whether it lies in $\operatorname{span}\{\mathbf{v}_1, \dots, \mathbf{v}_k\}$. By definition the question is whether some weights satisfy $c_1\mathbf{v}_1 + \cdots + c_k\mathbf{v}_k = \mathbf{b}$. Put the $\mathbf{v}_j$ as the columns of a matrix $\mathbf{A}$ and the weights in a vector $\mathbf{c}$. Then the left side is $\mathbf{A}\mathbf{c}$, and the question becomes:

$$\text{Is } \mathbf{A}\mathbf{c} = \mathbf{b} \text{ solvable?}$$

So a membership test is a linear system. Solve it by elimination; if a solution exists, its entries are the weights, and if the system is inconsistent, $\mathbf{b}$ is out of reach.

### Worked example: a vector that is in the span

Is $\mathbf{b} = (4, 5)$ in $\operatorname{span}\{(1, 2), (2, 1)\}$? We need

$$c_1 + 2c_2 = 4, \qquad 2c_1 + c_2 = 5$$

Double the first equation: $2c_1 + 4c_2 = 8$. Subtract the second: $3c_2 = 3$, so $c_2 = 1$. Then $c_1 = 4 - 2 = 2$. Check: $2(1, 2) + 1\,(2, 1) = (2, 4) + (2, 1) = (4, 5)$. Yes, $\mathbf{b}$ is in the span, with weights $(2, 1)$.

In fact, the same elimination works for any right-hand side $(b_1, b_2)$ here, because the two vectors do not lie on a common line. Their span is all of $\mathbb{R}^2$.

### Worked example: a vector that is not

Let $\mathbf{v}_1 = (1, 2, 0)$ and $\mathbf{v}_2 = (0, 1, 1)$ in $\mathbb{R}^3$. Their span is a plane. Is $\mathbf{b} = (1, 3, 2)$ on it? We need

$$c_1 = 1, \qquad 2c_1 + c_2 = 3, \qquad c_2 = 2$$

The first equation fixes $c_1 = 1$. The second then forces $c_2 = 1$. The third demands $c_2 = 2$. These contradict each other, so there are no weights and $\mathbf{b}$ is not in the span. By contrast, $(1, 3, 1)$ would be, with the same weights $(1, 1)$.

Notice the pattern: two weights to choose but three entries to match. A pair of vectors can only reach a two-dimensional slice of $\mathbb{R}^3$, so most targets are missed.

```check
question: 'Is $(3, 6)$ in $\operatorname{span}\{(1, 2)\}$?'
choices:
  - 'Yes, with weight $3$'
  - 'Yes, with weight $2$'
  - 'No, because $(3, 6)$ has two entries and the span has one vector'
  - 'No, because $6$ is not a multiple of $2$'
answer: 0
explanation: '$3(1, 2) = (3, 6)$, so the weight is $3$. A single vector spans a whole line, and $(3, 6)$ sits on it. The number of vectors says nothing about how many entries a member has, and $6 = 3 \cdot 2$ is a multiple anyway.'
```

## Spanning sets

If $\operatorname{span}\{\mathbf{v}_1, \dots, \mathbf{v}_k\} = V$ for some space $V$, we say the vectors **span** $V$, or that they form a **spanning set** for $V$. Every vector of $V$ is then reachable. The standard example is $\mathbb{R}^n$, spanned by the unit vectors that have a single $1$. The span is also unchanged if you add a vector that is already in it, so spanning sets are rarely unique, and later lessons ask for the smallest one.

A quick counting rule helps: $k$ vectors can span at most a $k$-dimensional space (a line is one-dimensional and a plane two-dimensional; later lessons make this precise). Two vectors can never span $\mathbb{R}^3$, however you pick them, because every combination of them is confined to a plane or something smaller.

## Where this shows up in ML

Take a linear layer, $\mathbf{y} = \mathbf{W}\mathbf{x}$ with $\mathbf{W}$ an $m \times n$ matrix. Writing $\mathbf{W}$ in terms of its columns $\mathbf{w}_1, \dots, \mathbf{w}_n$, the output is $x_1\mathbf{w}_1 + \cdots + x_n\mathbf{w}_n$: a linear combination of the columns, with the input entries as weights. So the set of outputs the layer can ever produce is exactly the span of its columns. If that span is a plane inside $\mathbb{R}^{100}$, for a fixed $\mathbf{W}$ no choice of input produces a vector off the plane. Only changing $\mathbf{W}$ can move it.

Linear regression says the same thing about data. Fitting $\mathbf{y} \approx \mathbf{X}\mathbf{w}$ asks for the combination of feature columns closest to the target $\mathbf{y}$. If $\mathbf{y}$ lies in the span of the columns, the fit is perfect; if not, the best you can do is get as near as the span allows. Adding a feature column enlarges the span only when the new column is not already a combination of the old ones, which is the subject of the next lesson.

```check
question: 'A weight matrix $\mathbf{W}$ has two columns, $(1, 1, 0)$ and $(0, 1, 1)$. For the layer $\mathbf{y} = \mathbf{W}\mathbf{x}$, can the output be $(1, 0, 0)$?'
choices:
  - 'Yes, with $\mathbf{x} = (1, 0)$'
  - 'Yes, with $\mathbf{x} = (1, -1)$'
  - 'No, the outputs form a plane that does not contain $(1, 0, 0)$'
  - 'No, because the layer has more outputs than inputs'
answer: 2
explanation: 'The outputs are $x_1(1, 1, 0) + x_2(0, 1, 1) = (x_1, x_1 + x_2, x_2)$. To get $(1, 0, 0)$ we would need $x_1 = 1$, $x_2 = 0$ and $x_1 + x_2 = 0$, which is impossible. The choice $\mathbf{x} = (1, -1)$ gives $(1, 0, -1)$, not $(1, 0, 0)$. Having more outputs than inputs is allowed; it just means the outputs fill only a plane.'
```

## Summary

- A linear combination scales vectors and adds them. The span is the set of all such combinations, and it always contains $\mathbf{0}$.
- In $\mathbb{R}^2$ and $\mathbb{R}^3$ a span is a point, a line, a plane or everything, always through the origin.
- To test whether $\mathbf{b}$ is in a span, solve $\mathbf{A}\mathbf{c} = \mathbf{b}$ where the columns of $\mathbf{A}$ are the spanning vectors.
- The outputs of a linear layer are the span of its weight columns.
