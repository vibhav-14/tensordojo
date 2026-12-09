---
slug: matrix-calculus
title: "Matrix calculus identities"
summary: "Differentiate scalar functions of vectors and matrices with a consistent layout convention and a handful of identities, derive the least-squares gradient and the gradient of a layer's weights, and use shapes to catch mistakes."
estimated_minutes: 22
prerequisites: [hessians, special-matrices-and-trace]
problems: [linear-regression-gd-step]
notation: [matrix-gradient, quadratic-gradient, trace-differential, gradient, trace]
---

Writing a loss as a sum over examples and differentiating entry by entry works, but it drowns in indices. Machine learning papers instead write one line of matrix algebra and read off the gradient. This lesson gives you the small set of identities behind those lines, and the habit of checking shapes that keeps you from fooling yourself.

## A layout convention

Derivatives of vectors and matrices can be arranged in more than one way, and books differ. A function of a vector with a scalar output has a derivative that could be a row or a column. We use these rules throughout:

- For a **scalar** $L$ and a **vector** $\mathbf{x}$, the gradient $\nabla_{\mathbf{x}}L$ is a column vector with the shape of $\mathbf{x}$.
- For a **scalar** $L$ and a **matrix** $\mathbf{W}$, the derivative $\frac{\partial L}{\partial\mathbf{W}}$ is a matrix with the shape of $\mathbf{W}$, whose $(i, j)$ entry is $\partial L/\partial W_{ij}$.
- For a **vector** function the Jacobian has outputs as rows, as in the earlier lessons.

The first two rules make the gradient directly usable in an update $\mathbf{W} \leftarrow \mathbf{W} - \eta\,\partial L/\partial\mathbf{W}$, since the update needs gradient and parameter to have equal shapes. There are two standard **layouts**. In **numerator layout** the derivative of a scalar with respect to a column vector is a row, and the Jacobian has outputs as rows. In **denominator layout** it is a column with the shape of the variable. This course uses both in the usual way for machine learning: the chain-rule lesson writes $\partial L/\partial\mathbf{x}$ as a row (numerator layout, so that Jacobians multiply left to right), while $\nabla_{\mathbf{x}}L$ always denotes the column, and for matrices $\partial L/\partial\mathbf{W}$ has the shape of $\mathbf{W}$ (denominator convention). The two vector forms differ by a transpose, so when you read a formula elsewhere, check which layout it uses. We write $\nabla_{\mathbf{x}}$ whenever a column is meant.

## Four identities for vectors

Let $\mathbf{a}$ be a constant vector and $\mathbf{A}$ a constant matrix.

1. $\nabla_{\mathbf{x}}\,(\mathbf{a}^\top\mathbf{x}) = \mathbf{a}$. The function is $\sum_i a_i x_i$, whose partial derivative in $x_k$ is $a_k$.
2. $\nabla_{\mathbf{x}}\,(\mathbf{x}^\top\mathbf{A}\mathbf{x}) = (\mathbf{A} + \mathbf{A}^\top)\mathbf{x}$. The function is $\sum_{i,j}A_{ij}x_ix_j$, and $x_k$ occurs in the terms with $i = k$ and in those with $j = k$. So $\partial/\partial x_k = \sum_j A_{kj}x_j + \sum_i A_{ik}x_i$, which is entry $k$ of $\mathbf{A}\mathbf{x} + \mathbf{A}^\top\mathbf{x}$. For symmetric $\mathbf{A}$ this is $2\mathbf{A}\mathbf{x}$, and for $\mathbf{A} = \mathbf{I}$ it gives $\nabla\|\mathbf{x}\|^2 = 2\mathbf{x}$.
3. $\nabla_{\mathbf{x}}\,\|\mathbf{A}\mathbf{x} - \mathbf{b}\|^2 = 2\mathbf{A}^\top(\mathbf{A}\mathbf{x} - \mathbf{b})$. Let $\mathbf{r} = \mathbf{A}\mathbf{x} - \mathbf{b}$. Then the function is $\mathbf{r}^\top\mathbf{r}$ with $\nabla_{\mathbf{r}} = 2\mathbf{r}$ and $\partial\mathbf{r}/\partial\mathbf{x} = \mathbf{A}$, and the chain rule of the previous lesson gives $\mathbf{A}^\top(2\mathbf{r})$.
4. Linearity: gradients of sums and constant multiples are sums and multiples.

