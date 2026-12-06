---
slug: tensors-and-shapes
title: "Tensors, axes and shape reasoning"
summary: "Work with arrays of three or more axes, give each axis a meaning, track shapes through reshapes, transposes and reductions, and read and write Einstein summation expressions."
estimated_minutes: 20
prerequisites: [elementwise-and-outer-products]
problems: [matrix-transpose]
notation: [tensor-in-rbtd, tensor-entry, einsum]
---

A vector has one axis and a matrix has two. Real data rarely stops there: a mini-batch of images has four axes, a batch of sentences has three. A **tensor** is the general name for such an array, and most of the day-to-day work with deep-learning code is keeping track of what each axis means and what shape comes out.

## Order, axes and shape

The **order** of a tensor is its number of axes (frameworks call this `ndim`; some books call it the rank, which clashes with the matrix rank of Module 4, so this course says order). A scalar has order $0$, a vector order $1$, a matrix order $2$. The **shape** lists the length of each axis, and the total number of entries is the product of those lengths.

We write $\mathcal{T} \in \mathbb{R}^{B \times T \times D}$ for a tensor of order $3$, and $\mathcal{T}_{btd}$ for the entry with indices $b$, $t$ and $d$, one per axis. For instance:

- A batch of sentence representations has shape $(B, T, D)$: $B$ sentences, $T$ positions in each, $D$ numbers describing each position. Entry $\mathcal{T}_{btd}$ is feature $d$ of position $t$ of sentence $b$. With $B = 32$, $T = 128$ and $D = 768$ the tensor holds $32 \cdot 128 \cdot 768 = 3{,}145{,}728$ numbers.
- A batch of images has shape $(B, H, W, C)$ in one common convention (batch, height, width, channels), and $(B, C, H, W)$ in another. Shape alone cannot tell you which; the documentation of the library does, and silently swapping them is a real source of bugs.

The point of naming axes is that every operation should be explained in terms of them. "Multiply by a weight matrix" really means "mix the feature axis"; "average over positions" means "collapse the sequence axis".

```check
question: 'A tensor has shape $(16, 3, 32, 32)$. How many entries does it have?'
answer: "49152"
accept: ["49,152", "49 152"]
explanation: 'Multiply the axis lengths: $16 \cdot 3 \cdot 32 \cdot 32 = 16 \cdot 3 \cdot 1024 = 49152$. Its order is $4$, the number of axes.'
```

## Reshape versus permute

Two different operations change the shape, and they must not be confused.

**Reshape** regroups the same entries into a new shape. Entries are read in a fixed order, last axis changing fastest ("row-major" order), and refilled in that order. The total count must stay the same.

$$\begin{bmatrix} 1 & 2 & 3 \\ 4 & 5 & 6 \end{bmatrix} \xrightarrow{\text{reshape to } (3, 2)} \begin{bmatrix} 1 & 2 \\ 3 & 4 \\ 5 & 6 \end{bmatrix}$$

**Permute** (a generalised transpose) reorders the axes, so that the entry formerly at $(i, j)$ sits at $(j, i)$:

$$\begin{bmatrix} 1 & 2 & 3 \\ 4 & 5 & 6 \end{bmatrix} \xrightarrow{\text{transpose}} \begin{bmatrix} 1 & 4 \\ 2 & 5 \\ 3 & 6 \end{bmatrix}$$

Both results have shape $(3, 2)$, but they hold different arrangements. A reshape never changes which entries are neighbours in memory order; a permute does. If you want to split the feature axis of a $(B, T, D)$ tensor into $h$ attention heads of size $D/h$, you reshape to $(B, T, h, D/h)$ and then permute to $(B, h, T, D/h)$ so the heads sit next to the batch axis. Doing a reshape where a permute was needed gives a tensor with the right shape and scrambled contents, and no error message.

A shape can also include a $-1$ in code (`reshape(B, -1)`), meaning "work this length out from the rest": flattening each image of a batch to a vector is `reshape(B, -1)`.

```check
question: 'Reshaping $\begin{bmatrix} 1 & 2 & 3 \\ 4 & 5 & 6 \end{bmatrix}$ to shape $(3, 2)$ gives a matrix whose first row is...'
choices:
  - '$[1, 2]$'
  - '$[1, 4]$'
  - '$[1, 3]$'
  - '$[2, 5]$'
answer: 0
explanation: 'A reshape reads the entries in order, $1, 2, 3, 4, 5, 6$, and refills two at a time, so the first row is $[1, 2]$. The first row $[1, 4]$ is what a transpose would give. The other choices do not correspond to either operation.'
```

### Memory layout

Underneath, an array is one flat block of numbers, and the shape is a way of reading it. In row-major layout the last axis is contiguous. A **stride** per axis says how far to jump in the block to move one step along it. Transposing swaps strides without moving data, so `A.T` costs nothing. A later reshape of that transposed view cannot always be expressed with strides and then triggers a copy; knowing this explains why code sometimes becomes surprisingly slow or asks you to call a "make contiguous" function.

