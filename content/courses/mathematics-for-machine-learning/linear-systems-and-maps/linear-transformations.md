---
slug: linear-transformations
title: "What a matrix does to space"
summary: "Treat a matrix as a machine that moves every point of the plane, read its columns as the images of the basis vectors, and recognise rotations, scalings, shears, reflections and projections."
estimated_minutes: 20
prerequisites: [functions-and-mappings, matrix-multiplication]
labs: [matrix-transform-2d]
notation: [linear-map, rotation-matrix, composition]
---

So far a matrix has been a table of coefficients. There is a second, more powerful reading: a matrix is a function that takes a vector and returns another vector. Every layer of a neural network, every change of coordinates and every principal component analysis uses it. Once you can picture what a $2 \times 2$ matrix does to the plane, you can picture what bigger matrices do to data.

## Linear maps

A function $T: \mathbb{R}^n \to \mathbb{R}^m$ is **linear** when it respects both vector operations:

- **Additivity**: $T(\mathbf{u} + \mathbf{v}) = T(\mathbf{u}) + T(\mathbf{v})$.
- **Homogeneity**: $T(c\,\mathbf{u}) = c\,T(\mathbf{u})$ for every number $c$.

Together they say that transforming a combination equals combining the transformed pieces. Setting $c = 0$ gives a consequence: $T(\mathbf{0}) = \mathbf{0}$, so a linear map always fixes the origin. Every map of the form $T(\mathbf{x}) = \mathbf{A}\mathbf{x}$ is linear, because matrix multiplication distributes over sums and pulls out scalars. The reverse is also true, and that is the key fact of this lesson: every linear map between these spaces is given by a matrix.

## The columns tell the whole story

Let $\mathbf{e}_1 = (1, 0)$ and $\mathbf{e}_2 = (0, 1)$ be the standard basis vectors. Any vector is a combination of them, $\mathbf{x} = x_1\mathbf{e}_1 + x_2\mathbf{e}_2$, so by linearity

$$T(\mathbf{x}) = x_1\,T(\mathbf{e}_1) + x_2\,T(\mathbf{e}_2)$$

Knowing what $T$ does to $\mathbf{e}_1$ and $\mathbf{e}_2$ is enough to know what it does to everything. Put those two images in as the columns of a matrix and you have $\mathbf{A}$:

$$\mathbf{A} = \begin{bmatrix} T(\mathbf{e}_1) & T(\mathbf{e}_2)\end{bmatrix}$$

For example, a map that sends $\mathbf{e}_1$ to $(3, 1)$ and $\mathbf{e}_2$ to $(-2, 4)$ has the matrix with those as columns, $\begin{bmatrix}3 & -2\\ 1 & 4\end{bmatrix}$. This also gives a quick reading rule: the first column of a matrix is where the $x$-axis arrow lands and the second column is where the $y$-axis arrow lands.

```check
question: 'A linear map $T$ sends $\mathbf{e}_1$ to $(3, 1)$ and $\mathbf{e}_2$ to $(-2, 4)$. What is $T((1, 2))$?'
choices:
  - '$(-1, 9)$'
  - '$(1, 6)$'
  - '$(7, 9)$'
  - '$(5, 5)$'
answer: 0
explanation: 'By linearity $T((1, 2)) = 1 \cdot (3, 1) + 2 \cdot (-2, 4) = (3, 1) + (-4, 8) = (-1, 9)$.'
```

## A gallery of $2 \times 2$ maps

Try each of these in the lab below by typing the matrix or dragging the arrows.

```lab
key: matrix-transform-2d
```

- **Scaling**: $\begin{bmatrix}2 & 0\\ 0 & 3\end{bmatrix}$ stretches the $x$-direction by $2$ and the $y$-direction by $3$. The point $(1, 1)$ moves to $(2, 3)$.
- **Rotation**: counter-clockwise by the angle $\theta$,

$$\mathbf{R}_\theta = \begin{bmatrix}\cos\theta & -\sin\theta\\ \sin\theta & \cos\theta\end{bmatrix}$$

  The column $(\cos\theta, \sin\theta)$ is where $\mathbf{e}_1$ ends up, a unit arrow turned by $\theta$. For $\theta = 90^\circ$ this is $\begin{bmatrix}0 & -1\\ 1 & 0\end{bmatrix}$, which sends $(2, 1)$ to $(-1, 2)$.
