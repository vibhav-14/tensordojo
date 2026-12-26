---
slug: eigenvectors-intuition
title: "Directions a matrix only stretches"
summary: "Define eigenvectors and eigenvalues, find them geometrically for 2 by 2 matrices, and see why a matrix is easy to describe along its eigenvectors."
estimated_minutes: 20
prerequisites: [linear-transformations, column-and-null-space]
labs: [eigen-direction-finder]
notation: [eigenpair, eigenspace]
---

Most vectors change direction when a matrix acts on them. A few special ones do not: the matrix only makes them longer, shorter or flips them to the opposite side. Those directions are the matrix's **eigenvectors**, and knowing them is like knowing the grain of a piece of wood. Everything the matrix does can be described relative to them.

## The definition

Let $\mathbf{A}$ be a square $n \times n$ matrix. A **non-zero** vector $\mathbf{v}$ is an **eigenvector** of $\mathbf{A}$ if

$$\mathbf{A}\mathbf{v} = \lambda\mathbf{v}$$

for some number $\lambda$, called the **eigenvalue** belonging to $\mathbf{v}$. Together, $(\lambda, \mathbf{v})$ is an **eigenpair**. In words: applying $\mathbf{A}$ to $\mathbf{v}$ gives the same result as multiplying $\mathbf{v}$ by the single number $\lambda$.

The condition $\mathbf{v} \neq \mathbf{0}$ matters. Since $\mathbf{A}\mathbf{0} = \lambda\mathbf{0}$ holds for every $\lambda$, allowing the zero vector would make every number an eigenvalue and the idea useless. The eigenvalue $\lambda$ itself may be anything, including $0$ or a negative number.

What $\lambda$ does to the eigenvector:

- $\lambda > 1$: the vector is stretched, staying on the same side.
- $0 < \lambda < 1$: it is shrunk towards the origin.
- $\lambda = 1$: it is left exactly as it was.
- $\lambda = 0$: it is sent to $\mathbf{0}$, so $\mathbf{v}$ lies in the null space of $\mathbf{A}$.
- $\lambda < 0$: it is flipped to the opposite side, and scaled by $|\lambda|$.

If $\mathbf{v}$ is an eigenvector then so is every non-zero multiple $c\mathbf{v}$, because $\mathbf{A}(c\mathbf{v}) = c\lambda\mathbf{v} = \lambda(c\mathbf{v})$. So an eigenvector is really a whole line through the origin, and any non-zero point on it will do as a representative.

## A worked example

Take

$$\mathbf{A} = \begin{pmatrix} 2 & 1 \\ 2 & 3 \end{pmatrix}$$

Try $\mathbf{v} = (1, 2)$. Then $\mathbf{A}\mathbf{v} = (2 + 2,\ 2 + 6) = (4, 8) = 4\,(1, 2)$. So $(1, 2)$ is an eigenvector with eigenvalue $4$.

Try $\mathbf{w} = (1, -1)$. Then $\mathbf{A}\mathbf{w} = (2 - 1,\ 2 - 3) = (1, -1) = 1\,(1, -1)$. So $(1, -1)$ is an eigenvector with eigenvalue $1$: the matrix leaves it exactly as it was.

A typical vector is not special. For $(1, 0)$ we get $\mathbf{A}(1, 0) = (2, 2)$, which is not a multiple of $(1, 0)$, so it was turned as well as stretched.

```check
question: 'For $\mathbf{A} = \begin{pmatrix} 2 & 1 \\ 2 & 3 \end{pmatrix}$, which of these is an eigenvector?'
choices:
  - '$(1, 0)$'
  - '$(0, 1)$'
  - '$(1, 1)$'
  - '$(2, 4)$'
answer: 3
explanation: 'Compute $\mathbf{A}(2, 4) = (8, 16) = 4\,(2, 4)$, so $(2, 4)$ is an eigenvector (a multiple of $(1, 2)$). The others are turned: $\mathbf{A}(1, 0) = (2, 2)$, $\mathbf{A}(0, 1) = (1, 3)$ and $\mathbf{A}(1, 1) = (3, 5)$, none of which is a multiple of the input.'
```

## Why they make a matrix easy to describe

Every vector in the plane can be written as a combination of the two eigenvectors above, since they are not parallel. Write $\mathbf{x} = a\,(1, 2) + b\,(1, -1)$. By linearity,

$$\mathbf{A}\mathbf{x} = 4a\,(1, 2) + 1b\,(1, -1)$$

The matrix stretches the $(1, 2)$ part of $\mathbf{x}$ by $4$ and leaves the $(1, -1)$ part alone, independently of each other. All the rotating and shearing seen in the standard coordinates is just an artefact of describing the plane with the wrong rulers. Against the eigenvector rulers, $\mathbf{A}$ is one stretch and one identity. This is exactly the diagonal form that the change-of-basis lesson hinted at, and the later lessons of this module turn it into a tool.

## Eigenspaces

For a fixed eigenvalue $\lambda$, the eigenvectors with that eigenvalue, together with $\mathbf{0}$, form a subspace called the **eigenspace**, written $E_\lambda$. The reason is a rewrite of the definition:

