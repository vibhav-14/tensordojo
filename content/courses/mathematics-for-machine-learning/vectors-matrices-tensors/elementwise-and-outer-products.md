---
slug: elementwise-and-outer-products
title: "Hadamard, outer and Kronecker products"
summary: "Tell the element-wise product apart from the matrix product, build rank-one matrices with the outer product, meet the Kronecker product in outline, and see where each appears in gates and weight gradients."
estimated_minutes: 15
prerequisites: [matrix-multiplication]
problems: [sigmoid, tensor-product]
notation: [hadamard-product, outer-product, kronecker-product]
---

"Multiply two matrices" can mean at least three different things. The matrix product from the last lesson is only one of them. Papers mark the others with their own symbols, and confusing them is a classic source of bugs, so this lesson sets them side by side.

## Element-wise functions and the Hadamard product

Many operations act on each entry on its own. An **element-wise function** applies a scalar function to every entry: $\sigma(\mathbf{A})$ has entries $\sigma(A_{ij})$. The sigmoid, ReLU and tanh activations are all used this way, and the practice problem asks for a sigmoid that works on a number or on an array of any shape.

The **Hadamard product** $\mathbf{A} \odot \mathbf{B}$ is the element-wise product of two matrices of the same shape:

$$(\mathbf{A} \odot \mathbf{B})_{ij} = A_{ij} B_{ij}$$

### Worked example

$$\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix} \odot \begin{bmatrix} 5 & 6 \\ 7 & 8 \end{bmatrix} = \begin{bmatrix} 5 & 12 \\ 21 & 32 \end{bmatrix} \qquad \text{while} \qquad \begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix} \begin{bmatrix} 5 & 6 \\ 7 & 8 \end{bmatrix} = \begin{bmatrix} 19 & 22 \\ 43 & 50 \end{bmatrix}$$

Same two inputs, different outputs. The Hadamard product needs equal shapes (broadcasting, two lessons ahead, relaxes that), is commutative and associative, and always has the shape of its inputs. The matrix product needs matching inner sizes, is not commutative and mixes entries across rows and columns.

In NumPy the star is the Hadamard product and the at-sign is the matrix product. For two square matrices both run without complaint and quietly give different numbers, so choose the symbol deliberately.

```check
question: 'In NumPy, `A * B` for two arrays of the same shape computes...'
choices:
  - 'the matrix product $\mathbf{A}\mathbf{B}$'
  - 'the Hadamard product $\mathbf{A} \odot \mathbf{B}$'
  - 'the outer product of the flattened arrays'
  - 'the dot product of the two arrays'
answer: 1
explanation: 'The star multiplies matching entries and returns an array of the same shape. The matrix product is written `A @ B` (or `np.matmul`), and a dot product returns a single number for vectors.'
```

## The outer product

The dot product multiplies two vectors into a number. The **outer product** multiplies them into a matrix. For $\mathbf{u} \in \mathbb{R}^m$ and $\mathbf{v} \in \mathbb{R}^n$,

$$\mathbf{u}\mathbf{v}^\top \in \mathbb{R}^{m \times n}, \qquad (\mathbf{u}\mathbf{v}^\top)_{ij} = u_i v_j$$

This is just the matrix product of a column $(m \times 1)$ with a row $(1 \times n)$, Some authors write it $\mathbf{u} \otimes \mathbf{v}$, but for column vectors the Kronecker product below turns that symbol into a single column of length $mn$, an $mn \times 1$ array, so this course always writes the outer product as $\mathbf{u}\mathbf{v}^\top$. Compare $\mathbf{u}^\top\mathbf{v}$, defined when the two vectors have the same length, a $(1 \times m)(m \times 1)$ product and therefore a single number: the transposes sit on opposite sides.

For $\mathbf{u} = (1, 2, 3)$ and $\mathbf{v} = (4, 5)$:

$$\mathbf{u}\mathbf{v}^\top = \begin{bmatrix} 1 \cdot 4 & 1 \cdot 5 \\ 2 \cdot 4 & 2 \cdot 5 \\ 3 \cdot 4 & 3 \cdot 5 \end{bmatrix} = \begin{bmatrix} 4 & 5 \\ 8 & 10 \\ 12 & 15 \end{bmatrix}$$

Every row is a multiple of $\mathbf{v}^\top$ and every column is a multiple of $\mathbf{u}$. A matrix built this way is **rank one**: it has a single independent direction in its columns, however big it is. The outer product is the building block of the fourth view of matrix multiplication, where a product is a sum of such rank-one pieces.