## Reductions along an axis

A **reduction** (sum, mean, max, and so on) collapses one or more axes. Name the axis you remove, and that axis disappears from the shape:

$$\mathbf{X} = \begin{bmatrix} 1 & 2 & 3 \\ 4 & 5 & 6 \end{bmatrix} \quad \Rightarrow \quad \text{sum over axis } 0 = [5, 7, 9] \quad \text{sum over axis } 1 = [6, 15]$$

For shape $(2, 3)$, removing axis $0$ leaves $(3)$ and removing axis $1$ leaves $(2)$. Summing over axis $0$ adds the rows (one number per column); summing over axis $1$ adds along each row. For a $(B, T, D)$ tensor, the mean over the position axis has shape $(B, D)$: one summary vector per sentence. Many libraries can keep the removed axis with length $1$ (the keepdims option), turning $(2, 3)$ into $(2, 1)$, which is useful for the next lesson.

```check
question: 'A tensor of shape $(B, T, D)$ is summed over its last axis. What shape results?'
choices:
  - '$(B, T, D)$'
  - '$(B, T)$'
  - '$(B, D)$'
  - '$(T, D)$'
answer: 1
explanation: 'The summed axis, $D$, disappears. The other two axes keep their lengths, giving $(B, T)$: one number per position of each sentence.'
```

## Matrix products on more than two axes

A matrix product acts on the last two axes and treats everything before them as a batch. A linear layer applied to a $(B, T, D)$ tensor with a $(D, H)$ weight matrix gives $(B, T, H)$: the same matrix mixes the features at every position of every sentence. Batched products, such as the $(B, T, D)$ by $(B, D, T)$ product that scores every pair of positions in attention and gives $(B, T, T)$, pair up the batch entries and multiply them separately.

## Einstein summation

Writing every such product with $\sum$ signs and indices gets tiring. **Einstein summation** drops the sign: an index that appears in the inputs but not in the result is summed over. NumPy's `einsum` takes this literally, with one letter per axis:

| Expression | Operation | Math |
|---|---|---|
| `ij->ji` | transpose | $A_{ij} \mapsto A_{ji}$ |
| `ij->i` | sum along rows | $\sum_j A_{ij}$ |
| `i,i->` | dot product | $\sum_i u_i v_i$ |
| `i,j->ij` | outer product | $u_i v_j$ |
| `ij,j->i` | matrix-vector product | $\sum_j A_{ij} x_j$ |
| `ij,jk->ik` | matrix product | $\sum_j A_{ij} B_{jk}$ |
| `bij,bjk->bik` | batched matrix product | $\sum_j A_{bij} B_{bjk}$ |

Read each expression as: the letters before the arrow name the axes of each input, the letters after name the axes of the output, and every letter missing from the output is summed. The batch letter `b` appears on both sides, so it is kept and the product is done once per $b$. The linked practice problem exercises the transpose and the difference between a reshape and a transpose.

### Worked example

Take `ij,j->i` with $\mathbf{A} = \begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}$ and $\mathbf{x} = (5, 6)$. The letter $j$ is missing from the output, so it is summed: output entry $i$ is $\sum_j A_{ij} x_j$. That gives $1 \cdot 5 + 2 \cdot 6 = 17$ and $3 \cdot 5 + 4 \cdot 6 = 39$, the matrix-vector product $(17, 39)$.

```check
question: 'What does `np.einsum("ij->i", A)` compute for a matrix `A`?'
choices:
  - 'The sum of each row, giving one number per row'
  - 'The sum of each column, giving one number per column'
  - 'The transpose of `A`'
  - 'The sum of all entries'
answer: 0
explanation: 'The letter $j$ appears in the input but not in the output, so it is summed, while $i$ is kept. That adds up the entries of every row. Column sums would be `ij->j`, the transpose is `ij->ji`, and the grand total is `ij->`.'
```

Einstein notation also lets you write things that have no single matrix operator. The attention scores of the previous section are `bqd,bkd->bqk`: for each batch entry $b$, multiply query $q$ and key $k$ along the shared feature letter $d$, without writing the transpose explicitly. Shape bookkeeping is then visible in the string itself.

```python
import numpy as np

X = np.array([[1, 2, 3], [4, 5, 6]])
print(X.reshape(3, 2))                # [[1 2] [3 4] [5 6]]
print(X.T)                            # [[1 4] [2 5] [3 6]]
print(X.sum(axis=0), X.sum(axis=1))   # [5 7 9] [ 6 15]

A = np.random.rand(4, 2, 3)
B = np.random.rand(4, 3, 5)
print(np.einsum("bij,bjk->bik", A, B).shape)   # (4, 2, 5)
```
