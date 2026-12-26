---
slug: gram-schmidt-and-qr
title: "Gram-Schmidt and the QR factorisation"
summary: "Turn any basis into an orthonormal one with the Gram-Schmidt process, record the result as A = QR, and see why numerical libraries prefer modified Gram-Schmidt or Householder reflections."
estimated_minutes: 25
prerequisites: [orthogonal-projection]
notation: [qr-factorisation, orthogonal-matrix, projection-onto-subspace]
---

Orthonormal bases make everything easier, but the bases we meet in practice, such as the columns of a data matrix, are not orthonormal. The Gram-Schmidt process converts any independent set into an orthonormal one spanning the same spaces. Its bookkeeping is the QR factorisation, one of the workhorses of numerical linear algebra.

## The idea: straighten one vector at a time

Given independent vectors $\mathbf{a}_1, \dots, \mathbf{a}_k$, build orthonormal vectors $\mathbf{q}_1, \dots, \mathbf{q}_k$ one after another:

1. Start with $\mathbf{q}_1 = \mathbf{a}_1 / \|\mathbf{a}_1\|$.
2. For each next vector $\mathbf{a}_j$, remove its components along the $\mathbf{q}$'s already built. What is left is orthogonal to all of them, because it is the residual of a projection onto their span:

   $$\mathbf{v}_j = \mathbf{a}_j - (\mathbf{q}_1 \cdot \mathbf{a}_j)\,\mathbf{q}_1 - \cdots - (\mathbf{q}_{j-1} \cdot \mathbf{a}_j)\,\mathbf{q}_{j-1}.$$

3. Normalise: $\mathbf{q}_j = \mathbf{v}_j / \|\mathbf{v}_j\|$.

At every stage $\operatorname{span}\{\mathbf{q}_1, \dots, \mathbf{q}_j\} = \operatorname{span}\{\mathbf{a}_1, \dots, \mathbf{a}_j\}$, since each $\mathbf{q}_j$ is a combination of $\mathbf{a}_1, \dots, \mathbf{a}_j$ and vice versa. The subtracted terms are projections, which is why the previous lesson came first. Note that $\mathbf{v}_j$ cannot be zero when the $\mathbf{a}$'s are independent: $\mathbf{v}_j = \mathbf{0}$ would mean $\mathbf{a}_j$ lies in the span of the earlier vectors.

### Worked example

Take the columns $\mathbf{a}_1 = (1, 2, 2)$, $\mathbf{a}_2 = (1, 3, 4)$ and $\mathbf{a}_3 = (2, 1, 4)$.

**Step 1.** $\|\mathbf{a}_1\| = \sqrt{1 + 4 + 4} = 3$, so $\mathbf{q}_1 = \tfrac13(1, 2, 2)$.

**Step 2.** The coefficient is $\mathbf{q}_1 \cdot \mathbf{a}_2 = \tfrac13(1 + 6 + 8) = 5$. Then

$$\mathbf{v}_2 = \mathbf{a}_2 - 5\mathbf{q}_1 = \left(1 - \tfrac53,\ 3 - \tfrac{10}{3},\ 4 - \tfrac{10}{3}\right) = \tfrac13(-2, -1, 2).$$

Its length is $\tfrac13\sqrt{4 + 1 + 4} = 1$, so $\mathbf{q}_2 = \tfrac13(-2, -1, 2)$.

**Step 3.** The coefficients are $\mathbf{q}_1 \cdot \mathbf{a}_3 = \tfrac13(2 + 2 + 8) = 4$ and $\mathbf{q}_2 \cdot \mathbf{a}_3 = \tfrac13(-4 - 1 + 8) = 1$. Then

$$\mathbf{v}_3 = \mathbf{a}_3 - 4\mathbf{q}_1 - 1\mathbf{q}_2.$$

Componentwise, $2 - \tfrac43 + \tfrac23 = \tfrac43$, $1 - \tfrac83 + \tfrac13 = -\tfrac43$ and $4 - \tfrac83 - \tfrac23 = \tfrac23$. So $\mathbf{v}_3 = \tfrac13(4, -4, 2)$, with length $\tfrac13\sqrt{16 + 16 + 4} = 2$, and $\mathbf{q}_3 = \tfrac13(2, -2, 1)$.

A quick check that the result is orthonormal: $\mathbf{q}_1 \cdot \mathbf{q}_3 = \tfrac19(2 - 4 + 2) = 0$ and $\mathbf{q}_2 \cdot \mathbf{q}_3 = \tfrac19(-4 + 2 + 2) = 0$.

## Dependent columns

