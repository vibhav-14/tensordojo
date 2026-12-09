---
slug: multivariate-chain-rule
title: "The chain rule in many dimensions"
summary: "Differentiate compositions of vector-valued functions as products of Jacobians and as sums over paths in a computational graph, and compute the gradients of a small two-layer network by hand."
estimated_minutes: 24
prerequisites: [jacobians, chain-rule]
problems: [linear-regression-gd-step]
notation: [chain-rule-jacobian, total-versus-partial, jacobian, gradient, chain-rule-leibniz]
---

In one variable the chain rule multiplies slopes along a chain. Real networks pass vectors from layer to layer, and one parameter can influence the loss along several routes at once. The rule that handles all of that is still the chain rule, now written with matrices.

## Compositions of vector functions

Let $\mathbf{g} : \mathbb{R}^n \to \mathbb{R}^m$ and $\mathbf{f} : \mathbb{R}^m \to \mathbb{R}^p$, and consider the composition $\mathbf{f}(\mathbf{g}(\mathbf{x}))$. Near $\mathbf{x}$, $\mathbf{g}$ is approximated by the matrix $\mathbf{J}_g(\mathbf{x})$, and near $\mathbf{g}(\mathbf{x})$, $\mathbf{f}$ is approximated by $\mathbf{J}_f(\mathbf{g}(\mathbf{x}))$. Applying one linear map after the other multiplies the matrices:

$$\mathbf{J}_{f \circ g}(\mathbf{x}) = \mathbf{J}_f\big(\mathbf{g}(\mathbf{x})\big)\;\mathbf{J}_g(\mathbf{x})$$

The shapes are $(p \times m)(m \times n) = p \times n$, which is the right shape for a map from $\mathbb{R}^n$ to $\mathbb{R}^p$. The inner dimension $m$ is the size of the intermediate vector: it is summed over, and that sum is the heart of the multivariable rule. The Jacobian of $\mathbf{f}$ is evaluated at $\mathbf{g}(\mathbf{x})$, the intermediate value, and the order of the factors follows the order of the functions, last function leftmost.

### Worked example

Let $\mathbf{g}(x_1, x_2) = (x_1 + x_2,\; x_1 x_2)^\top$ and $\mathbf{f}(u_1, u_2) = (u_1^2,\; u_1 u_2)^\top$. At $\mathbf{x} = (2, 3)$ the intermediate value is $\mathbf{u} = \mathbf{g}(\mathbf{x}) = (5, 6)$. The two Jacobians are

$$\mathbf{J}_g = \begin{pmatrix} 1 & 1 \\ x_2 & x_1 \end{pmatrix} = \begin{pmatrix} 1 & 1 \\ 3 & 2 \end{pmatrix}, \qquad \mathbf{J}_f = \begin{pmatrix} 2u_1 & 0 \\ u_2 & u_1 \end{pmatrix} = \begin{pmatrix} 10 & 0 \\ 6 & 5 \end{pmatrix}$$

and their product is

$$\mathbf{J}_{f \circ g} = \begin{pmatrix} 10 & 0 \\ 6 & 5 \end{pmatrix}\begin{pmatrix} 1 & 1 \\ 3 & 2 \end{pmatrix} = \begin{pmatrix} 10 & 10 \\ 21 & 16 \end{pmatrix}$$

A finite-difference Jacobian of the composed function at $(2, 3)$ gives the same four numbers.

```check
question: 'Let $\mathbf{g} : \mathbb{R}^5 \to \mathbb{R}^3$ and $\mathbf{f} : \mathbb{R}^3 \to \mathbb{R}^4$. What is the shape of $\mathbf{J}_{f \circ g}$?'
choices:
  - '$4 \times 5$'
  - '$5 \times 4$'
  - '$3 \times 3$'
  - '$4 \times 3$'
answer: 0
explanation: 'The composition maps $\mathbb{R}^5$ to $\mathbb{R}^4$, so its Jacobian has $4$ rows and $5$ columns. It is the product of $\mathbf{J}_f$ ($4 \times 3$) and $\mathbf{J}_g$ ($3 \times 5$); the shared size $3$ is summed out.'
```

## Sum over paths

Written entry by entry, the matrix product says

$$\frac{\partial f_i}{\partial x_j} = \sum_{k=1}^{m}\frac{\partial f_i}{\partial u_k}\,\frac{\partial u_k}{\partial x_j}$$

Each term is one **path** from $x_j$ to $f_i$ through the intermediate value $u_k$: multiply the local derivatives along the path, then add the paths. This is how to think about it on a computational graph. If the input reaches the output by several routes, the contributions add.

