---
slug: matrix-multiplication
title: "Multiplying matrices four ways"
summary: "Multiply matrices through the entry, column, row and outer-product views, check that shapes fit, see why the product is associative but not commutative, and estimate what it costs."
estimated_minutes: 20
prerequisites: [matrices]
problems: [cosine-similarity-matrix]
notation: [matrix-product]
---

If a matrix is a machine that turns vectors into vectors, then multiplying two matrices connects two machines in a row. The product $\mathbf{A}\mathbf{B}$ is the single matrix that does what $\mathbf{B}$ does and then $\mathbf{A}$. This lesson gives four ways of computing it, because each one explains something different.

## The shape rule

You can multiply $\mathbf{A} \in \mathbb{R}^{m \times n}$ by $\mathbf{B} \in \mathbb{R}^{n \times p}$, and the result has shape $m \times p$:

$$(m \times n)(n \times p) \to (m \times p)$$

The two inner numbers must be equal and they disappear; the outer numbers give the shape of the answer. A $4 \times 3$ matrix times a $3 \times 5$ matrix is fine and gives $4 \times 5$. A $4 \times 3$ times a $4 \times 3$ is not defined. Matching shapes first is the quickest way to catch a bug in model code.

## View 1: entry by entry

Entry $(i, j)$ of the product is the dot product of row $i$ of $\mathbf{A}$ with column $j$ of $\mathbf{B}$:

$$(\mathbf{A}\mathbf{B})_{ij} = \sum_{k=1}^{n} A_{ik} B_{kj}$$

### Worked example

Let

$$\mathbf{A} = \begin{bmatrix} 1 & 0 & 2 \\ -1 & 3 & 1 \end{bmatrix} \quad \mathbf{B} = \begin{bmatrix} 2 & 1 \\ 0 & -1 \\ 1 & 4 \end{bmatrix}$$

The shapes are $2 \times 3$ and $3 \times 2$, so the product is $2 \times 2$.

$$\begin{aligned}
(\mathbf{A}\mathbf{B})_{11} &= 1 \cdot 2 + 0 \cdot 0 + 2 \cdot 1 = 4 \\
(\mathbf{A}\mathbf{B})_{12} &= 1 \cdot 1 + 0 \cdot (-1) + 2 \cdot 4 = 9 \\
(\mathbf{A}\mathbf{B})_{21} &= (-1) \cdot 2 + 3 \cdot 0 + 1 \cdot 1 = -1 \\
(\mathbf{A}\mathbf{B})_{22} &= (-1) \cdot 1 + 3 \cdot (-1) + 1 \cdot 4 = 0
\end{aligned}$$

So $\mathbf{A}\mathbf{B} = \begin{bmatrix} 4 & 9 \\ -1 & 0 \end{bmatrix}$. This view is the definition and the one to use when you need a single entry.

```check
question: 'What is the entry $(\mathbf{A}\mathbf{B})_{21}$ for $\mathbf{A} = \begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}$ and $\mathbf{B} = \begin{bmatrix} 5 & 6 \\ 7 & 8 \end{bmatrix}$?'
answer: "43"
accept: ["43.0"]
explanation: 'It is the dot product of row $2$ of $\mathbf{A}$, which is $(3, 4)$, with column $1$ of $\mathbf{B}$, which is $(5, 7)$: $3 \cdot 5 + 4 \cdot 7 = 15 + 28 = 43$. The entry in row $1$, column $2$ is a different number, $22$.'
```

## View 2: column by column

Each column of $\mathbf{A}\mathbf{B}$ is $\mathbf{A}$ applied to the matching column of $\mathbf{B}$:

$$\mathbf{A}\mathbf{B} = \big[\, \mathbf{A}\mathbf{b}_1 \;\; \mathbf{A}\mathbf{b}_2 \;\; \cdots \;\; \mathbf{A}\mathbf{b}_p \,\big]$$

