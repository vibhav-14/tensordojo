---
slug: jacobians
title: "Jacobians and linearisation of maps"
summary: "Compute the Jacobian matrix of a vector-valued function, use it as the best linear approximation of the function near a point, and read the shapes and structure of the Jacobians of neural network layers."
estimated_minutes: 21
prerequisites: [gradients, matrices]
problems: [sigmoid]
notation: [jacobian, jacobian-entry, gradient, hadamard-product]
---

A gradient describes how one number depends on many. But most of a network's computation is vector in, vector out: a layer takes a vector of activations and returns another. The object that describes how every output depends on every input is a matrix, the Jacobian, and it is the single most reused idea in the rest of this module.

## Vector-valued functions

A function $\mathbf{f} : \mathbb{R}^n \to \mathbb{R}^m$ takes $n$ numbers and returns $m$ numbers. It is the same as $m$ scalar functions $f_1, \dots, f_m$ of the same $n$ inputs, stacked in a column: $\mathbf{f}(\mathbf{x}) = (f_1(\mathbf{x}), \dots, f_m(\mathbf{x}))^\top$. A dense layer, an activation applied to a vector, and a whole network are all of this type.

## The Jacobian matrix

The **Jacobian** of $\mathbf{f}$ at $\mathbf{x}$ is the matrix of all first-order partial derivatives, with one row per output and one column per input:

$$\mathbf{J}_f(\mathbf{x}) = \frac{\partial \mathbf{f}}{\partial \mathbf{x}} = \begin{pmatrix} \partial f_1/\partial x_1 & \cdots & \partial f_1/\partial x_n \\ \vdots & & \vdots \\ \partial f_m/\partial x_1 & \cdots & \partial f_m/\partial x_n \end{pmatrix}, \qquad J_{ij} = \frac{\partial f_i}{\partial x_j}$$

Its shape is $m \times n$, outputs by inputs, the same shape as a matrix that maps $\mathbb{R}^n$ to $\mathbb{R}^m$. Row $i$ is the transposed gradient $\nabla f_i^\top$ of the $i$-th output, and column $j$ tells how the whole output vector moves when only $x_j$ is nudged. For a scalar function ($m = 1$) the Jacobian is a single row, the transpose of the gradient. This is the one place where conventions bite: we keep gradients as columns and Jacobians as matrices with outputs as rows.

### Worked example

Let $\mathbf{f}(x, y) = (xy,\; x^2 + y)^\top$, so $f_1 = xy$ and $f_2 = x^2 + y$. The partials are $\partial_x f_1 = y$, $\partial_y f_1 = x$, $\partial_x f_2 = 2x$, $\partial_y f_2 = 1$, and

$$\mathbf{J} = \begin{pmatrix} y & x \\ 2x & 1 \end{pmatrix}$$

At the point $(2, 3)$: $\mathbf{f}(2, 3) = (6, 7)^\top$ and $\mathbf{J} = \begin{pmatrix} 3 & 2 \\ 4 & 1 \end{pmatrix}$.

```check
question: 'A function maps $\mathbb{R}^5$ to $\mathbb{R}^3$. What is the shape of its Jacobian?'
choices:
  - '$3 \times 5$'
  - '$5 \times 3$'
  - '$3 \times 3$'
  - '$15 \times 1$'
answer: 0
explanation: 'There is one row per output ($m = 3$) and one column per input ($n = 5$), so the shape is $3 \times 5$. The $5 \times 3$ shape is the transpose, which is the shape of the matrix that carries gradients backwards.'
```

## The best linear approximation

The Jacobian is the derivative of a vector function in the sense that matters: it is the linear map that best approximates $\mathbf{f}$ near a point.

$$\mathbf{f}(\mathbf{x} + \boldsymbol{\delta}) \approx \mathbf{f}(\mathbf{x}) + \mathbf{J}_f(\mathbf{x})\,\boldsymbol{\delta}$$

The error shrinks faster than the size of $\boldsymbol{\delta}$, which means it is of second order. This is the same statement as the one-variable $f(x + h) \approx f(x) + f'(x)h$, with the slope replaced by a matrix.

For the example, take the step $\boldsymbol{\delta} = (0.1, -0.1)^\top$ from $(2, 3)$:

$$\mathbf{J}\boldsymbol{\delta} = \begin{pmatrix} 3(0.1) + 2(-0.1) \\ 4(0.1) + 1(-0.1) \end{pmatrix} = \begin{pmatrix} 0.1 \\ 0.3 \end{pmatrix}, \qquad \text{prediction } \begin{pmatrix} 6.1 \\ 7.3 \end{pmatrix}$$

The true value is $\mathbf{f}(2.1, 2.9) = (6.09, 7.31)^\top$. The approximation is off by $0.01$ in each entry, for a step of length about $0.14$: close, and it improves quickly for smaller steps (halve the step and the error falls by about a factor of four).

Imagine a small square grid of points around $(2, 3)$. The map $\mathbf{f}$ bends that grid slightly. Over a small enough patch, the bending is invisible and the grid is simply carried to a tilted parallelogram, the one described by the matrix $\mathbf{J}$. That is linearisation: locally, every smooth map looks like a matrix.

```check
question: 'For $\mathbf{f}(x, y) = (xy,\; x^2 + y)^\top$, what is the entry $J_{21}$ of the Jacobian at the point $(2, 3)$?'
answer: "4"
accept: ["4.0"]
explanation: '$J_{21} = \partial f_2 / \partial x_1$, the derivative of the second output $x^2 + y$ with respect to the first input $x$. That is $2x = 4$ at $x = 2$. Row index first (output), column index second (input).'
```

