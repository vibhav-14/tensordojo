---
slug: change-of-basis
title: "Same map, different coordinates"
summary: "Convert coordinates between bases with a change-of-basis matrix, express a linear map in a new basis, and see similar matrices as one transformation seen in different coordinates."
estimated_minutes: 25
prerequisites: [dimension-and-rank, matrix-inverse]
labs: [matrix-transform-2d]
notation: [change-of-basis-matrix, similarity-transform, coordinate-vector, basis-set]
---

A vector is an arrow; its coordinates are just a description of that arrow relative to a chosen set of rulers. Change the rulers and the numbers change while the arrow stays put. The same is true of a matrix: the entries describe a transformation relative to a basis. This lesson shows how to translate both, and why choosing a good basis can make a complicated map simple.

## Converting coordinates

Let $\mathcal{B} = \{\mathbf{b}_1, \dots, \mathbf{b}_n\}$ be a basis of $\mathbb{R}^n$, and let $\mathbf{S}$ be the matrix whose columns are the $\mathbf{b}_i$ (written in standard coordinates). From the basis lesson, a vector $\mathbf{x}$ with coordinates $[\mathbf{x}]_\mathcal{B}$ satisfies

$$\mathbf{x} = \mathbf{S}\,[\mathbf{x}]_\mathcal{B}$$

The columns of $\mathbf{S}$ are independent and there are $n$ of them in $\mathbb{R}^n$, so $\mathbf{S}$ is invertible, and we can solve for the coordinates:

$$[\mathbf{x}]_\mathcal{B} = \mathbf{S}^{-1}\mathbf{x}$$

So $\mathbf{S}$ converts coordinates from $\mathcal{B}$ to standard, and $\mathbf{S}^{-1}$ converts back.

### Worked example

Let $\mathcal{B} = \{(1, 1), (1, -1)\}$. Then

$$\mathbf{S} = \begin{pmatrix} 1 & 1 \\ 1 & -1 \end{pmatrix}, \qquad \mathbf{S}^{-1} = \frac{1}{-2}\begin{pmatrix} -1 & -1 \\ -1 & 1 \end{pmatrix} = \begin{pmatrix} \tfrac12 & \tfrac12 \\ \tfrac12 & -\tfrac12 \end{pmatrix}$$

Check that $\mathbf{S}\mathbf{S}^{-1} = \mathbf{I}$: the first row of $\mathbf{S}$ times the first column of $\mathbf{S}^{-1}$ is $\tfrac12 + \tfrac12 = 1$, and times the second column is $\tfrac12 - \tfrac12 = 0$. Now convert $\mathbf{x} = (5, 1)$:

$$[\mathbf{x}]_\mathcal{B} = \mathbf{S}^{-1}\begin{pmatrix} 5 \\ 1 \end{pmatrix} = \begin{pmatrix} 3 \\ 2 \end{pmatrix}$$

which matches the coordinates found by hand earlier. In the other direction, $\mathbf{S}(3, 2) = (3 + 2, 3 - 2) = (5, 1)$.

### Between two non-standard bases

If you have two bases $\mathcal{B}$ and $\mathcal{D}$ with matrices $\mathbf{S}_\mathcal{B}$ and $\mathbf{S}_\mathcal{D}$, go through the standard coordinates: from $\mathcal{D}$ to standard is $\mathbf{S}_\mathcal{D}$, then from standard to $\mathcal{B}$ is $\mathbf{S}_\mathcal{B}^{-1}$. The **change-of-basis matrix** from $\mathcal{D}$ to $\mathcal{B}$ is

$$\mathbf{S}_{\mathcal{B} \leftarrow \mathcal{D}} = \mathbf{S}_\mathcal{B}^{-1}\mathbf{S}_\mathcal{D}, \qquad [\mathbf{x}]_\mathcal{B} = \mathbf{S}_{\mathcal{B} \leftarrow \mathcal{D}}[\mathbf{x}]_\mathcal{D}$$

