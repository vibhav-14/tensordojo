---
slug: column-and-null-space
title: "Column space and null space"
summary: "Compute the column space and null space of a matrix, read them as reachable outputs and lost inputs, and use them to decide when a linear system is solvable and when its solution is unique."
estimated_minutes: 25
prerequisites: [subspaces]
notation: [column-space, null-space, span-of-vectors]
---

Every matrix $\mathbf{A}$ has two natural subspaces, one living in its output space and one in its input space. The first answers "what can $\mathbf{A}$ produce?" and the second answers "what does $\mathbf{A}$ throw away?". Together they settle whether $\mathbf{A}\mathbf{x} = \mathbf{b}$ can be solved, and whether the solution is unique.

## Column space: the reachable outputs

Let $\mathbf{A}$ be an $m \times n$ matrix with columns $\mathbf{a}_1, \dots, \mathbf{a}_n \in \mathbb{R}^m$. The product $\mathbf{A}\mathbf{x}$ equals $x_1\mathbf{a}_1 + \cdots + x_n\mathbf{a}_n$. The **column space** is the set of all such products:

$$\operatorname{col}(\mathbf{A}) = \{\mathbf{A}\mathbf{x} \mid \mathbf{x} \in \mathbb{R}^n\} = \operatorname{span}\{\mathbf{a}_1, \dots, \mathbf{a}_n\}$$

It is a subspace of $\mathbb{R}^m$, because it is a span. It is also written $\mathcal{C}(\mathbf{A})$ or called the image of $\mathbf{A}$. Directly from the definition:

$$\mathbf{A}\mathbf{x} = \mathbf{b} \text{ is solvable} \iff \mathbf{b} \in \operatorname{col}(\mathbf{A})$$

## Null space: the lost inputs

The **null space**, or kernel, is the set of inputs that $\mathbf{A}$ sends to zero:

$$\operatorname{null}(\mathbf{A}) = \{\mathbf{x} \in \mathbb{R}^n \mid \mathbf{A}\mathbf{x} = \mathbf{0}\}$$

It is also written $\ker(\mathbf{A})$ or $\mathcal{N}(\mathbf{A})$, and it is a subspace of $\mathbb{R}^n$. Check the conditions: $\mathbf{A}\mathbf{0} = \mathbf{0}$; if $\mathbf{A}\mathbf{x} = \mathbf{0}$ and $\mathbf{A}\mathbf{y} = \mathbf{0}$ then $\mathbf{A}(\mathbf{x} + \mathbf{y}) = \mathbf{0}$; and $\mathbf{A}(c\mathbf{x}) = c\mathbf{0} = \mathbf{0}$.

Why call it "lost information"? If $\mathbf{z}$ is in the null space, then $\mathbf{A}(\mathbf{x} + \mathbf{z}) = \mathbf{A}\mathbf{x}$. Moving the input along a null direction never changes the output, so the output cannot tell the two inputs apart. A concrete case: the matrix $\begin{pmatrix} 1 & 0 \\ 0 & 0 \end{pmatrix}$ keeps the first coordinate and drops the second. Its null space is the whole second axis, $\operatorname{span}\{(0, 1)\}$.

## Computing both from the reduced row echelon form

Take the $3 \times 4$ matrix

$$\mathbf{A} = \begin{pmatrix} 1 & 2 & 0 & 1 \\ 0 & 0 & 1 & 2 \\ 1 & 2 & 1 & 3 \end{pmatrix}$$

Subtract row 1 from row 3 to get $(0, 0, 1, 2)$, then subtract row 2 from that and the last row vanishes. The reduced row echelon form is

$$\mathbf{R} = \begin{pmatrix} 1 & 2 & 0 & 1 \\ 0 & 0 & 1 & 2 \\ 0 & 0 & 0 & 0 \end{pmatrix}$$

The pivots are in columns 1 and 3. Columns 2 and 4 are free.

**Null space.** Solve $\mathbf{R}\mathbf{x} = \mathbf{0}$, giving each pivot variable in terms of the free ones:

$$x_1 = -2x_2 - x_4, \qquad x_3 = -2x_4$$

Writing $x_2 = s$ and $x_4 = t$,

$$\mathbf{x} = s\begin{pmatrix} -2 \\ 1 \\ 0 \\ 0 \end{pmatrix} + t\begin{pmatrix} -1 \\ 0 \\ -2 \\ 1 \end{pmatrix}$$

so the null space is the span of those two vectors, one per free variable. Verify on the original matrix: $\mathbf{A}(-2, 1, 0, 0)$ has entries $-2 + 2 = 0$, $0$, and $-2 + 2 = 0$. And $\mathbf{A}(-1, 0, -2, 1)$ has entries $-1 + 0 + 0 + 1 = 0$, $-2 + 2 = 0$, and $-1 - 2 + 3 = 0$.