If a vector lies in the span of the earlier ones, $\mathbf{v}_j$ comes out as $\mathbf{0}$ and cannot be normalised. For a data matrix this is informative rather than fatal: **skip** that column and continue. Suppose a fourth column were $\mathbf{a}_4 = \mathbf{a}_1 + \mathbf{a}_2 = (2, 5, 6)$. Its coefficients on $\mathbf{q}_1$, $\mathbf{q}_2$ and $\mathbf{q}_3$ would be $\tfrac13(2 + 10 + 12) = 8$, $\tfrac13(-4 - 5 + 12) = 1$ and $\tfrac13(4 - 10 + 6) = 0$, and subtracting $8\mathbf{q}_1 + \mathbf{q}_2$ leaves exactly $\mathbf{0}$. The number of non-zero $\mathbf{v}_j$ equals the rank of the matrix. (In floating point "exactly zero" becomes "smaller than a tolerance".)

## The QR factorisation

Rearrange each step as $\mathbf{a}_j = (\mathbf{q}_1 \cdot \mathbf{a}_j)\mathbf{q}_1 + \cdots + (\mathbf{q}_{j-1} \cdot \mathbf{a}_j)\mathbf{q}_{j-1} + \|\mathbf{v}_j\|\,\mathbf{q}_j$. Collect the coefficients $r_{ij} = \mathbf{q}_i \cdot \mathbf{a}_j$ for $i < j$ and $r_{jj} = \|\mathbf{v}_j\|$ into a matrix, and the equations for all columns read at once as

$$\mathbf{A} = \mathbf{Q}\mathbf{R},$$

where $\mathbf{Q}$ has orthonormal columns $\mathbf{q}_j$ and $\mathbf{R}$ is **upper triangular** (zero below the diagonal), because $\mathbf{a}_j$ only involves $\mathbf{q}_1, \dots, \mathbf{q}_j$. The diagonal entries $r_{jj}$ are positive. For the example,

$$\underbrace{\begin{pmatrix} 1 & 1 & 2 \\ 2 & 3 & 1 \\ 2 & 4 & 4 \end{pmatrix}}_{\mathbf{A}} = \underbrace{\frac13\begin{pmatrix} 1 & -2 & 2 \\ 2 & -1 & -2 \\ 2 & 2 & 1 \end{pmatrix}}_{\mathbf{Q}} \underbrace{\begin{pmatrix} 3 & 5 & 4 \\ 0 & 1 & 1 \\ 0 & 0 & 2 \end{pmatrix}}_{\mathbf{R}}$$

Look at the entries of $\mathbf{R}$: they are the numbers $3, 5, 1, 4, 1, 2$ that appeared in the steps above. The first column of the product is $3\mathbf{q}_1 = \mathbf{a}_1$; the third is $4\mathbf{q}_1 + \mathbf{q}_2 + 2\mathbf{q}_3 = \mathbf{a}_3$.

This is the **reduced** QR for a tall $m \times n$ matrix with independent columns: $\mathbf{Q}$ is $m \times n$ and $\mathbf{R}$ is $n \times n$. A **full** QR completes $\mathbf{Q}$ to a square orthogonal matrix and pads $\mathbf{R}$ with rows of zeros. Compare with the LU factorisation: both split a matrix into a pair of simple factors. LU uses elimination and triangular factors; QR uses an orthogonal $\mathbf{Q}$, which does not amplify rounding errors. Libraries expose it as `numpy.linalg.qr`, which may return $\mathbf{Q}$ and $\mathbf{R}$ with some columns and rows negated: the factorisation is unique only up to the signs of the diagonal of $\mathbf{R}$.

Two uses of QR are worth noting. First, for a square invertible $\mathbf{A}$, the equation $\mathbf{A}\mathbf{x} = \mathbf{b}$ becomes $\mathbf{R}\mathbf{x} = \mathbf{Q}^\top\mathbf{b}$, which is solved by back substitution without any elimination. For a tall $\mathbf{A}$ the same triangular system gives the least-squares solution (next lesson). Second, the projection onto $\operatorname{col}(\mathbf{A})$ is simply $\mathbf{Q}\mathbf{Q}^\top$.

```check
question: 'Applying Gram-Schmidt to $\mathbf{a}_1 = (3, 4)$ and $\mathbf{a}_2 = (1, 7)$ gives $\mathbf{q}_1 = (0.6, 0.8)$. What is the entry $r_{12}$ of $\mathbf{R}$?'
choices:
  - '$6.2$'
  - '$5$'
  - '$7$'
  - '$3.4$'
answer: 0
explanation: 'The entry is $r_{12} = \mathbf{q}_1 \cdot \mathbf{a}_2 = 0.6 \cdot 1 + 0.8 \cdot 7 = 6.2$. The value $5$ is $r_{11} = \|\mathbf{a}_1\|$. The value $3.4$ is $r_{22}$, the length of what is left of $\mathbf{a}_2$ after subtracting its $\mathbf{q}_1$ part ($\sqrt{1 + 49 - 6.2^2} = \sqrt{11.56} = 3.4$), not $r_{12}$. And $7$ is just the second entry of $\mathbf{a}_2$.'
```