In the example, $\mathbf{b}_1 = (2, 0, 1)$ and $\mathbf{A}\mathbf{b}_1 = (2 + 0 + 2,\ -2 + 0 + 1) = (4, -1)$, which is the first column of the answer. This is the "machines in a row" picture: $\mathbf{B}$ turns each input column into an intermediate vector and $\mathbf{A}$ then turns that into the output. It also says that a matrix product processes many vectors at once.

## View 3: row by row

Each row of $\mathbf{A}\mathbf{B}$ is the matching row of $\mathbf{A}$ multiplied into $\mathbf{B}$, a combination of the rows of $\mathbf{B}$ whose coefficients come from that row of $\mathbf{A}$. In the example the first row of $\mathbf{A}$ is $(1, 0, 2)$, so the first row of the product is $1 \cdot (2, 1) + 0 \cdot (0, -1) + 2 \cdot (1, 4) = (4, 9)$. Left-multiplying mixes rows; right-multiplying mixes columns.

## View 4: a sum of outer products

Pair up column $k$ of $\mathbf{A}$ with row $k$ of $\mathbf{B}$. Each pair makes a full $m \times p$ matrix (an outer product, in the notation of a later lesson), and the product is their sum:

$$\mathbf{A}\mathbf{B} = \sum_{k=1}^{n} \text{(column } k \text{ of } \mathbf{A}) \, (\text{row } k \text{ of } \mathbf{B})$$

In each term, entry $(i, j)$ is the $i$-th entry of the column times the $j$-th entry of the row. For the example, with the three columns of $\mathbf{A}$ being $(1, -1)$, $(0, 3)$ and $(2, 1)$ and the three rows of $\mathbf{B}$ being $(2, 1)$, $(0, -1)$ and $(1, 4)$:

$$\begin{bmatrix} 2 & 1 \\ -2 & -1 \end{bmatrix} + \begin{bmatrix} 0 & 0 \\ 0 & -3 \end{bmatrix} + \begin{bmatrix} 2 & 8 \\ 1 & 4 \end{bmatrix} = \begin{bmatrix} 4 & 9 \\ -1 & 0 \end{bmatrix}$$

Same matrix a fourth time. This view shows the product as a sum of $n$ simple pieces, which is how low-rank approximations and many gradient formulas are built.

```check
question: 'Which product is NOT defined?'
choices:
  - '$(4 \times 3)(3 \times 5)$'
  - '$(1 \times 6)(6 \times 1)$'
  - '$(2 \times 3)(2 \times 3)$'
  - '$(5 \times 5)(5 \times 5)$'
answer: 2
explanation: 'The inner sizes must match: $3$ and $2$ do not. The second product is a row times a column and gives a $1 \times 1$ matrix, the dot product. The others have matching inner sizes.'
```

## What does and does not carry over from numbers

Matrix multiplication behaves like number multiplication in some ways:

- **Associative:** $(\mathbf{A}\mathbf{B})\mathbf{C} = \mathbf{A}(\mathbf{B}\mathbf{C})$, so the parentheses can go anywhere and we simply write $\mathbf{A}\mathbf{B}\mathbf{C}$.
- **Distributive:** $\mathbf{A}(\mathbf{B} + \mathbf{C}) = \mathbf{A}\mathbf{B} + \mathbf{A}\mathbf{C}$.

but not in one important way. It is **not commutative**: usually $\mathbf{A}\mathbf{B} \ne \mathbf{B}\mathbf{A}$, and often one of the two is not even defined. Even for square matrices:

$$\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}\begin{bmatrix} 0 & 1 \\ 1 & 0 \end{bmatrix} = \begin{bmatrix} 2 & 1 \\ 4 & 3 \end{bmatrix} \qquad \begin{bmatrix} 0 & 1 \\ 1 & 0 \end{bmatrix}\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix} = \begin{bmatrix} 3 & 4 \\ 1 & 2 \end{bmatrix}$$

