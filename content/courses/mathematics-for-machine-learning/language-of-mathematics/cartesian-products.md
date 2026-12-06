---
slug: cartesian-products
title: "Pairs, tuples and product spaces"
summary: "Build ordered pairs and tuples, form Cartesian products and see grids, feature spaces and hyperparameter searches as products, then read a relation as a subset of a product."
estimated_minutes: 15
prerequisites: [set-operations]
notation: [ordered-pair, cartesian-product, cartesian-power, indexed-product-of-sets, euclidean-space]
---

A set forgets order and repeats. Data does not: a point has a first coordinate and a second coordinate, and a configuration of a model has a learning rate, a batch size and a depth that must not be mixed up. The Cartesian product is the construction that handles all of this, and it is the reason $\mathbb{R}^n$ exists.

## Ordered pairs and tuples

An **ordered pair** $(a, b)$ records two objects in a definite order. Two pairs are equal exactly when both positions match:

$$(a, b) = (c, d) \iff a = c \text{ and } b = d$$

So $(1, 2) \neq (2, 1)$, whereas the sets $\{1, 2\}$ and $\{2, 1\}$ are the same. A pair may repeat an object: $(3, 3)$ is a perfectly good pair, while $\{3, 3\}$ is just the set $\{3\}$. Longer lists are called **tuples**: a triple $(a, b, c)$, and in general an $n$-tuple $(a_1, \dots, a_n)$. A vector of $n$ real numbers is an $n$-tuple.

## The Cartesian product

The **Cartesian product** of two sets is the set of all ordered pairs with the first entry from the first set and the second from the second:

$$A \times B = \{(a, b) \mid a \in A \text{ and } b \in B\}$$

Take $A = \{0, 1\}$ and $B = \{x, y, z\}$. Then

$$A \times B = \{(0, x), (0, y), (0, z), (1, x), (1, y), (1, z)\}$$

There are $2 \cdot 3 = 6$ pairs: for each of the $|A|$ choices of first entry there are $|B|$ choices of second entry, so for finite sets

$$|A \times B| = |A| \cdot |B|$$

The product depends on order. $B \times A$ contains $(x, 0)$, which is not in $A \times B$, so $A \times B \neq B \times A$ in general, though the two have the same size.

For real intervals, a product is a rectangle: $[0, 1] \times [0, 2]$ is the set of points $(x, y)$ with $0 \le x \le 1$ and $0 \le y \le 2$, a rectangle of width $1$ and height $2$. For finite sets it is a grid of points, with one axis per factor.

```check
question: 'If $|A| = 4$ and $|B| = 5$, how many members does $A \times B$ have?'
answer: "20"
explanation: 'Each of the $4$ members of $A$ can be paired with each of the $5$ members of $B$, so there are $4 \cdot 5 = 20$ pairs. The sum $4 + 5$ would count the members of the two sets, not the pairs.'
```

## Products of many sets

The same idea extends to any number of factors. For sets $A_1, \dots, A_n$,

$$A_1 \times \dots \times A_n = \prod_{i=1}^{n} A_i = \{(a_1, \dots, a_n) \mid a_i \in A_i \text{ for each } i\}$$

When every factor is the same set, we write the **power** $A^n$. In particular, $\mathbb{R}^n = \mathbb{R} \times \dots \times \mathbb{R}$ with $n$ factors, the set of $n$-tuples of reals, which is where feature vectors live. For finite sets sizes multiply, so $|A^n| = |A|^n$. The set $\{0, 1\}^3$ contains the eight binary strings of length three, from $(0, 0, 0)$ to $(1, 1, 1)$, and the set $\{0, 1\}^n$ has $2^n$ members, the same count as the subsets of an $n$-element set. That is no coincidence: each tuple records which members are in a subset.

### Worked example: a hyperparameter grid

A search tries learning rates in $\mathcal{A} = \{0.1, 0.01\}$, batch sizes in $\mathcal{B} = \{16, 32, 64\}$ and depths in $\mathcal{C} = \{2, 4\}$. Each configuration is a triple, and the full grid is

$$\mathcal{A} \times \mathcal{B} \times \mathcal{C}$$

with $2 \cdot 3 \cdot 2 = 12$ members, such as $(0.1, 32, 4)$. The count shows why grid search scales badly: adding one more option to a single factor, say a fourth batch size, adds $2 \cdot 2 = 4$ configurations, and adding a fourth hyperparameter with only three options triples the whole grid.

```check
question: 'A grid search has $3$ learning rates, $4$ regularisation strengths and $2$ optimisers. How many configurations does the full grid contain?'
answer: "24"
explanation: 'The grid is a product of three sets with $3$, $4$ and $2$ members, so it has $3 \cdot 4 \cdot 2 = 24$ members.'
```

## Relations are subsets of products

Any subset of $A \times B$ relates members of $A$ to members of $B$, which is the formal meaning of a **relation**. On $A = \{1, 2, 3\}$ the relation "is less than" is the subset

$$\{(a, b) \in A \times A \mid a < b\} = \{(1, 2), (1, 3), (2, 3)\}$$

of $A \times A$, which has $9$ pairs, three of which satisfy the condition. This is set-builder notation again, with pairs as the candidates.

Several ML objects are relations in disguise.

- A data set of labelled examples is a collection of pairs from $\mathbb{R}^d \times \{0, 1\}$: an input and its label.
- A confusion matrix assigns a count to each pair (true class, predicted class), so it is a function on $C \times C$ for a set $C$ of classes.
- The **graph of a function** $f: A \to B$ is the subset $\{(x, f(x)) \mid x \in A\}$ of $A \times B$. What makes this subset the graph of a function is that every $x \in A$ appears as the first entry of exactly one pair. The next lesson uses this to define functions.

```check
question: 'Which statement about $\{(x, y) \in \mathbb{R}^2 \mid y = 2x\}$ is correct?'
choices:
  - 'It is a subset of $\mathbb{R}$, containing the numbers $2x$.'
  - 'It is a subset of $\mathbb{R}^2$ and contains $(3, 6)$.'
  - 'It is a subset of $\mathbb{R}^2$ and contains $(6, 3)$.'
  - 'It is the whole of $\mathbb{R}^2$.'
answer: 1
explanation: 'The members are pairs of reals, so the set is a subset of $\mathbb{R}^2$. The pair $(3, 6)$ satisfies $y = 2x$ because $6 = 2 \cdot 3$, but $(6, 3)$ does not, since $3 \neq 12$. The set is a line, not the whole plane.'
```

## Where this shows up

A mini-batch of $m$ examples with $d$ features each can be seen as a member of $(\mathbb{R}^d)^m$, a tuple of vectors. An image with height $H$, width $W$ and three colour channels has its pixel locations indexed by $\{1, \dots, H\} \times \{1, \dots, W\}$. The next lesson uses products to give a precise meaning to a function of several inputs.
