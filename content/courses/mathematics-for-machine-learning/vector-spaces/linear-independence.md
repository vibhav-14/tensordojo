---
slug: linear-independence
title: "Redundancy among vectors"
summary: "Test a set of vectors for linear independence, find the redundant ones, and see why dependence means non-unique weights and collinear features in regression."
estimated_minutes: 20
prerequisites: [span]
notation: [trivial-combination-test, span-of-vectors]
---

The previous lesson ended with a warning: adding a vector to a set does not enlarge the span if that vector was already reachable. This lesson makes the warning precise. A set of vectors is **linearly independent** when none of them is redundant, and **linearly dependent** when at least one is.

## The definition

Take vectors $\mathbf{v}_1, \dots, \mathbf{v}_k$. There is always one cheap combination that gives the zero vector: set every weight to $0$. Call it the trivial combination. The set is **linearly independent** if that is the *only* one:

$$c_1\mathbf{v}_1 + \cdots + c_k\mathbf{v}_k = \mathbf{0} \;\Longrightarrow\; c_1 = \cdots = c_k = 0$$

If some other choice of weights, with at least one nonzero, also gives $\mathbf{0}$, the set is **linearly dependent**, and that choice is called a **dependence relation**.

Why is this the same as "no vector is redundant"? Suppose a relation exists with $c_j \ne 0$. Move every other term to the right and divide by $c_j$:

$$\mathbf{v}_j = -\frac{1}{c_j}\sum_{i \ne j} c_i\mathbf{v}_i$$

so $\mathbf{v}_j$ is a combination of the others. Remove it and the span does not change. Conversely, if $\mathbf{v}_j$ is a combination of the others, rearranging gives a relation in which $\mathbf{v}_j$ has coefficient $1$. The two views are interchangeable.

### Small cases

- A single vector $\mathbf{v}$ is independent exactly when $\mathbf{v} \ne \mathbf{0}$. (If $\mathbf{v} = \mathbf{0}$ then $1 \cdot \mathbf{v} = \mathbf{0}$ is a nontrivial relation.)
- Two vectors are dependent exactly when one is a multiple of the other, that is, when they lie on a common line. $(1, 2)$ and $(2, 4)$ satisfy $2(1, 2) - 1\,(2, 4) = \mathbf{0}$.
- Any set containing $\mathbf{0}$ is dependent.

```check
question: 'Which pair of vectors in $\mathbb{R}^2$ is linearly dependent?'
choices:
  - '$(1, 0)$ and $(0, 1)$'
  - '$(1, 2)$ and $(2, 1)$'
  - '$(3, -6)$ and $(-1, 2)$'
  - '$(1, 1)$ and $(1, -1)$'
answer: 2
explanation: '$(3, -6) = -3\,(-1, 2)$, so the two lie on one line and $1 \cdot (3, -6) + 3\,(-1, 2) = \mathbf{0}$ is a nontrivial relation. In each other pair neither vector is a multiple of the other, so the pair is independent.'
```

## Testing by elimination

For more than two vectors you cannot just eyeball it. Put the vectors in the columns of a matrix $\mathbf{A}$. A combination of the columns is $\mathbf{A}\mathbf{c}$, so the test becomes: does $\mathbf{A}\mathbf{c} = \mathbf{0}$ have only the solution $\mathbf{c} = \mathbf{0}$? Eliminate and look at the columns.

- If **every column has a pivot**, no variable is free, the only solution is $\mathbf{0}$, and the vectors are independent.
- If some column has **no pivot**, its variable is free. Setting it to $1$ yields a nonzero solution, and the vectors are dependent.

### Worked example: a dependent triple

Let $\mathbf{v}_1 = (1, 2, 3)$, $\mathbf{v}_2 = (2, 1, 0)$ and $\mathbf{v}_3 = (4, 5, 6)$. The matrix with these as columns is

$$\mathbf{A} = \begin{pmatrix} 1 & 2 & 4 \\ 2 & 1 & 5 \\ 3 & 0 & 6 \end{pmatrix}$$

Subtract $2\times$ row 1 from row 2, and $3\times$ row 1 from row 3:

$$\begin{pmatrix} 1 & 2 & 4 \\ 0 & -3 & -3 \\ 0 & -6 & -6 \end{pmatrix}$$

Subtract $2\times$ row 2 from row 3, and the last row becomes all zeros. Only two pivots, in columns 1 and 2, so column 3 is free. Set $c_3 = 1$. Row 2 gives $-3c_2 - 3 = 0$, so $c_2 = -1$. Row 1 gives $c_1 + 2(-1) + 4 = 0$, so $c_1 = -2$. The relation is