Take $z = u\,v$ with $u = x + y$ and $v = xy$, evaluated at $(x, y) = (2, 3)$, so $u = 5$ and $v = 6$. Then $x$ influences $z$ through two paths, via $u$ and via $v$:

$$\frac{\partial z}{\partial x} = \underbrace{v \cdot 1}_{\text{via } u} + \underbrace{u \cdot y}_{\text{via } v} = 6 + 15 = 21$$

and likewise $\frac{\partial z}{\partial y} = v \cdot 1 + u \cdot x = 6 + 10 = 16$. These are the second row of the Jacobian computed above ($21$ and $16$): the same computation with a different grouping.

```check
question: 'Let $z = u\,v$ with $u = x^2$ and $v = 3x$ (so $z$ depends on $x$ along two paths). What is $\dfrac{dz}{dx}$ at $x = 1$?'
answer: "9"
accept: ["9.0"]
explanation: 'Add the two paths: $\frac{dz}{dx} = v \cdot \frac{du}{dx} + u \cdot \frac{dv}{dx} = 3 \cdot 2 + 1 \cdot 3 = 9$ at $x = 1$ (where $u = 1$ and $v = 3$). Check by direct substitution: $z = 3x^3$ has derivative $9x^2 = 9$.'
```

## Total versus partial

The notation distinguishes two things. The **partial** derivative $\frac{\partial L}{\partial x}$ holds the other arguments of $L$ fixed. The **total** derivative $\frac{dL}{dx}$ lets everything that depends on $x$ move with it. For $L(x, y(x))$,

$$\frac{dL}{dx} = \frac{\partial L}{\partial x} + \frac{\partial L}{\partial y}\,\frac{dy}{dx}$$

Take $L(x, y) = x^2 + xy$ with $y = x^2$. At $x = 2$ we have $y = 4$, so $\frac{\partial L}{\partial x} = 2x + y = 8$, $\frac{\partial L}{\partial y} = x = 2$ and $\frac{dy}{dx} = 2x = 4$. The total derivative is $8 + 2 \cdot 4 = 16$. Check: substituting first gives $L = x^2 + x^3$, with derivative $2x + 3x^2 = 4 + 12 = 16$. The partial derivative $8$ answers a different question: how $L$ changes if $y$ were held at $4$ while $x$ changed.

```check
question: 'For $L(x, y) = xy + y^2$ with $y = 3x$, what is the total derivative $\dfrac{dL}{dx}$ at $x = 1$?'
answer: "24"
accept: ["24.0"]
explanation: 'At $x = 1$ we have $y = 3$. The total derivative is $\partial_x L + \partial_y L \cdot \frac{dy}{dx} = y + (x + 2y)\cdot 3 = 3 + 7 \cdot 3 = 24$. Check by substituting first: $L = 3x^2 + 9x^2 = 12x^2$, with derivative $24x = 24$. The partial derivative alone, $3$, ignores that $y$ moves with $x$.'
```

## Gradients of a scalar loss

In training the last function is a scalar loss $L$, so $\mathbf{J}_L$ is a single row, the transposed gradient. Suppose $L$ depends on $\mathbf{x}$ through an intermediate vector $\mathbf{y} = \mathbf{y}(\mathbf{x})$. The chain rule reads

$$\frac{\partial L}{\partial \mathbf{x}} = \frac{\partial L}{\partial \mathbf{y}}\,\frac{\partial \mathbf{y}}{\partial \mathbf{x}}$$

with $\frac{\partial L}{\partial \mathbf{y}}$ a $1 \times m$ row and $\frac{\partial \mathbf{y}}{\partial \mathbf{x}}$ the $m \times n$ Jacobian. Transposing both sides to get column gradients,

$$\nabla_{\mathbf{x}} L = \mathbf{J}^\top\,\nabla_{\mathbf{y}} L$$

This is the form used in practice: **the gradient with respect to a layer's input is the transposed Jacobian applied to the gradient with respect to its output.** The gradient flows backwards through the transposes. For a layer $\mathbf{y} = \mathbf{W}\mathbf{x}$ it gives $\nabla_{\mathbf{x}}L = \mathbf{W}^\top\nabla_{\mathbf{y}}L$. (Row-versus-column conventions are discussed in the matrix calculus lesson later in this module; here $\partial L/\partial\mathbf{y}$ is a row and $\nabla_{\mathbf{y}}L$ its transpose.)

