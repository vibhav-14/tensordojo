---
slug: basis-and-coordinates
title: "Bases and the coordinates they give"
summary: "Define a basis, compute the coordinates of a vector relative to it, see why they are unique, and recognise the standard and non-standard bases used in practice."
estimated_minutes: 20
prerequisites: [column-and-null-space]
notation: [basis-set, coordinate-vector, standard-basis-vector]
---

A spanning set can be wastefully large and an independent set can be too small to reach everything. A **basis** is the sweet spot: enough vectors to reach the whole space and no spares. It also turns an abstract vector into a short list of numbers, its coordinates.

## Definition

A set $\mathcal{B} = \{\mathbf{b}_1, \dots, \mathbf{b}_n\}$ is a **basis** of a vector space $V$ if it

1. **spans** $V$ (every vector of $V$ is a combination of the $\mathbf{b}_i$), and
2. is **linearly independent** (no $\mathbf{b}_i$ is redundant).

Both halves matter. $\{(1, 0)\}$ is independent but does not span $\mathbb{R}^2$. $\{(1, 0), (0, 1), (1, 1)\}$ spans $\mathbb{R}^2$ but is dependent. $\{(1, 1), (1, -1)\}$ does both, so it is a basis of $\mathbb{R}^2$.

The **standard basis** of $\mathbb{R}^n$ is $\mathbf{e}_1, \dots, \mathbf{e}_n$, where $\mathbf{e}_i$ has a $1$ in position $i$ and zeros elsewhere. In $\mathbb{R}^3$:

$$\mathbf{e}_1 = (1, 0, 0), \quad \mathbf{e}_2 = (0, 1, 0), \quad \mathbf{e}_3 = (0, 0, 1)$$

A vector's entries are its weights on these: $(4, -2, 7) = 4\mathbf{e}_1 - 2\mathbf{e}_2 + 7\mathbf{e}_3$.

```check
question: 'Which set is a basis of $\mathbb{R}^2$?'
choices:
  - '$\{(1, 2), (2, 4)\}$'
  - '$\{(1, 2), (0, 0)\}$'
  - '$\{(1, 2), (3, 1), (0, 1)\}$'
  - '$\{(1, 2), (3, 1)\}$'
answer: 3
explanation: '$(1, 2)$ and $(3, 1)$ are not multiples of one another, so they are independent, and two independent vectors span $\mathbb{R}^2$. The first set is dependent ($(2, 4) = 2(1, 2)$), the second contains the zero vector, and the third has three vectors in $\mathbb{R}^2$, which must be dependent.'
```

## Coordinates and why they are unique

Fix a basis $\mathcal{B}$ of $V$. Every $\mathbf{x} \in V$ can be written

$$\mathbf{x} = c_1\mathbf{b}_1 + \cdots + c_n\mathbf{b}_n$$

for some weights, because the basis spans. The weights are unique: if $\mathbf{x} = \sum c_i\mathbf{b}_i = \sum c'_i\mathbf{b}_i$ then $\sum (c_i - c'_i)\mathbf{b}_i = \mathbf{0}$, and independence forces $c_i = c'_i$ for every $i$. The list

$$[\mathbf{x}]_\mathcal{B} = (c_1, \dots, c_n)$$

is the **coordinate vector** of $\mathbf{x}$ relative to $\mathcal{B}$. The order of the basis matters; swapping $\mathbf{b}_1$ and $\mathbf{b}_2$ swaps the coordinates.

To find coordinates, stack the basis vectors as the columns of a matrix $\mathbf{S}$. Then $\mathbf{x} = \mathbf{S}[\mathbf{x}]_\mathcal{B}$, so you solve a linear system for the coordinates.

### Worked example: an orthogonal basis

Let $\mathcal{B} = \{(1, 1), (1, -1)\}$ and $\mathbf{x} = (5, 1)$. We need $c_1(1, 1) + c_2(1, -1) = (5, 1)$:

$$c_1 + c_2 = 5, \qquad c_1 - c_2 = 1$$

Adding the equations gives $2c_1 = 6$, so $c_1 = 3$, and then $c_2 = 2$. So $[\mathbf{x}]_\mathcal{B} = (3, 2)$. Check: $3(1, 1) + 2(1, -1) = (5, 1)$. The same point has two descriptions, $(5, 1)$ in the standard basis and $(3, 2)$ in $\mathcal{B}$.

### Worked example: a skewed basis

