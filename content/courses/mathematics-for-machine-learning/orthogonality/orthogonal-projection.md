---
slug: orthogonal-projection
title: "Projecting onto lines and subspaces"
summary: "Project a vector onto a line and onto a subspace, show that the residual is orthogonal to the subspace, and build and recognise projection matrices."
estimated_minutes: 25
prerequisites: [orthonormal-bases]
labs: [vector-playground]
notation: [projection-onto-subspace, projection-matrix, orthogonal-complement, column-space, transpose]
---

Given a vector $\mathbf{b}$ and a subspace $W$, what is the point of $W$ nearest to $\mathbf{b}$? The answer is the orthogonal projection, and it splits $\mathbf{b}$ into a part inside $W$ and a part perpendicular to it. Fitting a linear model under squared error is a projection, so this lesson is the centre of the module.

## Projection onto a line

Let $\mathbf{a}$ be a non-zero vector and $L = \operatorname{span}\{\mathbf{a}\}$. We want the point $\mathbf{p} = c\,\mathbf{a}$ on the line closest to $\mathbf{b}$. The key requirement is that the **residual** $\mathbf{r} = \mathbf{b} - \mathbf{p}$ is orthogonal to the line:

$$\mathbf{a} \cdot (\mathbf{b} - c\,\mathbf{a}) = 0 \quad\Longrightarrow\quad c = \frac{\mathbf{a} \cdot \mathbf{b}}{\mathbf{a} \cdot \mathbf{a}}, \qquad \mathbf{p} = \frac{\mathbf{a} \cdot \mathbf{b}}{\mathbf{a} \cdot \mathbf{a}}\,\mathbf{a}.$$

Why does a perpendicular residual give the nearest point? Take any other point $c'\mathbf{a}$ on the line. Then $\mathbf{b} - c'\mathbf{a} = \mathbf{r} + (c - c')\mathbf{a}$, a sum of two orthogonal vectors, so by the Pythagorean identity

$$\|\mathbf{b} - c'\mathbf{a}\|^2 = \|\mathbf{r}\|^2 + (c - c')^2\|\mathbf{a}\|^2 \ \ge\ \|\mathbf{r}\|^2.$$

Equality holds only when $c' = c$. The same argument works for any subspace.

### Worked example

Project $\mathbf{b} = (5, 5)$ onto the line spanned by $\mathbf{a} = (3, 4)$. Here $\mathbf{a} \cdot \mathbf{b} = 35$ and $\mathbf{a} \cdot \mathbf{a} = 25$, so $c = 1.4$ and

$$\mathbf{p} = 1.4\,(3, 4) = (4.2,\ 5.6), \qquad \mathbf{r} = \mathbf{b} - \mathbf{p} = (0.8,\ -0.6).$$

Check: $\mathbf{r} \cdot \mathbf{a} = 2.4 - 2.4 = 0$. The distance from $\mathbf{b}$ to the line is $\|\mathbf{r}\| = 1$.

Since $\mathbf{p} = \frac{\mathbf{a}\mathbf{a}^\top}{\mathbf{a}^\top\mathbf{a}}\mathbf{b}$, the projection is a matrix multiplication with the matrix

$$\mathbf{P} = \frac{\mathbf{a}\mathbf{a}^\top}{\mathbf{a}^\top\mathbf{a}} = \begin{pmatrix} 0.36 & 0.48 \\ 0.48 & 0.64 \end{pmatrix}.$$

It has rank $1$, because it is an outer product, and projecting twice changes nothing: $\mathbf{P}^2 = \mathbf{P}$.

Try it in the lab: pick **Project u onto v**, set $\mathbf{u} = (2.5, 2.5)$ and $\mathbf{v} = (1.5, 2)$ (the worked example at half size) and read off $\mathbf{p} = (2.1, 2.8)$ and the residual $(0.4, -0.3)$. Drag $\mathbf{u}$ and the grey dashed residual stays at a right angle to the line through $\mathbf{v}$.

```lab
key: vector-playground
```

