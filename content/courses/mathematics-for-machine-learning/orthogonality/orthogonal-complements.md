---
slug: orthogonal-complements
title: "Orthogonal sets and the four fundamental subspaces"
summary: "Identify orthogonal sets and orthogonal complements, show that orthogonal non-zero vectors are independent, and relate the four fundamental subspaces of a matrix through orthogonality."
estimated_minutes: 20
prerequisites: [inner-products, dimension-and-rank]
notation: [orthogonal, orthogonal-complement, row-space, left-null-space, null-space, column-space]
---

Orthogonality is the cheapest kind of independence. Vectors at right angles cannot overlap, so their contributions never interfere with each other. This lesson makes that precise, then uses it to answer a question left open in the vector-spaces module: how are a matrix's column space, row space and two null spaces related? From here on, the inner product is the ordinary dot product unless stated otherwise.

## Orthogonal sets

A set of vectors is **orthogonal** if every two different members are orthogonal: $\mathbf{v}_i \cdot \mathbf{v}_j = 0$ for $i \neq j$. For example, $\mathbf{v}_1 = (1, 2, 2)$, $\mathbf{v}_2 = (2, 1, -2)$ and $\mathbf{v}_3 = (2, -2, 1)$ form an orthogonal set in $\mathbb{R}^3$: the three dot products are $2 + 2 - 4 = 0$, $2 - 4 + 2 = 0$ and $4 - 2 - 2 = 0$.

**Orthogonal non-zero vectors are independent.** Suppose $c_1\mathbf{v}_1 + \cdots + c_k\mathbf{v}_k = \mathbf{0}$ with every $\mathbf{v}_i \neq \mathbf{0}$. Take the dot product of both sides with $\mathbf{v}_j$. Every term with $i \neq j$ vanishes, leaving

$$c_j\,\|\mathbf{v}_j\|^2 = 0.$$

Since $\mathbf{v}_j \neq \mathbf{0}$, its squared length is positive, so $c_j = 0$. This works for every $j$, so the only combination giving $\mathbf{0}$ is the trivial one. Consequently an orthogonal set of $n$ non-zero vectors in $\mathbb{R}^n$ is automatically a basis. The three vectors above are one. The condition "non-zero" matters: the zero vector is orthogonal to everything and is never independent.

## The orthogonal complement

Let $W$ be a subspace of $\mathbb{R}^n$. Its **orthogonal complement** is

$$W^\perp = \{\mathbf{x} \in \mathbb{R}^n : \mathbf{x} \cdot \mathbf{w} = 0 \text{ for every } \mathbf{w} \in W\}.$$

It is a subspace (sums and multiples of vectors orthogonal to $W$ stay orthogonal to $W$). To test $\mathbf{x} \in W^\perp$ you need only check a spanning set of $W$, because orthogonality to each spanning vector carries over to every combination of them.

Take $W = \operatorname{span}\{(1, 1, 0)\}$ in $\mathbb{R}^3$. Then $W^\perp = \{\mathbf{x} : x_1 + x_2 = 0\}$, the plane with basis $(1, -1, 0)$ and $(0, 0, 1)$. The facts to remember, all for subspaces of $\mathbb{R}^n$:

- $\dim W + \dim W^\perp = n$ (here $1 + 2 = 3$).
- $W \cap W^\perp = \{\mathbf{0}\}$, since a vector orthogonal to itself has zero length.
- $(W^\perp)^\perp = W$.
- Every $\mathbf{x} \in \mathbb{R}^n$ splits in exactly one way as $\mathbf{x} = \mathbf{w} + \mathbf{w}^\perp$ with $\mathbf{w} \in W$ and $\mathbf{w}^\perp \in W^\perp$. The next lessons compute that split; it is what projection means.

```check
question: 'Let $W$ be a plane through the origin in $\mathbb{R}^5$. What is $\dim W^\perp$?'
choices:
  - '$2$'
  - '$3$'
  - '$5$'
  - '$0$'
answer: 1
explanation: 'The dimensions of a subspace and its orthogonal complement add up to the dimension of the ambient space: $2 + \dim W^\perp = 5$, so $\dim W^\perp = 3$. Choosing $2$ would be right only inside $\mathbb{R}^4$.'
```

