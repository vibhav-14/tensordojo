---
slug: affine-maps
title: "Affine maps and homogeneous coordinates"
summary: "Add a translation to a linear map to get an affine map, fold the shift into a single matrix with an extra coordinate, and see that a neural-network layer is an affine map."
estimated_minutes: 20
prerequisites: [linear-transformations]
notation: [affine-map, homogeneous-matrix]
---

Linear maps always leave the origin where it is. Real transformations often do not: a camera moves, an image is shifted, a neuron has a bias. The fix is small. Allow a shift after the linear part. The resulting **affine maps** are everywhere in machine learning, and a trick with one extra coordinate lets matrices handle them just as neatly as linear maps.

## Translation is not linear

Moving every point by the same vector $\mathbf{b}$, $\mathbf{x} \mapsto \mathbf{x} + \mathbf{b}$, sends the origin to $\mathbf{b}$. A linear map must send $\mathbf{0}$ to $\mathbf{0}$, so translation by a non-zero vector is **not linear**, and no matrix can do it by multiplication.

An **affine map** is a linear map followed by a translation:

$$\mathbf{x} \mapsto \mathbf{A}\mathbf{x} + \mathbf{b}$$

Example: with $\mathbf{A} = \begin{bmatrix}2 & 0\\ 0 & 2\end{bmatrix}$ and $\mathbf{b} = (1, -1)$ the point $(3, 1)$ goes to $(6, 2) + (1, -1) = (7, 1)$. The map doubles distances from the origin and then slides the result. With $\mathbf{A} = \mathbf{I}$ you get pure translation, and with $\mathbf{b} = \mathbf{0}$ you get back a linear map.

Affine maps still keep lines straight, keep parallel lines parallel and send the midpoint of a segment to the midpoint of its image. For the points $\mathbf{p} = (0, 0)$ and $\mathbf{q} = (2, 4)$ with the map above, the images are $(1, -1)$ and $(5, 7)$, and the image of the midpoint $(1, 2)$ is $(2, 4) + (1, -1) = (3, 3)$, which is the midpoint of $(1, -1)$ and $(5, 7)$. These properties are what "affine" preserves.

```check
question: 'Which of these maps $\mathbb{R} \to \mathbb{R}$ is affine but NOT linear?'
choices:
  - '$x \mapsto 2x$'
  - '$x \mapsto 2x + 1$'
  - '$x \mapsto x^2$'
  - '$x \mapsto 0$'
answer: 1
explanation: 'The map $2x + 1$ has the form $ax + b$ with $b \neq 0$, and it sends $0$ to $1$, so it is not linear. $2x$ and $0$ are linear (and so also affine), and $x^2$ is neither.'
```

## Composing affine maps

Apply $\mathbf{x} \mapsto \mathbf{A}\mathbf{x} + \mathbf{b}$ and then $\mathbf{y} \mapsto \mathbf{C}\mathbf{y} + \mathbf{d}$:

$$\mathbf{C}(\mathbf{A}\mathbf{x} + \mathbf{b}) + \mathbf{d} = (\mathbf{C}\mathbf{A})\mathbf{x} + (\mathbf{C}\mathbf{b} + \mathbf{d})$$

This is again of the form "matrix times $\mathbf{x}$ plus a vector", so the composition of affine maps is affine. The new linear part is $\mathbf{C}\mathbf{A}$ and the new shift is $\mathbf{C}\mathbf{b} + \mathbf{d}$. It is right to be a little uneasy about the bookkeeping, and the next section removes it.

## Homogeneous coordinates

Append a $1$ to every point: $(x, y)$ becomes $(x, y, 1)$. Then the affine map $\mathbf{x} \mapsto \mathbf{A}\mathbf{x} + \mathbf{b}$ becomes one matrix product:

$$\begin{bmatrix}\mathbf{A} & \mathbf{b}\\ \mathbf{0}^\top & 1\end{bmatrix}\begin{bmatrix}\mathbf{x}\\ 1\end{bmatrix} = \begin{bmatrix}\mathbf{A}\mathbf{x} + \mathbf{b}\\ 1\end{bmatrix}$$

The bottom row $(\mathbf{0}^\top, 1)$ just copies the $1$ forward. Now translation is a matrix, and composition is matrix multiplication again.

### Worked example

Rotate by $90^\circ$ and then translate by $(2, 1)$. In homogeneous form

$$\mathbf{M} = \begin{bmatrix}0 & -1 & 2\\ 1 & 0 & 1\\ 0 & 0 & 1\end{bmatrix}$$

For the point $(1, 0)$, written $(1, 0, 1)$, the product is $(0 \cdot 1 - 0 + 2,\; 1 \cdot 1 + 0 + 1,\; 1) = (2, 2, 1)$. Directly: rotating $(1, 0)$ gives $(0, 1)$, and shifting gives $(2, 2)$. They agree.

