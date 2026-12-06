---
slug: gaussian-elimination
title: "Gaussian elimination step by step"
summary: "Reduce a system to a staircase with three safe row operations, spot pivots and free variables, solve by back-substitution and see why solvers swap rows."
estimated_minutes: 25
prerequisites: [linear-systems-geometry]
notation: [row-replacement, row-swap, rref]
---

Guessing at the crossing point of lines works for two unknowns and fails for two thousand. **Gaussian elimination** is the systematic method: transform the system, step by step, into one so simple that the answer can be read off, without changing the answer. Numerical libraries run an elaborate version of it whenever you ask them to solve $\mathbf{A}\mathbf{x} = \mathbf{b}$.

## Three moves that never change the solutions

Work on the augmented matrix $[\mathbf{A} \mid \mathbf{b}]$, where each row is one equation. There are three **elementary row operations**:

1. **Replacement**: $R_i \leftarrow R_i - c R_j$. Subtract a multiple of one equation from another.
2. **Swap**: $R_i \leftrightarrow R_j$. Reorder two equations.
3. **Scaling**: $R_i \leftarrow c R_i$ with $c \neq 0$. Multiply an equation by a non-zero number.

Each move can be undone by another move of the same kind: add the multiple back, swap again, divide by $c$. So the new system has exactly the same solutions as the old one. This is why the method is safe. Multiplying a row by $0$ is not allowed. It cannot be undone and it throws an equation away.

## The goal: a staircase

Elimination aims for **row echelon form**. Every non-zero row starts with more zeros than the row above it, and the first non-zero entry of each row, its **pivot**, sits to the right of the pivot above. Rows of all zeros go to the bottom.

$$\begin{bmatrix}\boxed{2} & 1 & -1\\ 0 & \boxed{1} & 3\\ 0 & 0 & \boxed{-7}\end{bmatrix}$$

The boxed entries are the pivots. The method: take the first column, choose a pivot in it, and use replacements to create zeros below the pivot. Then repeat on the rows below, working on the next column.

### Worked example

Solve

$$\begin{aligned} 2x + y - z &= 3\\ 4x + 3y + z &= 11\\ -2x + 2y + 3z &= 5 \end{aligned} \qquad\text{that is}\qquad \left[\begin{array}{ccc|c}2 & 1 & -1 & 3\\ 4 & 3 & 1 & 11\\ -2 & 2 & 3 & 5\end{array}\right]$$

**Column 1.** The pivot is the $2$. To clear the $4$ below it, subtract $2$ times row 1 from row 2: $R_2 \leftarrow R_2 - 2R_1$ gives $(0, 1, 3 \mid 5)$. To clear the $-2$, use $R_3 \leftarrow R_3 + R_1$ (that is, subtract $-1$ times row 1), giving $(0, 3, 2 \mid 8)$.

$$\left[\begin{array}{ccc|c}2 & 1 & -1 & 3\\ 0 & 1 & 3 & 5\\ 0 & 3 & 2 & 8\end{array}\right]$$

**Column 2.** The pivot is the $1$ in row 2. Clear the $3$ below it with $R_3 \leftarrow R_3 - 3R_2$, which gives $(0, 0, -7 \mid -7)$.

$$\left[\begin{array}{ccc|c}2 & 1 & -1 & 3\\ 0 & 1 & 3 & 5\\ 0 & 0 & -7 & -7\end{array}\right]$$

**Back-substitution.** Read the equations from the bottom up. The last row says $-7z = -7$, so $z = 1$. The middle row says $y + 3z = 5$, so $y = 2$. The top row says $2x + y - z = 3$, so $2x = 3 - 2 + 1 = 2$ and $x = 1$. The solution is $(1, 2, 1)$. Substituting into the third original equation confirms it: $-2 + 4 + 3 = 5$.

```check
question: 'Apply $R_2 \leftarrow R_2 - 2R_1$ to the augmented matrix with rows $R_1 = (1, 3 \mid 4)$ and $R_2 = (2, 5 \mid 9)$. What is the new $R_2$?'
choices:
  - '$(0, -1 \mid 1)$'
  - '$(0, 1 \mid 1)$'
  - '$(1, 2 \mid 5)$'
  - '$(4, 11 \mid 17)$'
answer: 0
explanation: 'Subtract $2R_1 = (2, 6 \mid 8)$ from $(2, 5 \mid 9)$ entry by entry: $(0, -1 \mid 1)$. The second choice gets the sign of $5 - 6$ wrong, and the last adds $2R_1 = (2, 6 \mid 8)$ instead of subtracting it, giving $(4, 11 \mid 17)$.'
```

## Reduced row echelon form

You can keep going after the staircase. Scale each pivot row so its pivot becomes $1$, then use replacements to clear the entries **above** each pivot as well. The result is the **reduced row echelon form**, written $\operatorname{rref}(\mathbf{A})$. In the example, scale row 3 by $-1/7$ to get $(0, 0, 1 \mid 1)$, then clear above it ($R_2 \leftarrow R_2 - 3R_3$, $R_1 \leftarrow R_1 + R_3$), then clear above the second pivot ($R_1 \leftarrow R_1 - R_2$) and scale row 1 by $1/2$:

$$\left[\begin{array}{ccc|c}1 & 0 & 0 & 1\\ 0 & 1 & 0 & 2\\ 0 & 0 & 1 & 1\end{array}\right]$$

The answer is simply the last column. A useful fact: every matrix has exactly one reduced row echelon form, however you got there. Reduced form costs roughly 50% more operations, so solvers usually stop at the staircase and back-substitute, but reduced form is the right tool for reading structure (it is used again in the next lesson).

## A worked example with a row swap

Solve

$$\begin{aligned} 2y + z &= 5\\ x + y + z &= 6\\ 2x + y - z &= 2 \end{aligned} \qquad\text{that is}\qquad \left[\begin{array}{ccc|c}0 & 2 & 1 & 5\\ 1 & 1 & 1 & 6\\ 2 & 1 & -1 & 2\end{array}\right]$$

The first equation has no $x$, so the top-left entry is $0$ and cannot be a pivot. Swap the first two rows, $R_1 \leftrightarrow R_2$. Then clear below the new pivot with $R_3 \leftarrow R_3 - 2R_1$:

$$\left[\begin{array}{ccc|c}1 & 1 & 1 & 6\\ 0 & 2 & 1 & 5\\ 0 & -1 & -3 & -10\end{array}\right]$$

The second pivot is $2$. Clear the $-1$ with $R_3 \leftarrow R_3 + \tfrac{1}{2}R_2$, which gives $(0, 0, -\tfrac{5}{2} \mid -\tfrac{15}{2})$. Back-substitute: $z = 3$, then $2y + 3 = 5$ gives $y = 1$, then $x = 6 - 1 - 3 = 2$. The solution is $(2, 1, 3)$, and the third original equation checks: $4 + 1 - 3 = 2$.

## Pivots and free variables

Not every column needs to contain a pivot. Consider the system whose reduced form is

$$\left[\begin{array}{ccc|c}1 & 2 & 0 & 3\\ 0 & 0 & 1 & 4\end{array}\right]$$

Columns 1 and 3 are **pivot columns**. Column 2 has none, so its unknown $y$ is a **free variable**: it can be anything, and the other unknowns then follow from it ($x = 3 - 2y$, $z = 4$). To see it happen, solve $x + 2y + z = 4$ and $2x + 4y + 3z = 11$. Subtracting twice row 1 from row 2 gives $(0, 0, 1 \mid 3)$, so $z = 3$ and the first equation becomes $x + 2y = 1$. The second column has no pivot, so $y$ is free: set $y = t$ and then $x = 1 - 2t$. The solutions are $(1 - 2t, t, 3)$ for every $t$. Check with $t = 1$: $(-1, 1, 3)$ gives $-1 + 2 + 3 = 4$ and $-2 + 4 + 9 = 11$. Counting pivots is the quickest way to measure how much freedom a system has, and the next lesson turns that into a classification of all solution sets.

```check
question: 'How many pivots does the echelon-form matrix $\begin{bmatrix}1 & 2 & 3\\ 0 & 0 & 1\\ 0 & 0 & 0\end{bmatrix}$ have?'
answer: "2"
accept: ["two"]
explanation: 'The pivots are the first non-zero entries of the non-zero rows: the $1$ in row 1, column 1 and the $1$ in row 2, column 3. The all-zero row has no pivot, so there are two.'
```

## Why solvers swap rows

Suppose the pivot position holds a zero, as in $\begin{bmatrix}0 & 1\\ 1 & 1\end{bmatrix}$. You cannot clear anything with a zero pivot, so you swap the two rows. A zero is the obvious problem; a tiny number is a quieter one. Take $0.0003x + y = 2$ and $x + 3y = 7$. Using the tiny entry as the pivot needs a multiplier of about $3333$, and floating-point arithmetic then subtracts huge numbers that nearly cancel, losing digits. **Partial pivoting** avoids this: before clearing a column, swap up the row whose entry in that column has the largest absolute value. General-purpose dense solvers do this.

## How much work is it?

For an $n \times n$ system, clearing below the pivots takes about $\tfrac{2}{3}n^3$ arithmetic operations, and back-substitution only about $n^2$. Doubling the size therefore makes elimination about eight times as slow: for $n = 1000$ that is roughly $7 \times 10^8$ operations, fast on a laptop, while $n = 10^5$ is out of reach for a dense matrix. This cubic growth is why large models avoid solving dense systems directly whenever they can.

```check
question: 'Which of these is NOT an allowed elementary row operation?'
choices:
  - 'Add $3$ times row 1 to row 2'
  - 'Swap rows 2 and 3'
  - 'Multiply row 2 by $-2$'
  - 'Multiply row 2 by $0$'
answer: 3
explanation: 'Multiplying by $0$ erases the equation and cannot be undone, so the new system may have more solutions than the old one. The other three can each be reversed and keep the solution set unchanged.'
```
