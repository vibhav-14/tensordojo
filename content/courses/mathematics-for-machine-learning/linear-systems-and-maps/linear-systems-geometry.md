---
slug: linear-systems-geometry
title: "Linear equations as lines, planes and hyperplanes"
summary: "See each linear equation as a flat surface, a system as the place where those surfaces meet, and the same system as a recipe for combining columns."
estimated_minutes: 20
prerequisites: [reading-set-notation, matrices]
notation: [linear-system-matrix-form, augmented-matrix, hyperplane]
---

A linear equation such as $2x + y = 4$ says that a weighted sum of the unknowns equals a number. Training a linear model, fitting a line to data and checking whether constraints can all hold at once are all questions about several such equations at the same time. This lesson gives you two pictures of a system of equations. Each one answers questions the other makes hard.

## One equation is a flat surface

Take $2x + y = 4$ and plot every pair $(x, y)$ that satisfies it. You get a straight line: $(0, 4)$, $(1, 2)$ and $(2, 0)$ are all on it. In three unknowns, $x + 2y - z = 3$ describes a flat plane. In $d$ unknowns, one linear equation describes a flat $(d-1)$-dimensional surface called a **hyperplane**. It cuts the space in two, like a wall in a room.

Every such equation can be written with a coefficient vector $\mathbf{w}$ and a constant:

$$\mathbf{w}^\top\mathbf{x} + b = 0$$

For $2x + y - 4 = 0$ we have $\mathbf{w} = (2, 1)$ and $b = -4$. The vector $\mathbf{w}$ is the **normal**: it points straight out of the surface, at right angles to it. You can check this in the example. The two points $(1, 2)$ and $(2, 0)$ lie on the line, and the step between them is $(1, -2)$. Then $\mathbf{w}^\top(1, -2) = 2 - 2 = 0$, so the normal is perpendicular to any movement along the line.

### Which side are you on?

For a point that is not on the hyperplane, the value $\mathbf{w}^\top\mathbf{x} + b$ is not zero, and its sign tells you the side. This is exactly how a linear classifier decides. Let $\mathbf{w} = (2, -1)$ and $b = -1$:

- The point $(3, 1)$ gives $6 - 1 - 1 = 4 > 0$: the positive side.
- The point $(0, 2)$ gives $0 - 2 - 1 = -3 < 0$: the negative side.

The decision boundary of logistic regression or a perceptron is the hyperplane where the score is $0$. The distance of a point from it is $|\mathbf{w}^\top\mathbf{x} + b| / \lVert\mathbf{w}\rVert$, so $(3, 1)$ sits $4/\sqrt{5} \approx 1.79$ units away.

```check
question: 'A classifier uses $\mathbf{w} = (1, -2)$ and $b = 3$. Where does the point $(1, 2)$ lie?'
choices:
  - 'On the positive side'
  - 'On the negative side'
  - 'Exactly on the decision boundary'
answer: 2
explanation: 'The score is $1 \cdot 1 + (-2) \cdot 2 + 3 = 1 - 4 + 3 = 0$, so the point satisfies $\mathbf{w}^\top\mathbf{x} + b = 0$ and lies on the hyperplane itself.'
```

## A system is an intersection

A **system** of linear equations asks for the points that satisfy all of the equations together. Consider

$$\begin{aligned} x + y &= 3 \\ x - y &= 1 \end{aligned}$$

Each equation is a line, and a point satisfying both must be on both lines, so the solution is where the lines cross. Adding the equations gives $2x = 4$, so $x = 2$, and then $y = 1$. The lines meet at $(2, 1)$.

With two lines in a plane there are three possibilities:

- **They cross at one point.** Exactly one solution, as above.
- **They are parallel and distinct.** $2x + y = 4$ together with $2x + y = 7$ has no solution, because no point can have $2x + y$ equal to two different numbers.
- **They are the same line.** $2x + y = 4$ together with $4x + 2y = 8$: the second equation is the first doubled, so every point of the line is a solution. There are infinitely many.

The same three outcomes occur in any dimension, because flat surfaces can only meet in one point, in nothing or in a flat piece of their own. Two curves can cross in exactly two points; flat surfaces cannot. Later lessons sort out which case you are in without drawing anything.