## Projection onto a subspace

Now let $W = \operatorname{col}(\mathbf{A})$, where $\mathbf{A}$ has independent columns. The projection $\mathbf{p}$ has the form $\mathbf{A}\hat{\mathbf{x}}$ for some coefficient vector $\hat{\mathbf{x}}$, and the residual $\mathbf{b} - \mathbf{A}\hat{\mathbf{x}}$ must be orthogonal to every column of $\mathbf{A}$. All the columns at once means

$$\mathbf{A}^\top(\mathbf{b} - \mathbf{A}\hat{\mathbf{x}}) = \mathbf{0} \quad\Longleftrightarrow\quad \mathbf{A}^\top\mathbf{A}\hat{\mathbf{x}} = \mathbf{A}^\top\mathbf{b}.$$

These are the **normal equations** (the name refers to "normal", meaning perpendicular). The matrix $\mathbf{A}^\top\mathbf{A}$ is invertible when the columns of $\mathbf{A}$ are independent. To see why: if $\mathbf{A}^\top\mathbf{A}\mathbf{x} = \mathbf{0}$, multiply by $\mathbf{x}^\top$ to get $\|\mathbf{A}\mathbf{x}\|^2 = 0$, so $\mathbf{A}\mathbf{x} = \mathbf{0}$, and independence forces $\mathbf{x} = \mathbf{0}$. Therefore

$$\hat{\mathbf{x}} = (\mathbf{A}^\top\mathbf{A})^{-1}\mathbf{A}^\top\mathbf{b}, \qquad \mathbf{p} = \mathbf{A}(\mathbf{A}^\top\mathbf{A})^{-1}\mathbf{A}^\top\mathbf{b}.$$

The matrix in the middle of $\mathbf{p}$ is the **projection matrix** onto $W$:

$$\mathbf{P} = \mathbf{A}(\mathbf{A}^\top\mathbf{A})^{-1}\mathbf{A}^\top.$$

### Worked example

Let

$$\mathbf{A} = \begin{pmatrix} 1 & 0 \\ 1 & 1 \\ 0 & 1 \end{pmatrix}, \qquad \mathbf{b} = \begin{pmatrix} 2 \\ 0 \\ 4 \end{pmatrix}.$$

Then $\mathbf{A}^\top\mathbf{A} = \begin{pmatrix} 2 & 1 \\ 1 & 2 \end{pmatrix}$ and $\mathbf{A}^\top\mathbf{b} = (2, 4)$. The normal equations $2x_1 + x_2 = 2$ and $x_1 + 2x_2 = 4$ have the solution $\hat{\mathbf{x}} = (0, 2)$. So

$$\mathbf{p} = \mathbf{A}\hat{\mathbf{x}} = (0, 2, 2), \qquad \mathbf{r} = \mathbf{b} - \mathbf{p} = (2, -2, 2).$$

Check orthogonality: $\mathbf{r} \cdot (1, 1, 0) = 0$ and $\mathbf{r} \cdot (0, 1, 1) = 0$. Since $(\mathbf{A}^\top\mathbf{A})^{-1} = \tfrac13\begin{pmatrix} 2 & -1 \\ -1 & 2 \end{pmatrix}$, the projection matrix works out to

$$\mathbf{P} = \frac13\begin{pmatrix} 2 & 1 & -1 \\ 1 & 2 & 1 \\ -1 & 1 & 2 \end{pmatrix}.$$

Applying it, $\mathbf{P}\mathbf{b} = \tfrac13(4 - 4,\ 2 + 4,\ -2 + 8) = (0, 2, 2)$, matching $\mathbf{p}$.

