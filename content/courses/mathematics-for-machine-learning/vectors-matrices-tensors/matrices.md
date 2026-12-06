---
slug: matrices
title: "Matrices as tables and as maps"
summary: "Read a matrix's shape and entries, multiply a matrix by a vector as row dot products and as a combination of columns, and see the matrix as a function from one space of vectors to another."
estimated_minutes: 20
prerequisites: [dot-product, functions-and-mappings]
labs: [matrix-transform-2d]
notation: [matrix-in-rmn, matrix-entry, matrix-column, matrix-vector-product]
---

A matrix is a rectangular table of numbers. That description is accurate and not very useful. The useful description is that a matrix is a machine: feed it a vector and it returns another vector. Almost every layer of every neural network is such a machine.

## Shape and entries

A matrix with $m$ rows and $n$ columns has **shape** $m \times n$, and we write $\mathbf{A} \in \mathbb{R}^{m \times n}$. Rows come first. For example

$$\mathbf{A} = \begin{bmatrix} 1 & 2 & 0 \\ 3 & -1 & 4 \end{bmatrix} \in \mathbb{R}^{2 \times 3}$$

has two rows and three columns. The entry in row $i$ and column $j$ is $A_{ij}$ (some books write $a_{ij}$ or $A_{i,j}$). Here $A_{12} = 2$ and $A_{21} = 3$. The order of the indices matters: row, then column. The whole $j$-th column, as a vector in $\mathbb{R}^m$, is written $\mathbf{a}_j$. So $\mathbf{a}_1 = (1, 3)$, $\mathbf{a}_2 = (2, -1)$ and $\mathbf{a}_3 = (0, 4)$. Mathematical notation counts from $1$, while NumPy counts from $0$, so $A_{12}$ is `A[0, 1]` in code.

A vector is just a matrix with one column (shape $n \times 1$), and a scalar is a $1 \times 1$ matrix. This lets a single set of rules cover all three.

```check
question: 'For the matrix $\mathbf{A}$ above, what is $A_{23}$?'
answer: "4"
accept: ["4.0"]
explanation: '$A_{23}$ is in row $2$, column $3$. The second row is $[3, -1, 4]$ and its third entry is $4$. Swapping the indices would ask for $A_{32}$, which does not exist because $\mathbf{A}$ has only two rows.'
```

## Matrix times vector, view one: row dot products

Take $\mathbf{x} \in \mathbb{R}^n$. The product $\mathbf{A}\mathbf{x}$ is defined when $\mathbf{A}$ has $n$ columns, and it is a vector with one entry per row of $\mathbf{A}$. Entry $i$ is the dot product of row $i$ with $\mathbf{x}$:

$$(\mathbf{A}\mathbf{x})_i = \sum_{j=1}^{n} A_{ij} x_j$$

### Worked example

Let $\mathbf{x} = (2, 1, -1)$ and use the matrix above.

$$\mathbf{A}\mathbf{x} = \begin{bmatrix} 1 \cdot 2 + 2 \cdot 1 + 0 \cdot (-1) \\ 3 \cdot 2 + (-1) \cdot 1 + 4 \cdot (-1) \end{bmatrix} = \begin{bmatrix} 4 \\ 1 \end{bmatrix}$$

A $2 \times 3$ matrix took a vector in $\mathbb{R}^3$ and returned one in $\mathbb{R}^2$. The shape rule is: $(m \times n)$ times $(n)$ gives $(m)$, where a shape written $(n)$ means a one-axis array, NumPy's `(n,)`. The inner sizes must match, and the outer sizes survive. If $\mathbf{x}$ had four components this product would simply not exist.

## View two: a combination of columns

Group the same arithmetic by columns instead of rows:

$$\mathbf{A}\mathbf{x} = x_1 \mathbf{a}_1 + x_2 \mathbf{a}_2 + \cdots + x_n \mathbf{a}_n$$

The entries of $\mathbf{x}$ are the coefficients of a linear combination of the columns of $\mathbf{A}$. Check it on the example:

$$2\begin{bmatrix} 1 \\ 3 \end{bmatrix} + 1\begin{bmatrix} 2 \\ -1 \end{bmatrix} + (-1)\begin{bmatrix} 0 \\ 4 \end{bmatrix} = \begin{bmatrix} 2 \\ 6 \end{bmatrix} + \begin{bmatrix} 2 \\ -1 \end{bmatrix} + \begin{bmatrix} 0 \\ -4 \end{bmatrix} = \begin{bmatrix} 4 \\ 1 \end{bmatrix}$$

