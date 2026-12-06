---
slug: dimension-and-rank
title: "How many independent directions: rank and nullity"
summary: "Compute the dimension of a subspace and the rank and nullity of a matrix, apply the rank-nullity theorem, and read rank as the number of independent directions a matrix can output."
estimated_minutes: 20
prerequisites: [basis-and-coordinates]
notation: [dimension, rank, nullity]
---

"How big is this subspace?" cannot be answered by counting points, since a line has as many points as a plane. Counting independent directions works. That count is the dimension, and for a matrix it becomes the rank, the single most useful number to know about it.

## Dimension

All bases of a given space have the same number of vectors. The reason, in outline: if $\mathbf{b}_1, \dots, \mathbf{b}_n$ span a space, no independent set in it can have more than $n$ vectors, which extends the pivot-counting idea from the independence lesson: write each vector of the larger set in terms of the $n$ spanning vectors, and the resulting matrix has more columns than rows, so it has a free column. Apply that in both directions to two bases and the sizes must agree.

That common size is the **dimension**, written $\dim V$. Examples:

- $\dim \mathbb{R}^n = n$, from the standard basis.
- A line through the origin has dimension $1$, a plane through the origin has dimension $2$, and $\{\mathbf{0}\}$ has dimension $0$ (its basis is the empty set).
- $\dim \mathcal{P}_n = n + 1$, with basis $1, x, \dots, x^n$.
- The $2 \times 2$ matrices have dimension $4$.
- The plane $x + y + z = 0$ has dimension $2$, as its basis in the previous lesson had two vectors.

Two useful rules: a subspace $W \le V$ has $\dim W \le \dim V$, and a set of $n$ independent vectors in an $n$-dimensional space is automatically a basis, with no need to check the spanning half separately.

## Rank and nullity

For an $m \times n$ matrix $\mathbf{A}$:

$$\operatorname{rank}(\mathbf{A}) = \dim \operatorname{col}(\mathbf{A}), \qquad \operatorname{nullity}(\mathbf{A}) = \dim \operatorname{null}(\mathbf{A})$$

The rank counts the independent directions among the outputs; it equals the number of pivots after elimination. The nullity counts the independent input directions that are lost; it equals the number of free variables. Since every column is either a pivot column or a free column,

$$\operatorname{rank}(\mathbf{A}) + \operatorname{nullity}(\mathbf{A}) = n \quad \text{(the number of columns)}$$

This is the **rank-nullity theorem**. It says each of the $n$ input directions is either kept, contributing to the output, or lost, contributing to the null space. Nothing is created and nothing is double counted.

### Worked example

Take the matrix from the column-space lesson,

$$\mathbf{A} = \begin{pmatrix} 1 & 2 & 0 & 1 \\ 0 & 0 & 1 & 2 \\ 1 & 2 & 1 & 3 \end{pmatrix}$$

Elimination left two pivots (columns 1 and 3) and two free columns (2 and 4). So $\operatorname{rank}(\mathbf{A}) = 2$ and $\operatorname{nullity}(\mathbf{A}) = 2$, and $2 + 2 = 4$, the number of columns. Notice that the rank is below $3$, the number of rows: the outputs fill only a plane in $\mathbb{R}^3$.

A smaller one: $\mathbf{B} = \begin{pmatrix} 1 & 2 \\ 3 & 6 \\ 2 & 4 \end{pmatrix}$. The second column is twice the first, so there is one pivot: rank $1$, nullity $1$, total $2$ columns. The null space is spanned by $(-2, 1)$.

```check
question: 'A $5 \times 3$ matrix has nullity $1$. What is its rank?'
choices:
  - '$4$'
  - '$3$'
  - '$2$'
  - '$1$'
answer: 2
explanation: 'The rank-nullity theorem counts columns: $\operatorname{rank} + \operatorname{nullity} = 3$. With nullity $1$ the rank is $2$. The number of rows, $5$, does not enter the equation, though it caps the rank from above.'
```

## Row rank equals column rank

Row operations do not change the row space, and the nonzero rows of the echelon form are independent, so the number of independent rows equals the number of pivots. The number of independent columns also equals the number of pivots. Hence

$$\operatorname{rank}(\mathbf{A}) = \operatorname{rank}(\mathbf{A}^\top)$$

You may count independent rows or independent columns, whichever is easier. Consequently $\operatorname{rank}(\mathbf{A}) \le \min(m, n)$.