## Jacobians of layers

**A linear layer.** For $\mathbf{z} = \mathbf{W}\mathbf{x} + \mathbf{b}$ with $\mathbf{W}$ of shape $m \times n$, each output is $z_i = \sum_j W_{ij}x_j + b_i$, so $\partial z_i / \partial x_j = W_{ij}$. The Jacobian with respect to the input is the weight matrix itself,

$$\frac{\partial \mathbf{z}}{\partial \mathbf{x}} = \mathbf{W}$$

It does not depend on $\mathbf{x}$ because a linear map is its own linearisation, and the linear approximation is exact. The bias only shifts the output, and has no effect on the Jacobian with respect to $\mathbf{x}$.

**An element-wise activation.** Apply a scalar function $\sigma$ to each entry, $a_i = \sigma(z_i)$. Output $i$ depends only on input $i$, so every off-diagonal partial is zero and the Jacobian is **diagonal**:

$$\frac{\partial \mathbf{a}}{\partial \mathbf{z}} = \operatorname{diag}\big(\sigma'(z_1), \dots, \sigma'(z_m)\big)$$

For the sigmoid, $\sigma'(z) = \sigma(z)\big(1 - \sigma(z)\big)$. At $z = 0$ that is $0.25$ and at $z = 2$ it is about $0.105$. For a ReLU the diagonal entries are $1$ where $z_i > 0$ and $0$ where $z_i < 0$. In practice nobody stores a diagonal matrix: multiplying by $\operatorname{diag}(\mathbf{d})$ is the same as multiplying element-wise by the vector $\mathbf{d}$.

```check
question: 'A ReLU is applied element-wise to $\mathbf{z} = (-1, 2, 3)^\top$. What is the Jacobian $\partial\mathbf{a}/\partial\mathbf{z}$?'
choices:
  - '$\operatorname{diag}(0, 1, 1)$'
  - '$\operatorname{diag}(-1, 2, 3)$'
  - 'A full $3 \times 3$ matrix of ones.'
  - '$\operatorname{diag}(1, 1, 1)$'
answer: 0
explanation: 'The Jacobian of an element-wise map is diagonal, and each diagonal entry is the derivative of the scalar function at that input. ReLU has slope $0$ for negative inputs and $1$ for positive inputs, so the diagonal is $(0, 1, 1)$.'
```

### A whole layer

Combine the two: $\mathbf{a} = \sigma(\mathbf{W}\mathbf{x} + \mathbf{b})$. Take $\mathbf{W} = \begin{pmatrix} 1 & -1 & 2 \\ 0.5 & 3 & -2 \end{pmatrix}$, $\mathbf{b} = (0.5, -1)^\top$ and $\mathbf{x} = (1, 2, 0.5)^\top$. Then $\mathbf{z} = \mathbf{W}\mathbf{x} + \mathbf{b} = (0.5, 4.5)^\top$ and the sigmoid slopes are $\sigma'(z) \approx (0.2350, 0.0109)$. The next lesson shows that the Jacobian of the composition is the product of the two,

$$\frac{\partial \mathbf{a}}{\partial \mathbf{x}} = \operatorname{diag}\big(\sigma'(\mathbf{z})\big)\,\mathbf{W} \approx \begin{pmatrix} 0.2350 & -0.2350 & 0.4700 \\ 0.0054 & 0.0326 & -0.0217 \end{pmatrix}$$

which scales row $i$ of $\mathbf{W}$ by the slope of unit $i$. A finite-difference Jacobian, computed column by column, agrees to six digits. The second unit's slope factor is about twenty times smaller than the first's because that unit is **saturated** ($z = 4.5$ sits on the flat part of the sigmoid): wiggling the input barely changes its output. This is the Jacobian view of the vanishing gradient seen in one variable.

The practice problem computes the sigmoid itself; its slope $\sigma(1 - \sigma)$ is what fills the diagonal of the Jacobian above.

## The determinant of a square Jacobian

When $m = n$ the Jacobian is square and has a determinant. A linear map with matrix $\mathbf{J}$ scales areas by $|\det \mathbf{J}|$, so the determinant of the Jacobian tells how $\mathbf{f}$ stretches or squeezes tiny regions near $\mathbf{x}$, and its sign tells whether orientation is preserved. In the example, $\det\begin{pmatrix} 3 & 2 \\ 4 & 1 \end{pmatrix} = 3 - 8 = -5$. A tiny square around $(2, 3)$ is mapped to a region with about five times the area, and flipped. The final lesson of this module puts this to work for integrals and probability densities.

```check
question: 'For the layer $\mathbf{z} = \mathbf{W}\mathbf{x} + \mathbf{b}$ with $\mathbf{W} \in \mathbb{R}^{4 \times 6}$, which statement about $\partial\mathbf{z}/\partial\mathbf{x}$ is correct?'
choices:
  - 'It equals $\mathbf{W}$ for every $\mathbf{x}$, and has shape $4 \times 6$.'
  - 'It equals $\mathbf{W} + \mathbf{b}$.'
  - 'It equals $\mathbf{W}^\top$, with shape $6 \times 4$.'
  - 'It depends on $\mathbf{x}$ and must be computed at each point.'
answer: 0
explanation: 'Each output is linear in the inputs, so $\partial z_i/\partial x_j = W_{ij}$ everywhere: the Jacobian is $\mathbf{W}$, with outputs as rows. It does not involve $\mathbf{b}$ or $\mathbf{x}$. The transpose $\mathbf{W}^\top$ appears when gradients are pushed backwards through the layer, which is the topic of the next lesson.'
```