$$-2\mathbf{v}_1 - \mathbf{v}_2 + \mathbf{v}_3 = \mathbf{0}$$

Check it entry by entry: $-2(1) - 2 + 4 = 0$, $-2(2) - 1 + 5 = 0$, $-2(3) - 0 + 6 = 0$. Rearranged, $\mathbf{v}_3 = 2\mathbf{v}_1 + \mathbf{v}_2$: the third vector adds nothing the first two do not already provide.

### Worked example: an independent triple

Take $(1, 0, 1)$, $(0, 1, 1)$, $(1, 1, 0)$. Writing them as columns, subtract row 1 from row 3, then subtract row 2 from the new row 3:

$$\begin{pmatrix} 1 & 0 & 1 \\ 0 & 1 & 1 \\ 0 & 0 & -2 \end{pmatrix}$$

Every column has a pivot, so $\mathbf{A}\mathbf{c} = \mathbf{0}$ forces $c_3 = 0$, then $c_2 = 0$, then $c_1 = 0$. The three vectors are independent.

```check
question: 'The vectors $(1, 1, 0)$, $(0, 1, 1)$ and $(1, 2, 1)$ are placed as columns of a matrix. What does elimination show?'
choices:
  - 'Three pivots, so they are independent'
  - 'Two pivots, so they are dependent, because $(1, 2, 1)$ is the sum of the first two'
  - 'Two pivots, so they are independent'
  - 'Three pivots, so they are dependent'
answer: 1
explanation: '$(1, 1, 0) + (0, 1, 1) = (1, 2, 1)$, so the third column is a combination of the first two and has no pivot. A missing pivot means dependence; three pivots would mean independence.'
```

## How many can there be?

In $\mathbb{R}^n$ an independent set has **at most $n$ vectors**. To see why for $k > n$: the matrix has $n$ rows, hence at most $n$ pivots, so with $k > n$ columns some column has no pivot and there is a free variable. Concretely, any three vectors in $\mathbb{R}^2$ are dependent, and any four in $\mathbb{R}^3$ are too.

Independence also gives **unique representation**. If $\mathbf{b}$ is in the span and $\mathbf{b} = \sum a_i\mathbf{v}_i = \sum a'_i\mathbf{v}_i$, subtracting gives $\sum (a_i - a'_i)\mathbf{v}_i = \mathbf{0}$, so independence forces $a_i = a'_i$ for every $i$. With dependent vectors the same target has infinitely many weightings. In the triple above, $\mathbf{v}_3$ can be reached directly, as $0\mathbf{v}_1 + 0\mathbf{v}_2 + 1\mathbf{v}_3$, or as $2\mathbf{v}_1 + \mathbf{v}_2$.

## Where this shows up in ML

Think of a design matrix $\mathbf{X}$ whose columns are features. If those columns are dependent, the weights of a linear model are not uniquely determined: you can move weight between redundant features without changing a single prediction. This is **multicollinearity**.

Two common ways to create it by accident:

- **Duplicate units.** Including height in centimetres and height in inches: one column is $2.54$ times the other.
- **The dummy-variable trap.** One-hot encode a category with three values, so that every row has exactly one $1$ among three columns. The three columns add up to a column of ones. If the model also has a bias column of ones, that is a dependence relation among the columns.

The normal equations $\mathbf{X}^\top\mathbf{X}\mathbf{w} = \mathbf{X}^\top\mathbf{y}$ then have infinitely many solutions, and a solver may fail or return large, unstable weights. Remedies are to drop a redundant column or to add a regulariser, which picks one answer out of the many. Near-dependence is nearly as bad: if one feature is almost a combination of the others, the weights become sensitive to tiny changes in the data.

```check
question: 'A dataset has columns $x_1$, $x_2$ and $x_3 = 2x_1 - x_2$ for every row. Are the three columns linearly independent?'
choices:
  - 'Yes, because they are three different features'
  - 'Yes, because the data have more rows than columns'
  - 'No, because $2x_1 - x_2 - x_3 = \mathbf{0}$ is a nontrivial relation'
  - 'It cannot be decided without the data'
answer: 2
explanation: 'The relation holds for every row, so the coefficients $(2, -1, -1)$ give the zero column. Not all of them are zero, so the columns are dependent regardless of the particular numbers. Having many rows does not help: dependence is a property of the columns.'
```

## Summary

- Vectors are independent when only the trivial combination gives $\mathbf{0}$, equivalently when none is a combination of the others.
- To test, put them in a matrix and eliminate: a column without a pivot means dependence, and its free variable yields the relation.
- An independent set in $\mathbb{R}^n$ has at most $n$ vectors, and independence makes weights unique.
- Dependent feature columns make regression weights non-unique.