- **Shear**: $\begin{bmatrix}1 & 1\\ 0 & 1\end{bmatrix}$ sends $(x, y)$ to $(x + y, y)$. Heights are kept and each horizontal line slides sideways in proportion to its height, so squares become parallelograms.
- **Reflection**: $\begin{bmatrix}1 & 0\\ 0 & -1\end{bmatrix}$ flips across the $x$-axis, and $\begin{bmatrix}0 & 1\\ 1 & 0\end{bmatrix}$ swaps the coordinates, which flips across the line $y = x$.
- **Projection**: $\begin{bmatrix}1 & 0\\ 0 & 0\end{bmatrix}$ flattens everything onto the $x$-axis, sending $(x, y)$ to $(x, 0)$. Unlike the others it destroys information: all points on a vertical line land on the same spot.

Two things stay true for all of them: straight lines stay straight, and the origin stays put. In the grid view of the lab you can watch grid lines remain parallel and evenly spaced.

## Composition is a matrix product

Doing one map after another is a **composition**. If $T_1(\mathbf{x}) = \mathbf{A}_1\mathbf{x}$ is applied first and $T_2(\mathbf{x}) = \mathbf{A}_2\mathbf{x}$ second, then

$$(T_2 \circ T_1)(\mathbf{x}) = \mathbf{A}_2(\mathbf{A}_1\mathbf{x}) = (\mathbf{A}_2\mathbf{A}_1)\mathbf{x}$$

The first map to act sits closest to the vector, so the product is written right to left, exactly like function composition. Order matters. Let $\mathbf{R}$ be the $90^\circ$ rotation and $\mathbf{S} = \begin{bmatrix}2 & 0\\ 0 & 1\end{bmatrix}$ stretch the $x$-direction by $2$:

$$\mathbf{S}\mathbf{R} = \begin{bmatrix}2 & 0\\ 0 & 1\end{bmatrix}\begin{bmatrix}0 & -1\\ 1 & 0\end{bmatrix} = \begin{bmatrix}0 & -2\\ 1 & 0\end{bmatrix}, \qquad \mathbf{R}\mathbf{S} = \begin{bmatrix}0 & -1\\ 2 & 0\end{bmatrix}$$

Check with $\mathbf{e}_1 = (1, 0)$. Under $\mathbf{S}\mathbf{R}$ (rotate first): $\mathbf{R}$ sends it to $(0, 1)$, and stretching $x$ leaves $(0, 1)$, which is the first column of $\mathbf{S}\mathbf{R}$. Under $\mathbf{R}\mathbf{S}$ (stretch first): $\mathbf{S}$ sends it to $(2, 0)$ and rotating gives $(0, 2)$, the first column of $\mathbf{R}\mathbf{S}$. The two products differ, so matrix multiplication does not commute.

```check
question: 'With $\mathbf{R} = \begin{bmatrix}0 & -1\\ 1 & 0\end{bmatrix}$ (rotate $90^\circ$) and $\mathbf{S} = \begin{bmatrix}2 & 0\\ 0 & 1\end{bmatrix}$, the matrix $\mathbf{S}\mathbf{R}$ is applied to $\mathbf{e}_2 = (0, 1)$. What is the result?'
choices:
  - '$(-2, 0)$'
  - '$(-1, 0)$'
  - '$(0, 1)$'
  - '$(2, 0)$'
answer: 0
explanation: '$\mathbf{S}\mathbf{R}$ means rotate first and then stretch. The rotation sends $(0, 1)$ to $(-1, 0)$, and the stretch doubles the $x$-coordinate to give $(-2, 0)$. This is also the second column of $\mathbf{S}\mathbf{R}$. The choice $(-1, 0)$ is what the rotation alone gives.'
```

## What is not linear

Shifting every point by $(1, 0)$ is **not** linear: it moves the origin, so $T(\mathbf{0}) \neq \mathbf{0}$. Squaring each coordinate fails homogeneity, since $(2x)^2 \neq 2x^2$. The ReLU activation $\max(0, x)$ fails it as well. For $\mathbf{u} = 1$ and $c = -1$ we get $\operatorname{ReLU}(-1) = 0$, while $c\operatorname{ReLU}(1) = -1$.

This matters for machine learning because a stack of linear maps is just one linear map (a product of matrices). A deep network gets its power from putting non-linear activations between the linear layers. A later lesson on affine maps covers the shift that linear layers are missing.

```check
question: 'Which of these maps $\mathbb{R}^2 \to \mathbb{R}^2$ is linear?'
choices:
  - '$(x, y) \mapsto (x + 1, y)$'
  - '$(x, y) \mapsto (xy, y)$'
  - '$(x, y) \mapsto (2x, x + y)$'
  - '$(x, y) \mapsto (x^2, y)$'
answer: 2
explanation: 'The map $(2x, x + y)$ is $\begin{bmatrix}2 & 0\\ 1 & 1\end{bmatrix}\mathbf{x}$. The first choice moves the origin, and the second and fourth multiply coordinates together or square them, which breaks homogeneity.'
```