## The four fundamental subspaces

Every $m \times n$ matrix $\mathbf{A}$ of rank $r$ comes with four subspaces:

| Subspace | Lives in | Dimension |
|---|---|---|
| column space $\operatorname{col}(\mathbf{A})$ | $\mathbb{R}^m$ | $r$ |
| left null space $\operatorname{null}(\mathbf{A}^\top)$ | $\mathbb{R}^m$ | $m - r$ |
| row space $\operatorname{row}(\mathbf{A})$ | $\mathbb{R}^n$ | $r$ |
| null space $\operatorname{null}(\mathbf{A})$ | $\mathbb{R}^n$ | $n - r$ |

The **row space** is the span of the rows, which is the column space of $\mathbf{A}^\top$. The **left null space** is the null space of $\mathbf{A}^\top$; the name comes from $\mathbf{A}^\top\mathbf{y} = \mathbf{0}$ being the same as $\mathbf{y}^\top\mathbf{A} = \mathbf{0}^\top$, a combination of the rows acting from the left. The dimensions follow from the rank facts in the previous module: row rank equals column rank, and rank-nullity applied to $\mathbf{A}$ and to $\mathbf{A}^\top$.

### Two orthogonality statements

**The null space is the orthogonal complement of the row space.** The equation $\mathbf{A}\mathbf{x} = \mathbf{0}$ says that the dot product of every row of $\mathbf{A}$ with $\mathbf{x}$ is zero. So $\mathbf{x}$ is orthogonal to every row, hence to everything in their span:

$$\operatorname{null}(\mathbf{A}) = \operatorname{row}(\mathbf{A})^\perp.$$

The dimensions match: $(n - r) + r = n$.

**The left null space is the orthogonal complement of the column space.** Apply the same argument to $\mathbf{A}^\top$, whose rows are the columns of $\mathbf{A}$:

$$\operatorname{null}(\mathbf{A}^\top) = \operatorname{col}(\mathbf{A})^\perp.$$

So $\mathbb{R}^n$ splits into the row space and the null space, which meet at right angles, and $\mathbb{R}^m$ splits into the column space and the left null space. Every input $\mathbf{x}$ is a row-space part plus a null-space part, and $\mathbf{A}$ ignores the second part: only the row-space part reaches the output.

### Worked example

Let

$$\mathbf{A} = \begin{pmatrix} 1 & 0 & 1 & 2 \\ 0 & 1 & 1 & 1 \\ 1 & 1 & 2 & 3 \end{pmatrix}.$$

The third row is the sum of the first two, so the rank is $r = 2$ ($m = 3$, $n = 4$).

- **Null space** ($\mathbf{A}\mathbf{x} = \mathbf{0}$): the first two rows give $x_1 = -x_3 - 2x_4$ and $x_2 = -x_3 - x_4$, with $x_3, x_4$ free. A basis is $\mathbf{n}_1 = (-1, -1, 1, 0)$ and $\mathbf{n}_2 = (-2, -1, 0, 1)$, so the nullity is $2 = 4 - 2$.
- **Row space:** spanned by $(1, 0, 1, 2)$ and $(0, 1, 1, 1)$. Check orthogonality to $\mathbf{n}_1$: $-1 + 0 + 1 + 0 = 0$ and $0 - 1 + 1 + 0 = 0$. Check $\mathbf{n}_2$: $-2 + 0 + 0 + 2 = 0$ and $0 - 1 + 0 + 1 = 0$. All four dot products vanish, as the theory predicts.
- **Left null space** ($\mathbf{A}^\top\mathbf{y} = \mathbf{0}$): from the rows of $\mathbf{A}^\top$ we need $y_1 + y_3 = 0$ and $y_2 + y_3 = 0$ (the other two equations then hold automatically). Take $\mathbf{y} = (1, 1, -1)$. Its dimension is $m - r = 1$, and it is the relation "row 1 plus row 2 minus row 3 is zero".
- **Column space:** spanned by the first two columns $(1, 0, 1)$ and $(0, 1, 1)$. Dot products with $\mathbf{y}$: $1 + 0 - 1 = 0$ and $0 + 1 - 1 = 0$. Orthogonal, as expected.