The set $\{(1, 0), (1, 1)\}$ is also a basis of $\mathbb{R}^2$. For $\mathbf{x} = (3, 2)$ we need $c_1 + c_2 = 3$ and $c_2 = 2$, giving $c_2 = 2$ and $c_1 = 1$. Check: $(1, 0) + 2(1, 1) = (3, 2)$. The grid of coordinate lines is slanted instead of square, but every point still has exactly one address.

```check
question: 'Relative to $\mathcal{B} = \{(1, 1), (1, -1)\}$, what are the coordinates of $(4, 2)$?'
choices:
  - '$(4, 2)$'
  - '$(3, 1)$'
  - '$(1, 3)$'
  - '$(2, 2)$'
answer: 1
explanation: 'Solve $c_1 + c_2 = 4$ and $c_1 - c_2 = 2$: then $c_1 = 3$ and $c_2 = 1$. Check: $3(1, 1) + 1\,(1, -1) = (4, 2)$. The pair $(1, 3)$ has the weights in the wrong order, giving $(4, -2)$.'
```

## Bases of subspaces

A basis does not have to be for all of $\mathbb{R}^n$. Any subspace has bases of its own.

- A basis of $\operatorname{col}(\mathbf{A})$: the pivot columns of $\mathbf{A}$.
- A basis of $\operatorname{null}(\mathbf{A})$: one vector per free variable, as in the previous lesson.
- A basis of a plane in $\mathbb{R}^3$, such as $x + y + z = 0$: two independent vectors in it, for example $(1, -1, 0)$ and $(0, 1, -1)$. Every member $(x, y, z)$ with $z = -x - y$ equals $x(1, -1, 0) + (x + y)(0, 1, -1)$, which you can verify by expanding: it gives $(x, -x + x + y, -(x + y)) = (x, y, -x - y)$.

A subspace has many bases, but all of them have the same number of vectors, a fact the next lesson turns into the definition of dimension.

## Bases beyond lists of numbers

A basis for a space of polynomials or functions works the same way. In $\mathcal{P}_2$ the set $\{1, x, x^2\}$ is a basis, and the polynomial $2 + 3x - x^2$ has coordinates $(2, 3, -1)$. Another basis, $\{1, x - 1, (x - 1)^2\}$, gives the same polynomial different coordinates. Substitute $x = u + 1$, where $u = x - 1$:

$$2 + 3(u + 1) - (u + 1)^2 = 2 + 3u + 3 - u^2 - 2u - 1 = 4 + u - u^2$$

so its coordinates are $(4, 1, -1)$. Check at $x = 2$ (so $u = 1$): the original polynomial gives $2 + 6 - 4 = 4$, and $4 + 1 - 1 = 4$.

Larger function spaces use the same idea with more members. The Fourier basis, sines and cosines of increasing frequency, writes a signal as a list of frequency weights, and a different basis can make a problem much simpler than the one you started in.

```check
question: 'Relative to the basis $\{1, x, x^2\}$ of $\mathcal{P}_2$, what are the coordinates of $5 - 2x^2$?'
answer: "(5, 0, -2)"
accept:
  - "5, 0, -2"
  - "(5,0,-2)"
  - "5 0 -2"
  - "5,0,-2"
  - "[5, 0, -2]"
  - "[5,0,-2]"
explanation: 'Write the polynomial as $5 \cdot 1 + 0 \cdot x + (-2) \cdot x^2$. The missing $x$ term has weight $0$, and the order of the coordinates follows the order of the basis.'
```

## Where this shows up in ML

- **Features are coordinates.** A feature vector is the list of coordinates of a data point in some basis. Choosing a different basis, as PCA does with the directions of greatest variance, gives the same data different, often more useful, numbers.
- **Embeddings.** An embedding table assigns each token a coordinate vector. The meaning of axis $j$ depends on which basis the training happened to settle on, so the axes of a trained embedding are not special by themselves.
- **Basis expansions.** Polynomial, spline and Fourier features write a function as a weighted sum of fixed basis functions. Fitting the weights is then linear regression, even though the function is not a straight line.
- **Parameter counts.** A model built from $d$ fixed basis functions has $d$ weights, and the functions it can represent form a $d$-dimensional space.

## Summary

- A basis is an independent spanning set. Every vector has exactly one list of weights on it, its coordinates.
- Coordinates change with the basis, but the vector itself does not.
- Bases exist for subspaces (pivot columns, free-variable vectors) and for spaces of polynomials and functions.