```check
question: 'What is the orthogonal projection of $\mathbf{b} = (2, 6)$ onto the line spanned by $\mathbf{a} = (1, 1)$?'
choices:
  - '$(4, 4)$'
  - '$(2, 2)$'
  - '$(8, 8)$'
  - '$(1, 1)$'
answer: 0
explanation: 'The coefficient is $\frac{\mathbf{a}\cdot\mathbf{b}}{\mathbf{a}\cdot\mathbf{a}} = \frac{8}{2} = 4$, so the projection is $4(1, 1) = (4, 4)$. The residual $(-2, 2)$ is orthogonal to $(1, 1)$. Forgetting to divide by $\mathbf{a}\cdot\mathbf{a}$ would give $(8, 8)$.'
```

## Properties of projection matrices

For $\mathbf{P} = \mathbf{A}(\mathbf{A}^\top\mathbf{A})^{-1}\mathbf{A}^\top$:

- **Idempotent:** $\mathbf{P}^2 = \mathbf{A}(\mathbf{A}^\top\mathbf{A})^{-1}(\mathbf{A}^\top\mathbf{A})(\mathbf{A}^\top\mathbf{A})^{-1}\mathbf{A}^\top = \mathbf{P}$. Once a vector is in $W$, projecting again leaves it alone.
- **Symmetric:** $\mathbf{P}^\top = \mathbf{P}$, because $\mathbf{A}^\top\mathbf{A}$ is symmetric and so is its inverse.
- **Complement:** $\mathbf{I} - \mathbf{P}$ is the projection onto $W^\perp$, and it produces the residual: $\mathbf{r} = (\mathbf{I} - \mathbf{P})\mathbf{b}$.
- **Pythagoras:** $\|\mathbf{b}\|^2 = \|\mathbf{P}\mathbf{b}\|^2 + \|(\mathbf{I} - \mathbf{P})\mathbf{b}\|^2$. In the example, $20 = 8 + 12$.
- **Rank and trace:** the rank of $\mathbf{P}$ is $\dim W$ (here $2$), and so is its trace, $\tfrac13(2 + 2 + 2) = 2$.

Idempotent matrices that are not symmetric also exist: they project along a slanted direction instead of a perpendicular one. Orthogonal projections are the ones with $\mathbf{P}^2 = \mathbf{P}$ and $\mathbf{P}^\top = \mathbf{P}$, and these are what the term means from now on.

```check
question: 'Which matrix is the matrix of an orthogonal projection onto a line in $\mathbb{R}^2$?'
choices:
  - '$\begin{pmatrix} 1 & 1 \\ 1 & 1 \end{pmatrix}$'
  - '$\begin{pmatrix} 0 & 1 \\ 1 & 0 \end{pmatrix}$'
  - '$\begin{pmatrix} 0.5 & 0.5 \\ 0.5 & 0.5 \end{pmatrix}$'
  - '$\begin{pmatrix} 0.5 & 0 \\ 0 & 1 \end{pmatrix}$'
answer: 2
explanation: 'The third matrix is symmetric and squares to itself: each entry of the product is $0.25 + 0.25 = 0.5$. It is $\frac{\mathbf{a}\mathbf{a}^\top}{\mathbf{a}^\top\mathbf{a}}$ for $\mathbf{a} = (1, 1)$. The first squares to twice itself, the second squares to the identity (it is a reflection), and the fourth squares to $\operatorname{diag}(0.25, 1)$, which is not itself either.'
```

## With an orthonormal basis

If the columns of $\mathbf{Q}$ are orthonormal, then $\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}$ and the formula collapses:

$$\mathbf{P} = \mathbf{Q}\mathbf{Q}^\top, \qquad \operatorname{proj}_W(\mathbf{x}) = (\mathbf{q}_1 \cdot \mathbf{x})\,\mathbf{q}_1 + \cdots + (\mathbf{q}_k \cdot \mathbf{x})\,\mathbf{q}_k.$$

The projection is the orthonormal-basis expansion from the previous lesson with the terms for the missing directions dropped. There is no matrix to invert.

Take $\mathbf{q}_1 = \tfrac13(1, 2, 2)$, $\mathbf{q}_2 = \tfrac13(-2, -1, 2)$ and $\mathbf{x} = (3, 0, 6)$. The dot products are $\mathbf{q}_1 \cdot \mathbf{x} = 5$ and $\mathbf{q}_2 \cdot \mathbf{x} = 2$, so