Order matters. Translating first by $(2, 1)$ and rotating second gives $\mathbf{x} \mapsto \mathbf{R}(\mathbf{x} + \mathbf{t}) = \mathbf{R}\mathbf{x} + \mathbf{R}\mathbf{t}$. The rotated shift is $\mathbf{R}(2, 1) = (-1, 2)$, so

$$\mathbf{M}' = \begin{bmatrix}0 & -1 & -1\\ 1 & 0 & 2\\ 0 & 0 & 1\end{bmatrix}$$

Check with $(1, 0)$: translating gives $(3, 1)$ and rotating gives $(-1, 3)$. And $\mathbf{M}'(1, 0, 1) = (-1, 3, 1)$. Different order, different matrix, different result.

```check
question: 'The homogeneous matrix $\begin{bmatrix}2 & 0 & 3\\ 0 & 2 & -1\\ 0 & 0 & 1\end{bmatrix}$ acts on the point $(1, 1)$, written $(1, 1, 1)$. Which point of the plane does it give?'
choices:
  - '$(5, 1)$'
  - '$(2, 2)$'
  - '$(3, -1)$'
  - '$(4, 0)$'
answer: 0
explanation: 'The first output is $2 \cdot 1 + 0 \cdot 1 + 3 \cdot 1 = 5$ and the second is $0 \cdot 1 + 2 \cdot 1 - 1 \cdot 1 = 1$, and the last is $1$. That is the map "double, then shift by $(3, -1)$", which sends $(1, 1)$ to $(2, 2) + (3, -1) = (5, 1)$.'
```

## A neural-network layer is an affine map

A fully connected layer computes $\mathbf{h} = \mathbf{W}\mathbf{x} + \mathbf{b}$: the weights are the linear part and the bias is the shift. Without the bias, every layer would pin the origin, and a neuron could not respond to an all-zero input in a chosen way. Derivations and some classic implementations append a constant feature $1$ to the input and fold the bias into the weights, which is the homogeneous trick (modern frameworks usually keep a separate bias vector). For a batch stored as rows of a matrix $\mathbf{X}$, the layer is computed as $\mathbf{X}\mathbf{W}^\top + \mathbf{b}$, with the bias added to every row.

Affine maps also explain why activations cannot be skipped. Stack two layers with nothing between them, $\mathbf{W}_1 = \begin{bmatrix}1 & 2\\ 0 & 1\end{bmatrix}$, $\mathbf{b}_1 = (1, 0)$, $\mathbf{W}_2 = \begin{bmatrix}2 & 0\\ 1 & 1\end{bmatrix}$ and $\mathbf{b}_2 = (0, 1)$. By the composition formula this is a single affine map with linear part $\mathbf{W}_2\mathbf{W}_1 = \begin{bmatrix}2 & 4\\ 1 & 3\end{bmatrix}$ and shift $\mathbf{W}_2\mathbf{b}_1 + \mathbf{b}_2 = (2, 1) + (0, 1) = (2, 2)$. Check with $\mathbf{x} = (1, 1)$. Layer by layer: $\mathbf{W}_1\mathbf{x} + \mathbf{b}_1 = (4, 1)$, then $\mathbf{W}_2(4, 1) + \mathbf{b}_2 = (8, 5) + (0, 1) = (8, 6)$. Collapsed: $(6, 4) + (2, 2) = (8, 6)$. The two layers could have been one, so depth only adds expressive power when a non-linear function sits between layers.

The same homogeneous matrices describe the pose of a robot or a camera: a rotation $\mathbf{R}$ and a position $\mathbf{t}$ packed into $\begin{bmatrix}\mathbf{R} & \mathbf{t}\\ \mathbf{0}^\top & 1\end{bmatrix}$, with a chain of joints or frames handled by multiplying such matrices.

```check
question: 'Two fully connected layers $\mathbf{x} \mapsto \mathbf{W}_1\mathbf{x} + \mathbf{b}_1$ and $\mathbf{h} \mapsto \mathbf{W}_2\mathbf{h} + \mathbf{b}_2$ are applied one after the other with no activation function between them. What is the combined map?'
choices:
  - 'A single affine map, $\mathbf{x} \mapsto \mathbf{W}_2\mathbf{W}_1\mathbf{x} + (\mathbf{W}_2\mathbf{b}_1 + \mathbf{b}_2)$'
  - 'A non-linear map, because there are two layers'
  - 'A linear map with no shift, because the biases cancel'
  - 'It depends on the number of neurons'
answer: 0
explanation: 'Composing affine maps gives an affine map, with linear part $\mathbf{W}_2\mathbf{W}_1$ and shift $\mathbf{W}_2\mathbf{b}_1 + \mathbf{b}_2$. Biases do not cancel in general, and the number of neurons does not make a stack of affine maps non-linear.'
```