```check
question: 'A layer has Jacobian $\mathbf{J} = \begin{pmatrix} 1 & 2 \\ 0 & 3 \end{pmatrix}$ and the gradient with respect to its output is $\nabla_{\mathbf{y}} L = (1, 1)^\top$. What is $\nabla_{\mathbf{x}} L$?'
choices:
  - '$(1, 5)^\top$'
  - '$(3, 3)^\top$'
  - '$(5, 1)^\top$'
  - '$(1, 1)^\top$'
answer: 0
explanation: 'Use the transpose: $\mathbf{J}^\top = \begin{pmatrix} 1 & 0 \\ 2 & 3 \end{pmatrix}$, so $\mathbf{J}^\top(1, 1)^\top = (1, 5)^\top$. The vector $(3, 3)^\top$ is $\mathbf{J}(1, 1)^\top$, which forgets to transpose, and $(5, 1)^\top$ reverses the entries.'
```

## A two-layer network by hand

Let the input be $\mathbf{x} = (1, 2)^\top$ and the network

$$\mathbf{z} = \mathbf{W}_1\mathbf{x}, \qquad \mathbf{h} = \tanh(\mathbf{z}), \qquad \hat{y} = \mathbf{w}_2^\top\mathbf{h}, \qquad L = (\hat{y} - t)^2$$

with $\mathbf{W}_1 = \begin{pmatrix} 0.5 & -0.5 \\ 1 & 0.5 \end{pmatrix}$, $\mathbf{w}_2 = (1, -1)^\top$ and target $t = -1$. The forward pass keeps every intermediate value:

$$\mathbf{z} = (-0.5,\; 2), \quad \mathbf{h} \approx (-0.4621,\; 0.9640), \quad \hat{y} \approx -1.4261, \quad L \approx 0.1816$$

The backward pass multiplies the local Jacobians, from the loss back:

| Quantity | Computation | Value |
|---|---|---|
| $\partial L/\partial\hat{y}$ | $2(\hat{y} - t)$ | $-0.8523$ |
| $\nabla_{\mathbf{h}} L$ | $(\partial L/\partial\hat{y})\,\mathbf{w}_2$ | $(-0.8523,\; 0.8523)$ |
| $\nabla_{\mathbf{z}} L$ | $\nabla_{\mathbf{h}}L \odot (1 - \mathbf{h}^2)$ | $(-0.6703,\; 0.0602)$ |
| $\nabla_{\mathbf{x}} L$ | $\mathbf{W}_1^\top\,\nabla_{\mathbf{z}}L$ | $(-0.2749,\; 0.3652)$ |

The tanh step multiplies element-wise because its Jacobian is diagonal, with entries $1 - h_i^2 = (0.7864, 0.0707)$. The second unit is nearly saturated, so almost nothing flows back through it. The weights get their gradients from the same vectors:

$$\nabla_{\mathbf{w}_2}L = (\partial L/\partial\hat{y})\,\mathbf{h} \approx (0.3939,\; -0.8216), \qquad \frac{\partial L}{\partial \mathbf{W}_1} = \nabla_{\mathbf{z}}L\;\mathbf{x}^\top \approx \begin{pmatrix} -0.6703 & -1.3406 \\ 0.0602 & 0.1204 \end{pmatrix}$$

The weight gradient is an outer product: since $z_i = \sum_j W_{ij}x_j$, only row $i$ of $\mathbf{W}_1$ affects $z_i$, with weight $x_j$ on entry $(i, j)$. Every number in this section was checked against central finite differences of the loss, which agree to at least six digits.

```check
question: 'In the network above, why is the gradient flowing back through $\tanh$ an element-wise product $\nabla_{\mathbf{h}}L \odot (1 - \mathbf{h}^2)$ rather than a full matrix product?'
choices:
  - 'The Jacobian of an element-wise function is diagonal, and multiplying by a diagonal matrix scales each entry separately.'
  - 'Because $\tanh$ is a linear function.'
  - 'Because the loss is a scalar.'
  - 'Because $\mathbf{h}$ has only two entries.'
answer: 0
explanation: 'Each $h_i$ depends only on $z_i$, so $\partial\mathbf{h}/\partial\mathbf{z}$ is diagonal with entries $1 - h_i^2$, and $\mathbf{J}^\top\mathbf{v} = (1 - \mathbf{h}^2) \odot \mathbf{v}$ for a diagonal $\mathbf{J}$. $\tanh$ is not linear, and neither the scalar loss nor the size of $\mathbf{h}$ is the reason.'
```

## Why this is backpropagation

Notice the organisation of the computation. The forward pass stored $\mathbf{z}$ and $\mathbf{h}$. The backward pass started from $\partial L/\partial\hat{y}$ and, at each layer, multiplied the incoming gradient by that layer's transposed Jacobian, never forming a full Jacobian of the whole network. It reuses each intermediate gradient for every parameter that sits earlier in the chain. That reuse is why one backward pass produces the gradient with respect to all parameters for a small constant multiple of the cost of the forward pass. The lesson on automatic differentiation makes this precise and compares it with the alternative order of multiplication.