The second matrix swaps things: on the right of $\mathbf{A}$ it swaps the columns of $\mathbf{A}$, on the left it swaps the rows. Since "do $\mathbf{B}$, then $\mathbf{A}$" is a different instruction from "do $\mathbf{A}$, then $\mathbf{B}$", this is exactly as it should be, just like putting on socks and then shoes.

## The cost of multiplying

Computing $\mathbf{A}\mathbf{B}$ for $m \times n$ and $n \times p$ matrices takes one multiply-add for each of the $n$ terms in each of the $m \cdot p$ entries, so $\Theta(mnp)$ operations in total. Cost is why the order of an associative product matters. Take square $1000 \times 1000$ matrices $\mathbf{A}$ and $\mathbf{B}$ and a vector $\mathbf{x}$ with $1000$ entries.

- $(\mathbf{A}\mathbf{B})\mathbf{x}$: forming $\mathbf{A}\mathbf{B}$ costs $1000^3 = 10^9$, then the matrix-vector product costs $10^6$.
- $\mathbf{A}(\mathbf{B}\mathbf{x})$: two matrix-vector products cost $2 \times 10^6$.

Same answer, a factor of about $500$ apart in work. Reverse-mode automatic differentiation exploits this: it propagates vectors (or batches of them) backwards through the layers instead of forming full Jacobian matrices.

## Matrix products in machine learning

A **layer applied to a batch** is one matrix product. Stack $32$ input vectors as the rows of $\mathbf{X} \in \mathbb{R}^{32 \times 784}$ and store the weights as $\mathbf{W} \in \mathbb{R}^{784 \times 128}$ (the transpose of the $h \times d$ layout used earlier, which the next lesson explains). Then $\mathbf{X}\mathbf{W} \in \mathbb{R}^{32 \times 128}$ computes all $32$ outputs together, and GPUs are built to do exactly that. A **batched** product extends this with leading axes: a stack of $B$ matrix pairs is multiplied pair by pair, the building block of attention.

**All pairwise similarities** are one product too. If the rows of $\mathbf{A}$ and $\mathbf{B}$ are unit vectors, the product of $\mathbf{A}$ with the transpose of $\mathbf{B}$ has the cosine similarity of row $i$ of $\mathbf{A}$ with row $j$ of $\mathbf{B}$ at position $(i, j)$, which is how the practice problem computes every pair at once without a Python loop.

```python
import numpy as np

A = np.array([[1, 0, 2], [-1, 3, 1]])
B = np.array([[2, 1], [0, -1], [1, 4]])
print(A @ B)                                              # [[ 4  9] [-1  0]]
print(sum(np.outer(A[:, k], B[k, :]) for k in range(3)))  # the same matrix
```

```check
question: 'For square matrices $\mathbf{A}$ and $\mathbf{B}$ of the same size, which statement is always true?'
choices:
  - '$\mathbf{A}\mathbf{B} = \mathbf{B}\mathbf{A}$'
  - '$(\mathbf{A}\mathbf{B})\mathbf{C} = \mathbf{A}(\mathbf{B}\mathbf{C})$ whenever $\mathbf{C}$ has a compatible shape'
  - '$\mathbf{A}\mathbf{B}$ has more entries than $\mathbf{A}$'
  - '$\mathbf{A}\mathbf{B} = \mathbf{0}$ only if $\mathbf{A} = \mathbf{0}$ or $\mathbf{B} = \mathbf{0}$'
answer: 1
explanation: 'Associativity holds for every compatible triple. Commutativity fails in general (see the swap matrix above), the product of two $n \times n$ matrices is again $n \times n$ so it has the same number of entries, and two non-zero matrices can multiply to zero, for example $\begin{bmatrix} 1 & 0 \\ 0 & 0 \end{bmatrix}\begin{bmatrix} 0 & 0 \\ 0 & 1 \end{bmatrix} = \mathbf{0}$.'
```