## The matrix form

Writing out every equation gets long, so we collect the coefficients into a matrix $\mathbf{A}$, the unknowns into a vector $\mathbf{x}$ and the right-hand sides into a vector $\mathbf{b}$:

$$\underbrace{\begin{bmatrix}1 & 1\\ 1 & -1\end{bmatrix}}_{\mathbf{A}} \underbrace{\begin{bmatrix}x\\ y\end{bmatrix}}_{\mathbf{x}} = \underbrace{\begin{bmatrix}3\\ 1\end{bmatrix}}_{\mathbf{b}}$$

Written compactly, the system is $\mathbf{A}\mathbf{x} = \mathbf{b}$. Write row $i$ of $\mathbf{A}$ as $\mathbf{a}_i^\top$, so equation $i$ reads $\mathbf{a}_i^\top\mathbf{x} = b_i$, where $b_i$ is the $i$-th entry of the vector $\mathbf{b}$. In the hyperplane form this is $\mathbf{w} = \mathbf{a}_i$ with offset $-b_i$, so each row is the normal vector of one hyperplane. When you solve by hand it is convenient to glue $\mathbf{b}$ onto the matrix as an extra column and write $[\mathbf{A} \mid \mathbf{b}]$, the **augmented matrix**:

$$\left[\begin{array}{cc|c}1 & 1 & 3\\ 1 & -1 & 1\end{array}\right]$$

## Two ways to read $\mathbf{A}\mathbf{x} = \mathbf{b}$

The **row picture** is what we have used so far: each row is one equation, one hyperplane, and the solution is where they all meet.

The **column picture** reads the same product differently. Multiplying a matrix by a vector gives a weighted sum of the matrix's columns, with the entries of $\mathbf{x}$ as the weights:

$$x \begin{bmatrix}1\\ 1\end{bmatrix} + y \begin{bmatrix}1\\ -1\end{bmatrix} = \begin{bmatrix}3\\ 1\end{bmatrix}$$

Now the question is: how much of each column do we need so that the total is $\mathbf{b}$? With $x = 2$ and $y = 1$ we get $(2, 2) + (1, -1) = (3, 1)$. It works, and it explains why a system can fail to have a solution: if $\mathbf{b}$ is not reachable by combining the columns, no weights exist. For the system $2x + y = 4$, $2x + y = 7$ the two columns of $\mathbf{A}$ are $(2, 2)$ and $(1, 1)$. They point the same way, so every combination lies on one line through the origin, and $\mathbf{b} = (4, 7)$ is not on that line.

```check
question: 'Let $\mathbf{A} = \begin{bmatrix}1 & 2\\ 3 & 4\end{bmatrix}$ and $\mathbf{x} = (2, -1)$. What is $\mathbf{A}\mathbf{x}$, computed as a combination of the columns of $\mathbf{A}$?'
choices:
  - '$(0, 2)$'
  - '$(4, 10)$'
  - '$(2, -1)$'
  - '$(0, 10)$'
answer: 0
explanation: 'Take $2$ times the first column plus $-1$ times the second: $2(1, 3) - (2, 4) = (2, 6) - (2, 4) = (0, 2)$.'
```

## Where this shows up in ML

- A linear classifier is a single hyperplane $\mathbf{w}^\top\mathbf{x} + b = 0$, and the weights $\mathbf{w}$ are its normal.
- A layer of a neural network computes many scores at once, one row of the weight matrix per hyperplane.
- Fitting a linear model to $m$ data points means solving $\mathbf{X}\mathbf{w} = \mathbf{y}$, which is the column picture: can the target vector be written as a combination of the feature columns? Usually it cannot be matched exactly, and the best approximation is the subject of a later module.

```check
question: 'The equations $2x + y = 4$ and $4x + 2y = 9$ are drawn as lines in the plane. How many solutions does the system have?'
choices:
  - 'Exactly one'
  - 'None'
  - 'Infinitely many'
answer: 1
explanation: 'Doubling the first equation gives $4x + 2y = 8$, which contradicts $4x + 2y = 9$. The two lines are parallel and different, so they never meet.'
```