Numbers for identity 2: with $\mathbf{A} = \begin{pmatrix} 1 & 2 \\ 0 & 3 \end{pmatrix}$ (not symmetric) and $\mathbf{x} = (1, 1)^\top$, we get $(\mathbf{A} + \mathbf{A}^\top)\mathbf{x} = \begin{pmatrix} 2 & 2 \\ 2 & 6 \end{pmatrix}\begin{pmatrix} 1 \\ 1 \end{pmatrix} = (4, 8)^\top$, and a finite difference agrees. Using $2\mathbf{A}\mathbf{x} = (6, 6)^\top$ would be wrong here since $\mathbf{A}$ is not symmetric.

```check
question: 'Let $\mathbf{A} = \begin{pmatrix} 1 & 2 \\ 0 & 3 \end{pmatrix}$ and $\mathbf{x} = (1, 1)^\top$. What is $\nabla_{\mathbf{x}}\,(\mathbf{x}^\top\mathbf{A}\mathbf{x})$?'
choices:
  - '$(4, 8)^\top$'
  - '$(6, 6)^\top$'
  - '$(3, 3)^\top$'
  - '$(1, 5)^\top$'
answer: 0
explanation: 'The identity is $(\mathbf{A} + \mathbf{A}^\top)\mathbf{x}$. Here $\mathbf{A}\mathbf{x} = (3, 3)^\top$ and $\mathbf{A}^\top\mathbf{x} = (1, 5)^\top$, which add to $(4, 8)^\top$. The vector $(6, 6)^\top$ is $2\mathbf{A}\mathbf{x}$, valid only for symmetric $\mathbf{A}$. The other two are single terms of that sum, $\mathbf{A}\mathbf{x}$ and $\mathbf{A}^\top\mathbf{x}$.'
```

### Worked example: the least-squares gradient

With $\mathbf{A} = \begin{pmatrix} 2 & 1 \\ 0 & 3 \\ 1 & -1 \end{pmatrix}$, $\mathbf{b} = (1, 0, 2)^\top$ and $\mathbf{x} = (1, 2)^\top$: $\mathbf{A}\mathbf{x} = (4, 6, -1)^\top$, so $\mathbf{r} = (3, 6, -3)^\top$ and

$$\nabla_{\mathbf{x}}\|\mathbf{A}\mathbf{x} - \mathbf{b}\|^2 = 2\mathbf{A}^\top\mathbf{r} = 2\begin{pmatrix} 2\cdot 3 + 0 + 1\cdot(-3) \\ 1\cdot 3 + 3\cdot 6 + (-1)(-3) \end{pmatrix} = 2\begin{pmatrix} 3 \\ 24 \end{pmatrix} = \begin{pmatrix} 6 \\ 48 \end{pmatrix}$$

A central finite difference reproduces $(6, 48)$. Setting the gradient to zero gives $\mathbf{A}^\top\mathbf{A}\mathbf{x} = \mathbf{A}^\top\mathbf{b}$, the normal equations, so the formula derived here is the same condition that defines the least-squares solution in the orthogonality module. The mean version used in the practice problem, $\frac{1}{n}\|\mathbf{X}\mathbf{w} - \mathbf{y}\|^2$, has gradient $\frac{2}{n}\mathbf{X}^\top(\mathbf{X}\mathbf{w} - \mathbf{y})$: the same expression divided by $n$.