Read the subscript right to left, like a composition: take $\mathcal{D}$ coordinates in, get $\mathcal{B}$ coordinates out. The inverse goes the other way, $\mathbf{S}_{\mathcal{D} \leftarrow \mathcal{B}} = \mathbf{S}_{\mathcal{B} \leftarrow \mathcal{D}}^{-1}$.

```check
question: 'With $\mathcal{B} = \{(1, 1), (1, -1)\}$, what are the coordinates $[\mathbf{x}]_\mathcal{B}$ of $\mathbf{x} = (2, 0)$?'
choices:
  - '$(2, 0)$'
  - '$(1, 1)$'
  - '$(0, 2)$'
  - '$(1, -1)$'
answer: 1
explanation: 'Compute $\mathbf{S}^{-1}(2, 0) = (\tfrac12 \cdot 2,\ \tfrac12 \cdot 2) = (1, 1)$. Check: $1\,(1, 1) + 1\,(1, -1) = (2, 0)$. The answer $(1, -1)$ would give $(1, 1) - (1, -1) = (0, 2)$.'
```

## The matrix of a map in a new basis

A matrix $\mathbf{A}$ acts on standard coordinates: $\mathbf{x} \mapsto \mathbf{A}\mathbf{x}$. Suppose you hold coordinates in basis $\mathcal{B}$ instead and want the matrix $\mathbf{A}_\mathcal{B}$ that does the same job there, taking $[\mathbf{x}]_\mathcal{B}$ to $[\mathbf{A}\mathbf{x}]_\mathcal{B}$. Compose three steps, rightmost first:

1. Convert $\mathcal{B}$ coordinates to standard: multiply by $\mathbf{S}$.
2. Apply the map: multiply by $\mathbf{A}$.
3. Convert the result back to $\mathcal{B}$ coordinates: multiply by $\mathbf{S}^{-1}$.

$$\mathbf{A}_\mathcal{B} = \mathbf{S}^{-1}\mathbf{A}\mathbf{S}$$

Matrices related like this are called **similar**. They are one transformation expressed against different rulers.

### Worked example: a map that becomes diagonal

Let $\mathbf{A} = \begin{pmatrix} 2 & 1 \\ 1 & 2 \end{pmatrix}$ and use the same basis $\mathcal{B}$ and $\mathbf{S}$ as above. Apply $\mathbf{A}$ to the basis vectors directly:

$$\mathbf{A}(1, 1) = (3, 3) = 3\,(1, 1), \qquad \mathbf{A}(1, -1) = (1, -1) = 1\,(1, -1)$$

In this basis the map just stretches the first direction by $3$ and leaves the second alone. So the matrix should be diagonal. Verify with the formula. First $\mathbf{A}\mathbf{S} = \begin{pmatrix} 3 & 1 \\ 3 & -1 \end{pmatrix}$ (its columns are the images above). Then

$$\mathbf{S}^{-1}\mathbf{A}\mathbf{S} = \begin{pmatrix} \tfrac12 & \tfrac12 \\ \tfrac12 & -\tfrac12 \end{pmatrix}\begin{pmatrix} 3 & 1 \\ 3 & -1 \end{pmatrix} = \begin{pmatrix} 3 & 0 \\ 0 & 1 \end{pmatrix}$$

The entries: $\tfrac12(3 + 3) = 3$, $\tfrac12(1 - 1) = 0$, $\tfrac12(3 - 3) = 0$, $\tfrac12(1 + 1) = 1$.

Take the vector $(2, 0)$, whose $\mathcal{B}$ coordinates are $(1, 1)$. In the new basis the map sends $(1, 1)$ to $(3 \cdot 1, 1 \cdot 1) = (3, 1)$, meaning $3(1, 1) + 1\,(1, -1) = (4, 2)$. Directly, $\mathbf{A}(2, 0) = (4, 2)$. Both routes agree.