```check
question: 'In a QR factorisation of a matrix with independent columns, which statement is true?'
choices:
  - '$\mathbf{R}$ is upper triangular and $\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}$.'
  - '$\mathbf{Q}$ is upper triangular and $\mathbf{R}^\top\mathbf{R} = \mathbf{I}$.'
  - '$\mathbf{R}$ is orthogonal and $\mathbf{Q}$ is triangular.'
  - 'Both $\mathbf{Q}$ and $\mathbf{R}$ are orthogonal.'
answer: 0
explanation: '$\mathbf{Q}$ holds the orthonormal vectors, hence $\mathbf{Q}^\top\mathbf{Q} = \mathbf{I}$, while $\mathbf{R}$ holds the coefficients, which are triangular because column $j$ of $\mathbf{A}$ only needs the first $j$ of the $\mathbf{q}$ vectors. The example has $r_{11} = 3$, so $\mathbf{R}$ cannot be orthogonal.'
```

## Why the textbook algorithm is not what libraries run

In exact arithmetic the process above is correct. In floating point, the vectors $\mathbf{v}_j$ can be tiny differences of nearly equal numbers, and rounding errors then dominate. The orthogonality of $\mathbf{q}_j$ to the earlier vectors is only as good as the subtraction was, and the error compounds.

The version above is **classical** Gram-Schmidt: every coefficient $\mathbf{q}_i \cdot \mathbf{a}_j$ is computed from the original column $\mathbf{a}_j$. **Modified** Gram-Schmidt subtracts one component at a time and recomputes the next coefficient from the partly cleaned vector, $\mathbf{q}_i \cdot \mathbf{v}$. The two are identical in exact arithmetic, but the modified version keeps orthogonality far better.

A small demonstration: take the nearly parallel columns $(1, 2, 3, 4)$, $(1 + \varepsilon, 2, 3, 4)$ and $(1, 2 + \varepsilon, 3, 4)$ with $\varepsilon = 10^{-7}$. Running the three methods in double precision, the largest deviation of $\mathbf{Q}^\top\mathbf{Q}$ from $\mathbf{I}$ is about $0.49$ for classical Gram-Schmidt (it returns $\mathbf{q}_2 \cdot \mathbf{q}_3 \approx -0.49$ instead of $0$, so orthogonality is lost), about $9 \times 10^{-9}$ for modified Gram-Schmidt, and about $3 \times 10^{-16}$ for Householder QR (below).

**Householder reflections,** in outline: instead of building $\mathbf{Q}$ column by column, apply a sequence of reflections (orthogonal matrices with determinant $-1$) to $\mathbf{A}$. Each reflection is chosen to zero out everything below the diagonal in one column, leaving $\mathbf{R}$ after $n$ steps; the product of the reflections is $\mathbf{Q}$. Because each step is orthogonal, errors are not amplified, and this is the method behind `numpy.linalg.qr` and most other libraries.

```check
question: 'Why do numerical libraries avoid classical Gram-Schmidt on nearly dependent columns?'
choices:
  - 'It gives the wrong answer in exact arithmetic.'
  - 'Rounding errors can destroy the orthogonality of the computed $\mathbf{q}$ vectors, even though the method is correct in exact arithmetic.'
  - 'It requires the columns to be exactly orthogonal to begin with.'
  - 'It cannot produce an upper triangular $\mathbf{R}$.'
answer: 1
explanation: 'In exact arithmetic classical and modified Gram-Schmidt both work. With nearly parallel columns the subtractions cancel almost everything, the relative error of the leftover vector is large, and the computed vectors stop being orthogonal. The method needs independent columns, not orthogonal ones, and it does produce a triangular $\mathbf{R}$.'
```

## Where this shows up in ML

- **Solving least squares stably.** Fitting a linear model through the QR factorisation of the design matrix is more accurate than forming $\mathbf{X}^\top\mathbf{X}$. The next lesson explains why.
- **Orthogonal initialisation.** Take a square matrix of random Gaussian numbers, compute its QR factorisation and use $\mathbf{Q}$ as the initial weights (with the signs of the diagonal of $\mathbf{R}$ corrected, so that $\mathbf{Q}$ is uniformly distributed over orthogonal matrices).
- **Detecting redundancy.** A column that Gram-Schmidt reduces to (nearly) zero is a feature that is a combination of earlier ones, so QR with a tolerance reveals collinear features.

## Summary

- Gram-Schmidt subtracts from each vector its projection onto the earlier $\mathbf{q}$'s, then normalises. Spans are preserved at every stage.
- Dependent vectors produce $\mathbf{v}_j = \mathbf{0}$ and are skipped; the count of non-zero $\mathbf{v}_j$ is the rank.
- $\mathbf{A} = \mathbf{Q}\mathbf{R}$ with $\mathbf{Q}$ orthonormal columns and $\mathbf{R}$ upper triangular, $r_{ij} = \mathbf{q}_i \cdot \mathbf{a}_j$.
- Classical Gram-Schmidt can lose orthogonality in floating point. Modified Gram-Schmidt and Householder reflections are the stable choices.
