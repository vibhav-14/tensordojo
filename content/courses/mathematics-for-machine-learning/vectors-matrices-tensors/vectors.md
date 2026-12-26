---
slug: vectors
title: "Vectors as arrows and as lists"
summary: "See a vector both as an arrow with a length and a direction and as an ordered list of numbers, then add vectors, scale them and combine them into linear combinations."
estimated_minutes: 20
prerequisites: [cartesian-products, functions-and-mappings]
labs: [vector-playground]
notation: [vector-in-rn, vector-component, zero-vector, scalar-multiple, vector-sum, real-numbers]
---

Every example a model sees, every weight it learns and every embedding it produces is stored as a vector. This lesson gives you two ways of looking at one and the three operations you will use on them all the time: adding, scaling and combining.

## Two views of one object

A **vector** can be drawn as an arrow. The arrow has a length and a direction, and where it starts does not matter: two arrows with the same length and direction are the same vector. This is the geometric view, and it is the right one for building intuition about angles, projections and distances.

A vector can also be written as an ordered list of numbers, its **components**:

$$\mathbf{v} = \begin{bmatrix} 2 \\ 1 \end{bmatrix}$$

Read this as "go $2$ units along the first axis and $1$ unit along the second". Once you fix the axes, the arrow that starts at the origin and ends at the point $(2, 1)$ and the list $[2, 1]$ carry the same information. This is the algebraic view, and it is the one a computer uses.

The set of all lists of $n$ real numbers is written $\mathbb{R}^n$, and $\mathbf{v} \in \mathbb{R}^n$ says that $\mathbf{v}$ has $n$ components. The number $n$ is the **dimension**. The $i$-th component is $v_i$, so for the vector above $v_1 = 2$ and $v_2 = 1$. Vectors in this course are bold lowercase letters; plain letters such as $\alpha$ or $c$ are single numbers, called **scalars**.

The notation does not say how many components you may need. A pixel colour is a vector in $\mathbb{R}^3$ (red, green, blue). A greyscale image of $28 \times 28$ pixels, flattened, is a vector in $\mathbb{R}^{784}$. A word embedding is often a vector in $\mathbb{R}^{768}$ or more. You cannot draw these arrows, but every rule below works unchanged in any dimension.

### Column and row vectors

By default a vector is a **column vector**: its components are stacked vertically, as above. Writing it sideways, $[2, 1]$, gives a **row vector**. They hold the same numbers, but later lessons will treat them differently, because matrix products depend on which is which. In running text authors often write $\mathbf{v} = (2, 1)$ to save space; unless stated otherwise that still means a column.

NumPy has a looser convention. A one-dimensional array `np.array([2, 1])` has shape `(2,)`, neither a row nor a column. You will see in the lesson on broadcasting why that is convenient and where it bites.

## The zero vector

The **zero vector** $\mathbf{0}$ has every component equal to $0$. It is the arrow of length zero, the starting point of the space. Adding it to any vector changes nothing, just as adding $0$ to a number does. Its dimension comes from context: $\mathbf{0} \in \mathbb{R}^3$ is $[0, 0, 0]$.

## Adding vectors and scaling them

Two vectors with the same dimension are added **component by component**:

$$\begin{bmatrix} 2 \\ 1 \end{bmatrix} + \begin{bmatrix} -1 \\ 3 \end{bmatrix} = \begin{bmatrix} 2 + (-1) \\ 1 + 3 \end{bmatrix} = \begin{bmatrix} 1 \\ 4 \end{bmatrix}$$

Geometrically you place the second arrow at the tip of the first; the sum is the arrow from the start of the first to the tip of the second. Adding vectors of different dimensions is not defined, in the same way that you cannot add a three-item list to a two-item list.

**Scaling** multiplies every component by a scalar $\alpha$:

$$3 \begin{bmatrix} 2 \\ 1 \end{bmatrix} = \begin{bmatrix} 6 \\ 3 \end{bmatrix}$$

The arrow keeps its direction and its length is multiplied by $3$. A negative scalar flips the arrow: $-1$ times $\mathbf{v}$ is the same length pointing the opposite way. Subtraction is addition of the negative, $\mathbf{u} - \mathbf{v} = \mathbf{u} + (-1)\mathbf{v}$, so it is also component by component.

```check
question: 'What is $2\begin{bmatrix} 2 \\ 1 \end{bmatrix} - \begin{bmatrix} -1 \\ 3 \end{bmatrix}$?'
choices:
  - '$\begin{bmatrix} 3 \\ -1 \end{bmatrix}$'
  - '$\begin{bmatrix} 5 \\ -1 \end{bmatrix}$'
  - '$\begin{bmatrix} 5 \\ 5 \end{bmatrix}$'
  - '$\begin{bmatrix} 3 \\ 5 \end{bmatrix}$'
answer: 1
explanation: 'Scale first: $2\,[2, 1] = [4, 2]$. Then subtract component by component: $[4 - (-1),\ 2 - 3] = [5, -1]$. The choice $[5, 5]$ forgets that the second component is subtracted, and $[3, -1]$ subtracts $1$ instead of $-1$ in the first slot.'
```