**Column space.** The pivot columns of the *original* matrix $\mathbf{A}$ (not of $\mathbf{R}$) form a spanning set that is not redundant: columns 1 and 3, namely $(1, 0, 1)$ and $(0, 1, 1)$. The free columns are combinations of these: column 2 is twice column 1, and column 4 is column 1 plus twice column 3. So $\operatorname{col}(\mathbf{A})$ is the plane spanned by $(1, 0, 1)$ and $(0, 1, 1)$. Row operations can change the column space, which is why we go back to $\mathbf{A}$ for the pivot columns.

```check
question: 'The matrix $\mathbf{M} = \begin{pmatrix} 1 & 2 \\ 2 & 4 \end{pmatrix}$ has RREF $\begin{pmatrix} 1 & 2 \\ 0 & 0 \end{pmatrix}$. Which vector spans its null space?'
choices:
  - '$(1, 2)$'
  - '$(2, 1)$'
  - '$(-2, 1)$'
  - '$(1, -2)$'
answer: 2
explanation: 'The equation $x_1 + 2x_2 = 0$ gives $x_1 = -2x_2$, so with $x_2 = 1$ the vector is $(-2, 1)$. Check: $\mathbf{M}(-2, 1) = (-2 + 2, -4 + 4) = (0, 0)$. The vector $(1, 2)$ is the column space direction, not a null vector.'
```

## Solvability and uniqueness

**Is there a solution?** $\mathbf{A}\mathbf{x} = \mathbf{b}$ is solvable exactly when $\mathbf{b} \in \operatorname{col}(\mathbf{A})$. For the matrix above the third row of $\mathbf{A}$ is the sum of the first two, so $\mathbf{A}\mathbf{x}$ always has third entry equal to the sum of the first two. The column space is therefore $\{(b_1, b_2, b_3) \mid b_3 = b_1 + b_2\}$. Then $\mathbf{b} = (2, 3, 5)$ is reachable and $\mathbf{b} = (1, 1, 1)$ is not. If you think of elimination on the augmented matrix, that last row becomes $0 = b_3 - b_1 - b_2$, which must be zero for consistency.

**Is the solution unique?** Suppose $\mathbf{x}_p$ is one solution. Then every solution is $\mathbf{x}_p + \mathbf{z}$ with $\mathbf{z}$ in the null space, and nothing else. (If $\mathbf{x}$ is any solution, $\mathbf{A}(\mathbf{x} - \mathbf{x}_p) = \mathbf{b} - \mathbf{b} = \mathbf{0}$.) So the solution is unique exactly when the null space is $\{\mathbf{0}\}$.

For $\mathbf{b} = (2, 3, 5)$, setting the free variables to zero gives $\mathbf{x}_p = (2, 0, 3, 0)$. Check: $\mathbf{A}\mathbf{x}_p = (2, 3, 5)$. The full solution set is

$$(2, 0, 3, 0) + s(-2, 1, 0, 0) + t(-1, 0, -2, 1)$$

a two-parameter family, a shifted copy of the null space.

```check
question: 'For the matrix $\mathbf{A}$ above, is $\mathbf{A}\mathbf{x} = (4, 1, 5)$ solvable?'
choices:
  - 'Yes, because $5 = 4 + 1$'
  - 'No, because $5 \ne 4 + 1$'
  - 'Yes, but only with $x_2 = 0$'
  - 'No, because the null space is not $\{\mathbf{0}\}$'
answer: 0
explanation: 'Every output satisfies $b_3 = b_1 + b_2$, and $4 + 1 = 5$ holds, so the vector is in the column space. A nontrivial null space does not prevent solvability; it only means the solutions are not unique.'
```

## Where this shows up in ML

- **Reachable predictions.** In a linear model $\hat{\mathbf{y}} = \mathbf{X}\mathbf{w}$, the predictions lie in the column space of $\mathbf{X}$. Least squares finds the point of that subspace nearest to the targets.
- **Invisible directions.** If $\mathbf{X}$ has a nonzero null vector $\mathbf{z}$, then $\mathbf{w}$ and $\mathbf{w} + \mathbf{z}$ give identical predictions. That is the non-uniqueness behind multicollinearity, and it is why regularisation, which prefers small $\mathbf{w}$, picks one among the many.
- **Information loss.** A layer that maps $\mathbb{R}^{512}$ to $\mathbb{R}^{64}$ has a null space with at least $448$ independent directions (its dimension, made precise in the lessons ahead). Whatever varies only along those directions cannot affect its output, so a bottleneck decides what the network is allowed to ignore.
- **Projections.** Projecting $\mathbb{R}^3$ onto the $xy$-plane by dropping the height loses the whole $z$-axis. That axis is the null space.

## Summary

- $\operatorname{col}(\mathbf{A})$ is the span of the columns, the set of outputs. $\mathbf{A}\mathbf{x} = \mathbf{b}$ is solvable iff $\mathbf{b}$ is in it.
- $\operatorname{null}(\mathbf{A})$ is the set of inputs sent to $\mathbf{0}$. Solutions of a solvable system are one particular solution plus anything in the null space, so they are unique iff the null space is $\{\mathbf{0}\}$.
- From RREF: pivot columns of the original matrix give a column-space basis; one vector per free variable gives a null-space basis.