$$\mathbf{A}\mathbf{v} = \lambda\mathbf{v} \iff (\mathbf{A} - \lambda\mathbf{I})\mathbf{v} = \mathbf{0}$$

So $E_\lambda = \mathcal{N}(\mathbf{A} - \lambda\mathbf{I})$, a null space, and null spaces are subspaces. Its dimension is the number of independent eigenvectors that $\lambda$ has. For the matrix above, $E_4$ is the line spanned by $(1, 2)$ and $E_1$ is the line spanned by $(1, -1)$.

The same rewrite tells you when $\lambda$ is an eigenvalue at all: exactly when $\mathbf{A} - \lambda\mathbf{I}$ has a non-zero vector in its null space, that is, when it is singular. The next lesson turns that observation into a computation.

## Geometric cases

Reading eigenvectors off the geometry is often possible without any algebra.

- **Scaling.** $\operatorname{diag}(3, -1)$ stretches the $x$-axis by $3$ and flips the $y$-axis. Its eigenvectors are the axes, with eigenvalues $3$ and $-1$.
- **Reflection.** Reflecting the plane in the $x$-axis fixes every point on the axis (eigenvalue $1$) and flips every vector perpendicular to it (eigenvalue $-1$).
- **Projection.** Orthogonally projecting onto a line $L$ leaves points of $L$ alone (eigenvalue $1$) and crushes the perpendicular line to $\mathbf{0}$ (eigenvalue $0$). The matrix of the projection onto the line spanned by $(1, 2)$ is $\tfrac15\begin{pmatrix} 1 & 2 \\ 2 & 4 \end{pmatrix}$, and you can check that it sends $(1, 2)$ to itself and $(2, -1)$ to $(0, 0)$.
- **Rotation.** Rotating by $90^\circ$ turns every non-zero vector off its own line, so there is **no real eigenvector at all**. Rotations (other than by $0^\circ$ or $180^\circ$) have complex eigenvalues, which the next lesson explains.

A **shear** such as $\begin{pmatrix} 1 & 1 \\ 0 & 1 \end{pmatrix}$ is a further, borderline case. It fixes the $x$-axis ($\lambda = 1$) but has no second direction that is only stretched, so it has just one eigenvector line. You will meet such matrices again as "defective".

```check
question: 'A matrix orthogonally projects the plane onto a line $L$ through the origin. What is the eigenvalue of a non-zero vector perpendicular to $L$?'
answer: "0"
accept: ["0.0", "zero"]
explanation: 'A perpendicular vector has no component along $L$, so the projection sends it to $\mathbf{0}$: $\mathbf{A}\mathbf{v} = \mathbf{0} = 0 \cdot \mathbf{v}$. Vectors on $L$ itself have eigenvalue $1$.'
```

```check
question: 'Why does a $90^\circ$ rotation of the plane have no real eigenvector?'
choices:
  - 'Because rotations are not linear maps'
  - 'Because every non-zero vector is turned to a different line, so none is sent to a multiple of itself'
  - 'Because a rotation sends every vector to $\mathbf{0}$'
  - 'Because eigenvectors only exist for symmetric matrices'
answer: 1
explanation: 'An eigenvector must stay on its own line. A $90^\circ$ turn moves every non-zero vector to a perpendicular line, never onto itself or its opposite. Rotations are linear, they do not collapse vectors to $\mathbf{0}$, and eigenvectors are not limited to symmetric matrices.'
```

The lab opens with the matrix of the worked example. Slide the unit vector $\mathbf{x}$ around the circle and watch how far $\mathbf{A}\mathbf{x}$ turns away from it. Near $63^\circ$, the direction of $(1, 2)$, it hardly turns at all, and at $315^\circ$, the direction of $(1, -1)$, not at all. Tick **Show the eigen-directions** to check. Then pick **Rotation** and search again: every direction is turned by $90^\circ$.

```lab
key: eigen-direction-finder
```

## Where this shows up in ML

- **Principal components.** The directions PCA reports are eigenvectors of the data's covariance matrix, and their eigenvalues are the variances along them.
- **Curvature.** The eigenvectors of a loss function's second-derivative matrix are the directions in which the loss curves most and least sharply, which governs how fast gradient descent can safely go.
- **Graphs and ranking.** The importance of a node in a network can be defined through eigenvectors of its connection matrix (eigenvector centrality and random-walk ranking).
- **Stability.** Whether repeated application of a matrix, as in a recurrent network, blows up or fades away depends on its eigenvalues.

## Summary

- An eigenvector of $\mathbf{A}$ is a non-zero $\mathbf{v}$ with $\mathbf{A}\mathbf{v} = \lambda\mathbf{v}$. The number $\lambda$ is its eigenvalue.
- Any non-zero multiple of an eigenvector is an eigenvector, so eigenvectors come as lines.
- $E_\lambda = \mathcal{N}(\mathbf{A} - \lambda\mathbf{I})$ is the eigenspace of $\lambda$.
- Along eigenvectors a matrix acts as a pure scaling. This is why they simplify its description.
- Reflections and projections have real eigenvectors; rotations in the plane generally do not.