$$\operatorname{proj}_W(\mathbf{x}) = 5\mathbf{q}_1 + 2\mathbf{q}_2 = \left(\tfrac13,\ \tfrac83,\ \tfrac{14}{3}\right), \qquad \mathbf{x} - \operatorname{proj}_W(\mathbf{x}) = \left(\tfrac83,\ -\tfrac83,\ \tfrac43\right).$$

The residual is $4\,\mathbf{q}_3$ with $\mathbf{q}_3 = \tfrac13(2, -2, 1)$, the third direction that completes an orthonormal basis of $\mathbb{R}^3$, and indeed $\mathbf{q}_3 \cdot \mathbf{x} = 4$.

This is why orthonormal bases are so convenient: the projection of $\mathbf{x}$ onto each direction is computed independently, and adding another orthonormal direction does not change the coefficients already found. With a non-orthogonal basis, the coefficients all change when a vector is added.

```check
question: 'Let $\mathbf{P}$ be the projection matrix onto a plane $W$ in $\mathbb{R}^3$ and $\mathbf{b} \in \mathbb{R}^3$ with $\|\mathbf{b}\| = 5$ and $\|\mathbf{P}\mathbf{b}\| = 3$. What is the distance from $\mathbf{b}$ to $W$?'
choices:
  - '$2$'
  - '$4$'
  - '$\sqrt{34}$'
  - '$8$'
answer: 1
explanation: 'The distance is $\|\mathbf{b} - \mathbf{P}\mathbf{b}\|$. Since $\mathbf{P}\mathbf{b}$ and the residual are orthogonal, $5^2 = 3^2 + d^2$, so $d^2 = 16$ and $d = 4$. Subtracting the lengths ($5 - 3 = 2$) ignores the right angle.'
```

## Where projections show up in ML

- **Fitted values.** A linear model with design matrix $\mathbf{X}$ predicts $\mathbf{X}\mathbf{w}$, which is a point of $\operatorname{col}(\mathbf{X})$. Fitting under squared error picks the point of that space closest to the targets: the projection of $\mathbf{y}$ onto $\operatorname{col}(\mathbf{X})$. The last two lessons of the module develop this fully.
- **Removing a component.** Subtracting the mean from a feature is a projection. Let $\mathbf{1}$ be the all-ones vector in $\mathbb{R}^n$: the projection of $\mathbf{x}$ onto $\mathbf{1}$ is $\bar{x}\,\mathbf{1}$, the mean times ones, and the residual is the centred feature. For $\mathbf{x} = (1, 4, 7)$ the mean is $4$ and the centred vector is $(-3, 0, 3)$, orthogonal to $(1, 1, 1)$. Orthogonal-to-ones is the same as "sums to zero".
- **Low-dimensional summaries.** Methods that compress data (PCA, covered later) project each sample onto a few directions and measure what is lost as the length of the residual.

## Summary

- The projection of $\mathbf{b}$ onto a line is $\frac{\mathbf{a}\cdot\mathbf{b}}{\mathbf{a}\cdot\mathbf{a}}\mathbf{a}$; onto $\operatorname{col}(\mathbf{A})$ it is $\mathbf{A}\hat{\mathbf{x}}$ with $\mathbf{A}^\top\mathbf{A}\hat{\mathbf{x}} = \mathbf{A}^\top\mathbf{b}$.
- The residual is orthogonal to the subspace, which makes the projection the nearest point and gives a Pythagorean split of lengths.
- $\mathbf{P} = \mathbf{A}(\mathbf{A}^\top\mathbf{A})^{-1}\mathbf{A}^\top$ satisfies $\mathbf{P}^2 = \mathbf{P}$ and $\mathbf{P}^\top = \mathbf{P}$; with orthonormal columns it is $\mathbf{Q}\mathbf{Q}^\top$.
- $\mathbf{I} - \mathbf{P}$ projects onto the orthogonal complement and produces the residual.