```check
question: 'Let $\mathbf{A} = \begin{pmatrix} 1 & 0 \\ 0 & 2 \end{pmatrix}$, $\mathbf{b} = (1, 1)^\top$ and $\mathbf{x} = (2, 1)^\top$. What is the gradient of $\|\mathbf{A}\mathbf{x} - \mathbf{b}\|^2$ at $\mathbf{x}$?'
choices:
  - '$(2, 4)^\top$'
  - '$(1, 2)^\top$'
  - '$(2, 2)^\top$'
  - '$(4, 8)^\top$'
answer: 0
explanation: 'The residual is $\mathbf{r} = \mathbf{A}\mathbf{x} - \mathbf{b} = (1, 1)^\top$, and $2\mathbf{A}^\top\mathbf{r} = 2(1 \cdot 1,\; 2 \cdot 1)^\top = (2, 4)^\top$. Dropping the factor $2$ gives $(1, 2)^\top$; dropping $\mathbf{A}^\top$ gives $2\mathbf{r} = (2, 2)^\top$.'
```

## Derivatives with respect to a matrix

Weights are matrices, so we need $\partial L/\partial\mathbf{W}$. The simplest case is a linear layer with squared error,

$$L = \tfrac{1}{2}\|\mathbf{W}\mathbf{x} - \mathbf{y}\|^2, \qquad \mathbf{W} \in \mathbb{R}^{m \times n}$$

Let $\boldsymbol{\delta} = \mathbf{W}\mathbf{x} - \mathbf{y} \in \mathbb{R}^m$. Entry $(i, j)$ of $\mathbf{W}$ enters only the output $z_i = \sum_j W_{ij}x_j$, with coefficient $x_j$. So $\partial L/\partial W_{ij} = \delta_i x_j$, which is the **outer product**

$$\frac{\partial L}{\partial\mathbf{W}} = \boldsymbol{\delta}\,\mathbf{x}^\top \in \mathbb{R}^{m \times n}$$

The shape works out: $(m \times 1)(1 \times n)$, the shape of $\mathbf{W}$. Numerically, take $\mathbf{W} = \begin{pmatrix} 1 & -1 & 2 \\ 0.5 & 3 & -2 \end{pmatrix}$, $\mathbf{x} = (1, 2, 0.5)^\top$, $\mathbf{y} = (1, 0)^\top$. Then $\mathbf{W}\mathbf{x} = (0, 5.5)^\top$, $\boldsymbol{\delta} = (-1, 5.5)^\top$ and

$$\frac{\partial L}{\partial\mathbf{W}} = \begin{pmatrix} -1 \\ 5.5 \end{pmatrix}\begin{pmatrix} 1 & 2 & 0.5 \end{pmatrix} = \begin{pmatrix} -1 & -2 & -0.5 \\ 5.5 & 11 & 2.75 \end{pmatrix}$$

which matches a finite difference taken on each of the six weights.

For a batch of $N$ examples stored as the rows of $\mathbf{X} \in \mathbb{R}^{N \times n}$ with targets in the rows of $\mathbf{Y} \in \mathbb{R}^{N \times m}$, the predictions are $\mathbf{X}\mathbf{W}^\top$. If $\boldsymbol{\Delta} = \mathbf{X}\mathbf{W}^\top - \mathbf{Y} \in \mathbb{R}^{N \times m}$ is the matrix of residuals and $L = \tfrac{1}{2}\|\boldsymbol{\Delta}\|_F^2$, then the sum of the $N$ outer products collapses into one matrix product:

$$\frac{\partial L}{\partial\mathbf{W}} = \sum_{k=1}^{N}\boldsymbol{\delta}^{(k)}\,\mathbf{x}^{(k)\top} = \boldsymbol{\Delta}^\top\mathbf{X}$$

The shape is $(m \times N)(N \times n) = m \times n$. This single product is how deep-learning libraries compute a dense layer's weight gradient for a whole batch, up to a transpose depending on how $\mathbf{W}$ is stored.