These operations obey the rules you expect from ordinary numbers: $\mathbf{u} + \mathbf{v} = \mathbf{v} + \mathbf{u}$, $(\mathbf{u} + \mathbf{v}) + \mathbf{w} = \mathbf{u} + (\mathbf{v} + \mathbf{w})$, and $\alpha(\mathbf{u} + \mathbf{v}) = \alpha\mathbf{u} + \alpha\mathbf{v}$. They let you manipulate vector expressions the way you manipulate algebra.

Try it in the lab: with **u + v** shown, drag either tip and check that the sum is the arrow from the origin to the tip of $\mathbf{v}$ placed on the tip of $\mathbf{u}$. Then pick **c · u** and slide $c$ below $0$ to watch the arrow flip.

```lab
key: vector-playground
```

## Linear combinations

Put the two operations together. A **linear combination** of vectors $\mathbf{v}_1, \dots, \mathbf{v}_k$ is any vector of the form

$$\alpha_1 \mathbf{v}_1 + \alpha_2 \mathbf{v}_2 + \cdots + \alpha_k \mathbf{v}_k$$

where the scalars $\alpha_1, \dots, \alpha_k$ are called the **coefficients** or weights. This is the single most important construction in linear algebra, and you have already met it: a linear model's prediction is a linear combination of features, and the next lessons show that a matrix times a vector is a linear combination of the matrix's columns.

### Worked example

Can $[7, 4]$ be made from $[1, 2]$ and $[3, 1]$? We look for coefficients $a$ and $b$ with

$$a \begin{bmatrix} 1 \\ 2 \end{bmatrix} + b \begin{bmatrix} 3 \\ 1 \end{bmatrix} = \begin{bmatrix} 7 \\ 4 \end{bmatrix}.$$

Read component by component: $a + 3b = 7$ and $2a + b = 4$. The second equation gives $b = 4 - 2a$. Substituting into the first, $a + 12 - 6a = 7$, so $a = 1$ and $b = 2$. Check: $[1, 2] + 2[3, 1] = [1, 2] + [6, 2] = [7, 4]$.

The weights tell you "how much of each ingredient". Different weights reach different vectors, and in two dimensions two ingredients that do not point along the same line can reach every vector. Module 4 makes that idea precise.

```check
question: 'The vectors $[1, 2, 0]$, $[3, 0, 3]$ and $[5, 4, 0]$ are averaged, which is the linear combination with all three coefficients equal to $\tfrac{1}{3}$. What is the third component of the average?'
answer: "1"
accept: ["1.0"]
explanation: 'The third components are $0$, $3$ and $0$. Their average is $\tfrac{0 + 3 + 0}{3} = 1$. The whole average is $[3, 2, 1]$.'
```

## Where vectors show up in machine learning

- **A data point** with $d$ measured features is a vector in $\mathbb{R}^d$. A house described by its area, number of rooms and age is a point in $\mathbb{R}^3$.
- **Parameters** are vectors too. The weights of a linear model are a vector $\mathbf{w}$, and a training step changes it by adding a scaled vector: $\mathbf{w} \leftarrow \mathbf{w} - \eta \mathbf{g}$, where $\eta$ is the learning rate and $\mathbf{g}$ the gradient (a vector of slopes, introduced in Module 9). That is a linear combination with coefficients $1$ and $-\eta$.
- **Embeddings** map words, images or users to vectors, so that similar things land near each other. Averaging the embeddings of the words in a sentence, as in the check above, is a simple way to get a vector for the whole sentence.

In NumPy all of this is ordinary array arithmetic:

```python
import numpy as np

u = np.array([2.0, 1.0])
v = np.array([-1.0, 3.0])
print(u + v)        # [1. 4.]
print(2 * u - v)    # [ 5. -1.]
print(1 * np.array([1.0, 2.0]) + 2 * np.array([3.0, 1.0]))  # [7. 4.]
```

```check
question: 'Which of these expressions is NOT defined?'
choices:
  - '$[1, 2, 3] + [4, 5, 6]$'
  - '$5\,[1, 2, 3]$'
  - '$[1, 2, 3] + [4, 5]$'
  - '$[1, 2, 3] - [1, 2, 3]$'
answer: 2
explanation: 'Addition works component by component, so both vectors need the same number of components. Here one has three and the other has two. The last expression is defined and gives the zero vector $[0, 0, 0]$.'
```