```check
question: 'What is entry $(2, 1)$ of the outer product $\mathbf{u}\mathbf{v}^\top$ with $\mathbf{u} = (1, 2, 3)$ and $\mathbf{v} = (4, 5)$?'
answer: "8"
accept: ["8.0"]
explanation: 'Entry $(i, j)$ is $u_i v_j$. With $i = 2$ and $j = 1$ that is $u_2 v_1 = 2 \cdot 4 = 8$. The result has shape $3 \times 2$.'
```

## The Kronecker product, in outline

The **Kronecker product** $\mathbf{A} \otimes \mathbf{B}$ replaces every entry $A_{ij}$ of $\mathbf{A}$ with the whole block $A_{ij}\mathbf{B}$. If $\mathbf{A}$ is $m \times n$ and $\mathbf{B}$ is $p \times q$, the result is $mp \times nq$. For example

$$\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix} \otimes \begin{bmatrix} 0 & 1 \\ 1 & 0 \end{bmatrix} = \begin{bmatrix} 0 & 1 & 0 & 2 \\ 1 & 0 & 2 & 0 \\ 0 & 3 & 0 & 4 \\ 3 & 0 & 4 & 0 \end{bmatrix}$$

You will rarely compute one by hand. It matters because it describes operations on structured data compactly (a map applied separately along two axes of a grid), and because approximate second-order optimisers in deep learning rely on a Kronecker-structured approximation to make huge matrices manageable. For now it is enough to recognise the symbol and the block pattern.

## Where they appear in neural networks

**Gating.** A gate is a vector of numbers between $0$ and $1$ that decides how much of another vector to let through, and "how much of each entry" is a Hadamard product. An LSTM updates its cell state with

$$\mathbf{c}_t = \mathbf{f}_t \odot \mathbf{c}_{t-1} + \mathbf{i}_t \odot \tilde{\mathbf{c}}_t$$

where the forget gate $\mathbf{f}_t$ and the input gate $\mathbf{i}_t$ come from sigmoids. Gated linear units compute $(\mathbf{x}\mathbf{W}) \odot \sigma(\mathbf{x}\mathbf{V})$ in the same spirit, and dropout multiplies activations by a random $0/1$ mask. In every case a value $\approx 0$ in the gate switches the matching entry off.

**Weight gradients.** Suppose a layer computes $\mathbf{y} = \mathbf{W}\mathbf{x}$ and the loss $L$ has gradient $\boldsymbol{\delta}$ with respect to $\mathbf{y}$ (the vector of slopes $\partial L / \partial y_i$, a derivative you will meet properly in Module 9). Weight $W_{ij}$ affects only output $y_i$, through the input $x_j$, so its gradient is $\delta_i x_j$ (you will derive this in Module 9). In matrix form,

$$\frac{\partial L}{\partial \mathbf{W}} = \boldsymbol{\delta}\,\mathbf{x}^\top$$

an outer product. With $\boldsymbol{\delta} = (0.5, -1)$ and $\mathbf{x} = (2, 3)$ the gradient is $\begin{bmatrix} 1 & 1.5 \\ -2 & -3 \end{bmatrix}$. Over a batch, the gradient is the sum of one such outer product per example, which is again the "sum of outer products" view of a matrix product.

```check
question: 'Which statement about the two products $\mathbf{u}^\top\mathbf{v}$ and $\mathbf{u}\mathbf{v}^\top$, for $\mathbf{u}, \mathbf{v} \in \mathbb{R}^n$, is correct?'
choices:
  - 'Both are single numbers.'
  - 'The first is a single number and the second is an $n \times n$ matrix.'
  - 'The first is an $n \times n$ matrix and the second is a single number.'
  - 'Both are $n \times n$ matrices.'
answer: 1
explanation: 'A row times a column, $(1 \times n)(n \times 1)$, is $1 \times 1$: the dot product. A column times a row, $(n \times 1)(1 \times n)$, is $n \times n$: the outer product.'
```

```python
import numpy as np

A = np.array([[1, 2], [3, 4]])
B = np.array([[5, 6], [7, 8]])
print(A * B)                              # [[ 5 12] [21 32]]  Hadamard
print(A @ B)                              # [[19 22] [43 50]]  matrix product
print(np.outer([1, 2, 3], [4, 5]))        # [[ 4  5] [ 8 10] [12 15]]
```