A matrix whose rank reaches $\min(m, n)$ is **full rank**; one below it is **rank deficient**. A square $n \times n$ matrix is full rank exactly when it is invertible. Wide matrices ($n > m$) can never have a trivial null space, since nullity is at least $n - m$.

## Rank of products

Applying $\mathbf{B}$ then $\mathbf{A}$ cannot create new independent directions. The outputs of $\mathbf{A}\mathbf{B}$ lie in the column space of $\mathbf{A}$, and $\mathbf{B}$ cannot send more independent directions through than it has:

$$\operatorname{rank}(\mathbf{A}\mathbf{B}) \le \min(\operatorname{rank}\mathbf{A},\, \operatorname{rank}\mathbf{B})$$

An extreme case is the outer product. For $\mathbf{u} \in \mathbb{R}^m$ and $\mathbf{v} \in \mathbb{R}^n$ (both nonzero), the $m \times n$ matrix $\mathbf{u}\mathbf{v}^\top$ has every column equal to a multiple of $\mathbf{u}$, so its rank is $1$. For $\mathbf{u} = (1, 2)$ and $\mathbf{v} = (3, 1)$:

$$\mathbf{u}\mathbf{v}^\top = \begin{pmatrix} 3 & 1 \\ 6 & 2 \end{pmatrix}$$

and the second row is twice the first.

```check
question: 'Which statement about rank is always true for matrices $\mathbf{A}$ ($m \times k$) and $\mathbf{B}$ ($k \times n$)?'
choices:
  - '$\operatorname{rank}(\mathbf{A}\mathbf{B}) = \operatorname{rank}(\mathbf{A}) + \operatorname{rank}(\mathbf{B})$'
  - '$\operatorname{rank}(\mathbf{A}\mathbf{B}) \le \operatorname{rank}(\mathbf{A})$'
  - '$\operatorname{rank}(\mathbf{A}\mathbf{B}) \ge \operatorname{rank}(\mathbf{B})$'
  - '$\operatorname{rank}(\mathbf{A}\mathbf{B}) = \min(m, n)$'
answer: 1
explanation: 'Every output of $\mathbf{A}\mathbf{B}$ is an output of $\mathbf{A}$, so the column space of the product sits inside that of $\mathbf{A}$ and the rank cannot exceed it. The others fail. For the sum, take $\mathbf{A} = \mathbf{B} = \mathbf{I}_n$: the product has rank $n$, not $2n$. For "at least $\operatorname{rank}(\mathbf{B})$" and for $\min(m, n)$, take $\mathbf{A} = \mathbf{0}$ and $\mathbf{B} = \mathbf{I}$: the product is the zero matrix, with rank $0$.'
```

## Low rank and ML

Rank deficiency is not only a defect; it is also a tool.

- **Low-rank factorisation.** A rank-$r$ matrix of size $m \times n$ can be written as $\mathbf{U}\mathbf{V}^\top$ with $\mathbf{U}$ of size $m \times r$ and $\mathbf{V}$ of size $n \times r$. That needs $r(m + n)$ numbers instead of $mn$. For $m = n = 1000$ and $r = 8$ it is $16{,}000$ instead of $1{,}000{,}000$. Fine-tuning methods that train only such a low-rank update to a weight matrix rely on this saving, as do recommender systems that factor a ratings matrix.
- **Bottlenecks.** A layer from $\mathbb{R}^{512}$ to $\mathbb{R}^{64}$ has rank at most $64$, whatever its weights.
- **Collinear features.** A design matrix $\mathbf{X}$ with fewer independent columns than features has rank below its width, so weights are not unique.
- **Numerical rank.** In floating point, a tiny but nonzero pivot is usually noise. Software such as `numpy.linalg.matrix_rank` counts only the quantities called singular values (module 7) that exceed a tolerance, so "rank" in code means "number of directions the matrix uses beyond rounding error".

```python
import numpy as np

A = np.array([[1, 2, 0, 1], [0, 0, 1, 2], [1, 2, 1, 3]], dtype=float)
rank = np.linalg.matrix_rank(A)
print(rank, A.shape[1] - rank)  # 2 2  -> rank and nullity
```

## Summary

- The dimension of a space is the size of any basis of it.
- $\operatorname{rank}(\mathbf{A})$ is the dimension of the column space, the number of pivots, and also the number of independent rows. The nullity is the number of free variables.
- Rank-nullity: $\operatorname{rank} + \operatorname{nullity} = n$, the number of columns.
- A product cannot have more rank than either factor. Low rank means few directions, which is both a limitation and a way to compress.