```check
question: 'In the worked example, what is the first column of $\mathbf{A}_\mathcal{B} = \mathbf{S}^{-1}\mathbf{A}\mathbf{S}$, and why?'
choices:
  - '$(3, 0)$, because $\mathbf{A}\mathbf{b}_1 = 3\mathbf{b}_1$ has coordinates $(3, 0)$ in $\mathcal{B}$'
  - '$(2, 1)$, because it is the first column of $\mathbf{A}$'
  - '$(1, 0)$, because the basis vector $\mathbf{b}_1$ is unchanged'
  - '$(3, 3)$, because $\mathbf{A}\mathbf{b}_1 = (3, 3)$'
answer: 0
explanation: 'Column $j$ of $\mathbf{A}_\mathcal{B}$ holds the $\mathcal{B}$-coordinates of $\mathbf{A}\mathbf{b}_j$. Since $\mathbf{A}\mathbf{b}_1 = (3, 3) = 3\mathbf{b}_1 + 0\mathbf{b}_2$, the coordinates are $(3, 0)$. The pair $(3, 3)$ is the answer in standard coordinates, not in $\mathcal{B}$.'
```

Try it in the lab: drag the two basis vectors of the grid and watch how the same square, and the same vectors, are described by the new axes.

```lab
key: matrix-transform-2d
```

## What similarity preserves

Because $\mathbf{S}$ and $\mathbf{S}^{-1}$ are invertible, they cannot change how many independent directions a map has, so similar matrices have the same rank. They also share the determinant and the trace from earlier modules, and the eigenvalues, which module 6 develops. Everything that describes the map itself rather than the rulers survives the change.

Most of the work in linear algebra is a hunt for the basis that makes a map as simple as possible. In the example, the basis $\{(1, 1), (1, -1)\}$ makes $\mathbf{A}$ diagonal, and a diagonal matrix is easy to work with. Its powers are just powers of the entries:

$$\mathbf{A}^k = \mathbf{S}\,\mathbf{A}_\mathcal{B}^{\,k}\,\mathbf{S}^{-1} = \mathbf{S}\begin{pmatrix} 3^k & 0 \\ 0 & 1 \end{pmatrix}\mathbf{S}^{-1}$$

For $k = 2$ this gives $\mathbf{S}\,\mathrm{diag}(9, 1)\,\mathbf{S}^{-1} = \begin{pmatrix} 5 & 4 \\ 4 & 5 \end{pmatrix}$, which equals $\mathbf{A}\mathbf{A}$ computed directly. The special directions, which the map only stretches, are the eigenvectors, the subject of module 6.

## Where this shows up in ML

- **PCA.** It picks a new orthogonal basis aligned with the directions of greatest variance and re-expresses each data point in it. Keeping only the first few coordinates is a projection onto a subspace.
- **Whitening and normalisation.** Rescaling or rotating features is a change of basis applied to the data.
- **Diagonalisation for speed.** Repeatedly applying a matrix, as in a linear recurrent model or a Markov chain, is cheap in a basis where the matrix is diagonal.
- **Representations.** The hidden layers of a network re-describe the same input in new coordinates, and a good learned basis is one in which the final task becomes simple, often linearly separable.

## Summary

- With $\mathbf{S}$ holding the basis vectors as columns, $\mathbf{x} = \mathbf{S}[\mathbf{x}]_\mathcal{B}$ and $[\mathbf{x}]_\mathcal{B} = \mathbf{S}^{-1}\mathbf{x}$.
- Between two bases, $\mathbf{S}_{\mathcal{B} \leftarrow \mathcal{D}} = \mathbf{S}_\mathcal{B}^{-1}\mathbf{S}_\mathcal{D}$.
- A map $\mathbf{A}$ has matrix $\mathbf{S}^{-1}\mathbf{A}\mathbf{S}$ in the basis of the columns of $\mathbf{S}$. Similar matrices share rank and describe one transformation.
- A well-chosen basis can turn a map into a diagonal one, which motivates eigenvectors.
