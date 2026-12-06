---
slug: solution-sets
title: "One, none or infinitely many solutions"
summary: "Read the echelon form to decide whether a system has one solution, none or infinitely many, and describe an infinite family as one particular solution plus free directions."
estimated_minutes: 20
prerequisites: [gaussian-elimination]
notation: [particular-plus-homogeneous]
---

Elimination does not always end with a tidy answer. Sometimes a row collapses into nonsense, and sometimes a variable is left over with nothing pinning it down. Both outcomes are informative, and they explain real behaviour in machine learning: why a model with more parameters than data points has many equally good fits, and why some systems have no exact solution at all.

## Reading the echelon form

After elimination, look at each row of the augmented matrix $[\mathbf{A} \mid \mathbf{b}]$.

**A contradictory row.** A row of the form $(0, 0, \ldots, 0 \mid c)$ with $c \neq 0$ says $0 = c$. That is impossible, so the system has **no solution**; it is **inconsistent**. For example,

$$\left[\begin{array}{cc|c}1 & 1 & 2\\ 2 & 2 & 5\end{array}\right] \xrightarrow{R_2 \leftarrow R_2 - 2R_1} \left[\begin{array}{cc|c}1 & 1 & 2\\ 0 & 0 & 1\end{array}\right]$$

The second row says $0 = 1$. The two lines $x + y = 2$ and $2x + 2y = 5$ are parallel.

**No contradiction.** The system is **consistent**, and then the pivots decide everything:

- If every unknown's column has a pivot, there are no free variables and the solution is **unique**.
- If some column has no pivot, its unknown is free, and there are **infinitely many** solutions.

So there are exactly three outcomes, and you can tell which one you are in from the pivot pattern alone.

```check
question: 'A system with three unknowns reduces to $\left[\begin{array}{ccc|c}1 & 0 & 2 & 1\\ 0 & 1 & -1 & 3\\ 0 & 0 & 0 & 0\end{array}\right]$. How many solutions does it have?'
choices:
  - 'Exactly one'
  - 'None'
  - 'Infinitely many'
answer: 2
explanation: 'There is no contradictory row, so the system is consistent. Only columns 1 and 2 have pivots, so the third unknown is free and can take any value. A zero row with a zero right-hand side carries no information; it is not a contradiction.'
```

## Describing an infinite solution set

Take the reduced system

$$\left[\begin{array}{ccc|c}1 & 2 & 0 & 3\\ 0 & 0 & 1 & 4\end{array}\right]$$

in the unknowns $x, y, z$. The pivot columns are $x$ and $z$, and $y$ is free. Give the free variable a name, $y = t$, and solve for the others: $x = 3 - 2t$ and $z = 4$. In vector form,

$$\begin{bmatrix}x\\ y\\ z\end{bmatrix} = \begin{bmatrix}3\\ 0\\ 4\end{bmatrix} + t\begin{bmatrix}-2\\ 1\\ 0\end{bmatrix}$$

This is a line in three-dimensional space. Check one point: for $t = 1$ we get $(1, 1, 4)$, and $1 + 2 \cdot 1 = 3$ and $z = 4$ both hold. Each additional free variable adds another term with its own parameter, so two free variables give a plane of solutions.

## Particular plus homogeneous

The two parts of that answer have meaning. A system is **homogeneous** when its right-hand side is zero: $\mathbf{A}\mathbf{x} = \mathbf{0}$. It always has the **trivial solution** $\mathbf{x} = \mathbf{0}$, and it has non-trivial solutions exactly when there is a free variable. Here the direction $\mathbf{v} = (-2, 1, 0)$ solves the homogeneous system, since $-2 + 2 \cdot 1 = 0$ and the third entry gives $0$.

The vector $\mathbf{x}_p = (3, 0, 4)$ is a **particular solution** of the original system: one solution, any one. The full solution set is

$$\mathbf{x} = \mathbf{x}_p + t\,\mathbf{v}$$

Why does this work? If $\mathbf{A}\mathbf{x}_p = \mathbf{b}$ and $\mathbf{A}\mathbf{v} = \mathbf{0}$, then $\mathbf{A}(\mathbf{x}_p + t\mathbf{v}) = \mathbf{b} + t\mathbf{0} = \mathbf{b}$. And conversely, the difference of any two solutions solves the homogeneous system. So the solutions of $\mathbf{A}\mathbf{x} = \mathbf{b}$ are one solution shifted by every solution of $\mathbf{A}\mathbf{x} = \mathbf{0}$. The same pattern returns for differential equations and for the set of minimisers of a least-squares loss.

```check
question: 'The equation $x + y = 2$ (one equation, two unknowns) has particular solution $\mathbf{x}_p = (2, 0)$ and homogeneous direction $\mathbf{v} = (-1, 1)$. Which point is a solution?'
choices:
  - '$(-1, 3)$'
  - '$(3, 1)$'
  - '$(1, 2)$'
  - '$(2, 2)$'
answer: 0
explanation: 'With $t = 3$ we get $(2, 0) + 3(-1, 1) = (-1, 3)$, and $-1 + 3 = 2$. The sums of the other points are $4$, $3$ and $4$, so they fail the equation.'
```

## Too many unknowns, too many equations

Counting equations against unknowns gives a rough guide, though only the pivots give the truth.

- **Underdetermined** (fewer equations than unknowns). Such a system can never have a unique solution: with $m$ equations there are at most $m$ pivots, so at least one column has none. It is either inconsistent or has infinitely many solutions. For instance $x + y + z = 1$ together with $x + y + z = 2$ has three unknowns, two equations and no solution. A homogeneous underdetermined system always has non-trivial solutions: take $x + y + z = 0$ and $y - z = 0$. With $z = t$ we get $y = t$ and $x = -2t$, so $(-2, 1, 1)$ is a direction of solutions.
- **Overdetermined** (more equations than unknowns). The equations usually contradict each other, because each one is an extra demand. Three points rarely lie on one line, so asking for a line through all of them gives an inconsistent system.

Overdetermined systems are what data produces: many examples, few parameters, noise. Rather than give up when elimination reports "no solution", linear regression looks for the $\mathbf{x}$ that makes $\mathbf{A}\mathbf{x}$ as close to $\mathbf{b}$ as possible, which is the least-squares idea of a later module. Underdetermined systems are the opposite situation: more parameters than data, so many models fit perfectly, and extra rules such as regularisation decide which one to use.

```check
question: 'A homogeneous system $\mathbf{A}\mathbf{x} = \mathbf{0}$ has $3$ equations and $5$ unknowns. What can you say about its solutions?'
choices:
  - 'Only the trivial solution $\mathbf{x} = \mathbf{0}$'
  - 'It has non-trivial solutions'
  - 'It has no solution'
  - 'It has exactly two solutions'
answer: 1
explanation: 'Three equations give at most three pivots, so at least two of the five columns are free. Free variables give non-trivial solutions. A homogeneous system always has the trivial solution, so it is never inconsistent, and a consistent system has either one or infinitely many solutions, never exactly two.'
```