```check
question: 'A $6 \times 4$ matrix has rank $3$. What are the dimensions of its null space and left null space?'
choices:
  - 'null space $1$, left null space $3$'
  - 'null space $3$, left null space $1$'
  - 'null space $1$, left null space $1$'
  - 'null space $2$, left null space $3$'
answer: 0
explanation: 'The null space lives in $\mathbb{R}^4$ and has dimension $n - r = 4 - 3 = 1$. The left null space lives in $\mathbb{R}^6$ and has dimension $m - r = 6 - 3 = 3$. The second option swaps the roles of rows and columns.'
```

## Why this matters for ML

- **Unidentifiable directions.** If $\mathbf{X}$ is a data matrix and $\mathbf{w}$ a weight vector, any $\mathbf{n} \in \operatorname{null}(\mathbf{X})$ can be added to $\mathbf{w}$ without changing a single prediction. The data cannot tell those weights apart; they are exactly the directions orthogonal to every sample.
- **Where the gradient lives.** For the squared error $\tfrac12\|\mathbf{X}\mathbf{w} - \mathbf{y}\|^2$ the gradient is $\mathbf{X}^\top(\mathbf{X}\mathbf{w} - \mathbf{y})$, which is a combination of the rows of $\mathbf{X}$, so it always lies in the row space. Starting gradient descent from $\mathbf{w} = \mathbf{0}$ therefore never leaves the row space and adds nothing in the null space. That is one reason the solution it finds is the shortest among all solutions.
- **Inconsistent equations.** $\mathbf{A}\mathbf{x} = \mathbf{b}$ is solvable exactly when $\mathbf{b}$ has no component in the left null space, that is, when $\mathbf{y}^\top\mathbf{b} = 0$ for every $\mathbf{y} \in \operatorname{null}(\mathbf{A}^\top)$. In the example above, a right-hand side needs $b_1 + b_2 - b_3 = 0$. When that fails, we want the closest $\mathbf{b}$ that works, which is the topic of the least-squares lesson.

```check
question: 'For the matrix in the worked example, can $\mathbf{A}\mathbf{x} = (1, 2, 5)^\top$ be solved exactly?'
choices:
  - 'Yes, because $\mathbf{A}$ has more columns than rows.'
  - 'No, because $(1, 1, -1)\cdot(1, 2, 5) = -2 \neq 0$, so the right-hand side is not in the column space.'
  - 'Yes, because the rank is $2$.'
  - 'No, because the null space is not trivial.'
answer: 1
explanation: 'A solution exists only if $\mathbf{b}$ lies in the column space, which is the orthogonal complement of the left null space. The left-null-space vector $(1, 1, -1)$ gives $1 + 2 - 5 = -2 \neq 0$, so $\mathbf{b}$ sticks out of the column space. Having more columns than rows does not guarantee solvability (rank $2 < 3$ rows), and a non-trivial null space affects uniqueness, not existence.'
```

## Summary

- Orthogonal non-zero vectors are independent: dot the relation with each vector in turn.
- $W^\perp$ collects everything orthogonal to $W$, and $\dim W + \dim W^\perp = n$.
- For an $m \times n$ matrix of rank $r$: $\operatorname{null}(\mathbf{A}) = \operatorname{row}(\mathbf{A})^\perp$ in $\mathbb{R}^n$ and $\operatorname{null}(\mathbf{A}^\top) = \operatorname{col}(\mathbf{A})^\perp$ in $\mathbb{R}^m$, with dimensions $n - r$ and $m - r$.
- Each space splits into two perpendicular pieces, and the matrix only sees one of them.