Same answer, different story. The row view is best for computing one output entry at a time: "this output is a weighted sum of the inputs". The column view is best for understanding what the matrix can produce: every possible output $\mathbf{A}\mathbf{x}$ is a combination of the columns, so the columns decide which outputs are reachable. This second view returns in Module 3 for linear systems and in Module 4 for rank.

```check
question: 'Let $\mathbf{B} = \begin{bmatrix} 2 & 0 \\ 1 & 3 \\ -1 & 1 \end{bmatrix}$ and $\mathbf{x} = (1, 2)$. What is the shape of $\mathbf{B}\mathbf{x}$, and what is its first entry?'
choices:
  - 'Shape $(2)$, first entry $2$'
  - 'Shape $(3)$, first entry $2$'
  - 'Shape $(3)$, first entry $7$'
  - '$\mathbf{B}\mathbf{x}$ is not defined'
answer: 1
explanation: '$\mathbf{B}$ is $3 \times 2$ and $\mathbf{x}$ has $2$ components, so the product is defined and has $3$ entries. The first is $2 \cdot 1 + 0 \cdot 2 = 2$. The full result is $(2, 7, 1)$; the value $7$ is the second entry, not the first.'
```

## A matrix is a map

Fix $\mathbf{A} \in \mathbb{R}^{m \times n}$. The rule $\mathbf{x} \mapsto \mathbf{A}\mathbf{x}$ is a function $\mathbb{R}^n \to \mathbb{R}^m$, in the notation of the earlier lesson on functions. It is a **linear map**, meaning it respects the two vector operations:

$$\mathbf{A}(\mathbf{x} + \mathbf{y}) = \mathbf{A}\mathbf{x} + \mathbf{A}\mathbf{y} \qquad \mathbf{A}(\alpha\mathbf{x}) = \alpha\,\mathbf{A}\mathbf{x}$$

Straight lines stay straight, the origin stays put ($\mathbf{A}\mathbf{0} = \mathbf{0}$), and equally spaced points stay equally spaced. The columns tell you everything: $\mathbf{a}_j$ is where the $j$-th coordinate axis direction lands.

Here is a concrete case in the plane. Let

$$\mathbf{R} = \begin{bmatrix} 0 & -1 \\ 1 & 0 \end{bmatrix}$$

Then $\mathbf{R}(1, 0) = (0, 1)$ and $\mathbf{R}(0, 1) = (-1, 0)$: the first axis direction moves to the second, and the second to the negative first. Every vector is turned a quarter turn anticlockwise. The lab below shows this for any $2 \times 2$ matrix: edit the entries, or drag the two columns, and watch the grid follow.

```lab
key: matrix-transform-2d
```

Set the matrix to $\mathbf{R}$ above and confirm that the unit square rotates without changing its area. Then try a matrix whose second column is a multiple of the first and see the whole plane squashed onto a line.

## Matrices in machine learning

A **linear layer** with $d$ inputs and $h$ outputs computes

$$\mathbf{y} = \mathbf{W}\mathbf{x} + \mathbf{b}$$

with a weight matrix $\mathbf{W} \in \mathbb{R}^{h \times d}$ and a bias vector $\mathbf{b} \in \mathbb{R}^h$. Row $i$ of $\mathbf{W}$ holds the weights of output unit $i$, so each output is a dot product followed by an offset. A layer taking a flattened $28 \times 28$ image ($784$ inputs) to $128$ units has $128 \cdot 784 = 100{,}352$ weights plus $128$ biases. Training adjusts every one of those entries. The map is linear, so stacking two such layers with nothing between them gives one linear map again; the non-linear activations between layers are what make deep networks more than a single matrix.

```python
import numpy as np

A = np.array([[1.0, 2.0, 0.0],
              [3.0, -1.0, 4.0]])
x = np.array([2.0, 1.0, -1.0])
print(A @ x)                                    # [4. 1.]
print(2 * A[:, 0] + 1 * A[:, 1] - 1 * A[:, 2])  # same, as a column combination
```

```check
question: 'Using $\mathbf{R} = \begin{bmatrix} 0 & -1 \\ 1 & 0 \end{bmatrix}$, what is $\mathbf{R}(3, 2)$?'
choices:
  - '$(3, 2)$'
  - '$(-2, 3)$'
  - '$(2, -3)$'
  - '$(-3, -2)$'
answer: 1
explanation: 'Row dot products: the first entry is $0 \cdot 3 + (-1) \cdot 2 = -2$ and the second is $1 \cdot 3 + 0 \cdot 2 = 3$. So $\mathbf{R}(3, 2) = (-2, 3)$, which is $(3, 2)$ turned a quarter turn anticlockwise.'
```