```check
question: 'A dense layer has weights $\mathbf{W} \in \mathbb{R}^{4 \times 6}$, and a batch of $N = 10$ examples gives a residual matrix $\boldsymbol{\Delta} \in \mathbb{R}^{10 \times 4}$ and an input matrix $\mathbf{X} \in \mathbb{R}^{10 \times 6}$. Which expression gives $\partial L/\partial\mathbf{W}$ with the right shape?'
choices:
  - '$\boldsymbol{\Delta}^\top\mathbf{X}$, of shape $4 \times 6$'
  - '$\boldsymbol{\Delta}\mathbf{X}^\top$, of shape $10 \times 10$'
  - '$\mathbf{X}^\top\boldsymbol{\Delta}$, of shape $6 \times 4$'
  - '$\boldsymbol{\Delta}\mathbf{X}$, which is undefined'
answer: 0
explanation: 'The gradient must have the shape of $\mathbf{W}$, which is $4 \times 6$. Only $\boldsymbol{\Delta}^\top\mathbf{X}$, $(4 \times 10)(10 \times 6)$, has that shape. $\mathbf{X}^\top\boldsymbol{\Delta}$ gives the transpose, $6 \times 4$, which is the transpose, and would be the right shape only if the weights were stored as $n \times m$.'
```

## Differentials and the trace trick

For harder functions, indices become painful. The **differential** method replaces them with algebra. Write the first-order change of $L$ when $\mathbf{W}$ changes by a small $d\mathbf{W}$, and try to reach the form

$$dL = \operatorname{tr}\!\big(\mathbf{G}^\top d\mathbf{W}\big)$$

Because $\operatorname{tr}(\mathbf{G}^\top d\mathbf{W}) = \sum_{ij}G_{ij}\,dW_{ij}$, this reads the gradient off directly: $\partial L/\partial\mathbf{W} = \mathbf{G}$. Two facts make it work. First, the trace of a $1 \times 1$ matrix is the number itself, so any scalar can be wrapped in $\operatorname{tr}$. Second, the trace is **cyclic**: $\operatorname{tr}(\mathbf{A}\mathbf{B}\mathbf{C}) = \operatorname{tr}(\mathbf{C}\mathbf{A}\mathbf{B})$, so factors can be rotated until $d\mathbf{W}$ is on the right.

Redo the layer example. For $L = \tfrac{1}{2}\boldsymbol{\delta}^\top\boldsymbol{\delta}$ with $\boldsymbol{\delta} = \mathbf{W}\mathbf{x} - \mathbf{y}$, we have $d\boldsymbol{\delta} = d\mathbf{W}\,\mathbf{x}$ and

$$dL = \boldsymbol{\delta}^\top d\boldsymbol{\delta} = \boldsymbol{\delta}^\top d\mathbf{W}\,\mathbf{x} = \operatorname{tr}\!\big(\boldsymbol{\delta}^\top d\mathbf{W}\,\mathbf{x}\big) = \operatorname{tr}\!\big(\mathbf{x}\boldsymbol{\delta}^\top d\mathbf{W}\big) = \operatorname{tr}\!\big((\boldsymbol{\delta}\mathbf{x}^\top)^\top d\mathbf{W}\big)$$

so $\mathbf{G} = \boldsymbol{\delta}\mathbf{x}^\top$, the same answer as before. A useful special case: $d\,\operatorname{tr}(\mathbf{A}\mathbf{W}) = \operatorname{tr}(\mathbf{A}\,d\mathbf{W})$ for constant $\mathbf{A}$, so $\frac{\partial}{\partial\mathbf{W}}\operatorname{tr}(\mathbf{A}\mathbf{W}) = \mathbf{A}^\top$.

## Shape checking as a sanity test

Many wrong gradient formulas can be rejected without computing anything, by comparing shapes:

1. The gradient of a scalar with respect to $\mathbf{W}$ has the shape of $\mathbf{W}$.
2. Every matrix product in your formula must have matching inner dimensions.
3. If two formulas differ by a transpose, only one has the right shape for a non-square $\mathbf{W}$. (When $\mathbf{W}$ is square, shapes cannot tell them apart, so test non-square cases too.)

Shape checks cannot catch a wrong factor of two or a wrong sign, so also compare against a finite difference on a few random entries before trusting a derivation. That combination, shapes plus a numerical gradient, catches most mistakes made in hand-derived gradients.
