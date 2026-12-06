---
slug: reading-set-notation
title: "Reading set notation"
summary: "Sets are the vocabulary of machine learning definitions. Learn to read membership, set-builder notation, subsets, the operations that combine sets and the size of a set."
estimated_minutes: 20
prerequisites: [number-systems]
notation: [element-of, not-element-of, empty-set, set-builder, subset, proper-subset, union, intersection, set-difference, cardinality]
---

A set is a collection of distinct objects in which only membership matters. Ask a set whether something belongs to it and it answers yes or no; it knows nothing about order, and it does not count repeats. That is all a set is, and it is enough to describe data sets, label spaces, the inputs a function accepts and the events a probability is defined on. This lesson teaches you to read set notation fluently, because nearly every definition in a machine learning paper is written with it.

## Writing a set down

The simplest way to write a set is to list its members between curly braces:

$$A = \{2, 3, 5, 7\}$$

Because only membership matters, $\{2, 3, 5, 7\}$, $\{7, 5, 3, 2\}$ and $\{2, 2, 3, 5, 7\}$ all name the same set. Braces are not a list or an array. When position or repetition carries meaning, as it does for the entries of a vector, you need a tuple, written with round brackets, such as $(2, 3, 5, 7)$.

The symbol $\in$ reads "is an element of", or simply "is in":

$$3 \in A \qquad 4 \notin A$$

Both statements are true. The slashed symbol $\notin$ says that $4$ is not a member.

A set with no members at all is the **empty set**, written $\varnothing$. It sounds like a curiosity, but it turns up constantly: the set of examples with a missing label might be empty, and the overlap between two sets often is.

## Set-builder notation

Listing members stops working when a set is large or infinite. Set-builder notation describes a set by a rule instead:

$$B = \{x \in \mathbb{Z} \mid 0 \le x \le 9 \text{ and } x \text{ is even}\}$$

Read it left to right: "the set of all $x$ in the integers such that $x$ is between $0$ and $9$ and $x$ is even". The part before the bar says where candidates come from; the part after it is the test each candidate must pass. Here $B = \{0, 2, 4, 6, 8\}$. Many authors write a colon instead of the bar, so $\{x : x > 0\}$ means the same as $\{x \mid x > 0\}$.

The same pattern can transform each candidate as it collects them:

$$\{x^2 \mid x \in \{1, 2, 3\}\} = \{1, 4, 9\}$$

### Worked example

Write down the possible outputs of a classifier that predicts a class index for ten classes. One answer is $\{0, 1, \dots, 9\}$; another is $\{k \in \mathbb{Z} \mid 0 \le k \le 9\}$. Both describe the same ten members. A model that instead outputs the probability of the positive class has outputs in $\{p \in \mathbb{R} \mid 0 \le p \le 1\}$, an infinite set usually written as the interval $[0, 1]$.

```check
question: 'Which members does $\{x \in \mathbb{Z} \mid -2 \le x \le 2 \text{ and } x^2 \ge 1\}$ have?'
choices:
  - '$\{-2, -1, 0, 1, 2\}$'
  - '$\{-2, -1, 1, 2\}$'
  - '$\{1, 2\}$'
  - '$\{-1, 1\}$'
answer: 1
explanation: 'The candidates are the integers from $-2$ to $2$. Their squares are $4, 1, 0, 1, 4$, so only $0$ fails the test $x^2 \ge 1$.'
```

## Subsets

$A \subseteq B$, read "$A$ is a subset of $B$", says that every member of $A$ is also a member of $B$. Every set is a subset of itself, and the empty set is a subset of every set, because it has no member that could fail the test. When $A \subseteq B$ and the two sets differ, $A$ is a **proper subset**, written $A \subsetneq B$.

Be careful with the plain symbol $\subset$: some authors use it for any subset and others only for proper subsets. When the difference matters, check how the text defines it.

To show that two sets are **equal**, show inclusion both ways: $A = B$ exactly when $A \subseteq B$ and $B \subseteq A$. This is called double inclusion. For example, let $A = \{x \in \mathbb{R} \mid x^2 - 3x + 2 = 0\}$ and $B = \{1, 2\}$. If $x \in A$ then $(x - 1)(x - 2) = 0$, so $x \in \{1, 2\}$, which gives $A \subseteq B$. Conversely $1 - 3 + 2 = 0$ and $4 - 6 + 2 = 0$, so both members of $B$ lie in $A$, which gives $B \subseteq A$. Hence $A = B$.

Subsets are how machine learning text talks about splitting data. If $D$ is a data set, a training split $D_{\text{train}}$ and a test split $D_{\text{test}}$ are both subsets of $D$.

## Combining sets

Three operations build new sets from old ones:

- **Union**, $A \cup B$: everything that is in $A$, in $B$, or in both.
- **Intersection**, $A \cap B$: everything that is in both $A$ and $B$.
- **Difference**, $A \setminus B$: everything in $A$ that is not in $B$.

With $A = \{1, 2, 3, 4\}$ and $B = \{3, 4, 5\}$:

$$A \cup B = \{1, 2, 3, 4, 5\} \qquad A \cap B = \{3, 4\} \qquad A \setminus B = \{1, 2\}$$

Notice that $B \setminus A = \{5\}$ is not the same as $A \setminus B$: difference is not symmetric. Two sets whose intersection is $\varnothing$ are called **disjoint**. A sound train and test split is disjoint, $D_{\text{train}} \cap D_{\text{test}} = \varnothing$, which is the precise way of saying that no example leaks from one into the other.

## The size of a set

For a finite set, $|A|$ is its **cardinality**: the number of members it has. Repeats do not count, so $|\{a, b, a\}| = 2$. Sizes combine in a useful way:

$$|A \cup B| = |A| + |B| - |A \cap B|$$

Adding $|A|$ and $|B|$ counts the shared members twice, so you subtract them once. With the sets above, $4 + 3 - 2 = 5$, which matches the five members of $A \cup B$.

### Worked example

A data set holds 1000 images. 600 are tagged "outdoor", 300 are tagged "animal", and 180 carry both tags. How many images carry at least one tag? Call the two tagged subsets $O$ and $N$. Then

$$|O \cup N| = 600 + 300 - 180 = 720$$

so $1000 - 720 = 280$ images carry neither tag.

```check
question: 'With $A = \{a, b, c, d\}$ and $B = \{c, d, e\}$, what is $|A \setminus B| + |B \setminus A|$?'
answer: "3"
explanation: '$A \setminus B = \{a, b\}$ has two members and $B \setminus A = \{e\}$ has one, so the total is $3$. These are exactly the members that belong to one set but not to the other.'
```

## Same size, finite and infinite

Two sets have the same size when their members can be paired off exactly, each member of one with exactly one member of the other, with nothing left over. Such a pairing is called a **bijection**. The sets $\{a, b, c\}$ and $\{1, 2, 3\}$ are paired by $a \leftrightarrow 1$, $b \leftrightarrow 2$, $c \leftrightarrow 3$, so they have the same size without anyone counting. A set is **finite** if it can be paired with $\{1, 2, \dots, n\}$ for some whole number $n$, and then $|A| = n$. Otherwise it is **infinite**.

Pairing is also the right idea for infinite sets, and it has a surprise. The natural numbers $\{0, 1, 2, \dots\}$ pair with the even natural numbers $\{0, 2, 4, \dots\}$ through $n \leftrightarrow 2n$, so an infinite set can have the same size as a proper subset of itself, which no finite set can do. This is why $|A|$ is only used for finite sets in this course.

## Sets in the plane

The ambient set before the bar matters. The condition $x^2 < 4$ describes different sets depending on where $x$ may come from: $\{x \in \mathbb{Z} \mid x^2 < 4\} = \{-1, 0, 1\}$, while $\{x \in \mathbb{R} \mid x^2 < 4\}$ is the whole interval $(-2, 2)$. A condition with no stated source is not a complete definition.

When the source is $\mathbb{R}^2$, the members are pairs and the set is a region of the plane. Two conditions joined by "and" cut out the overlap of their regions:

$$D = \{(x, y) \in \mathbb{R}^2 \mid x^2 + y^2 \le 1\} \qquad H = \{(x, y) \in \mathbb{R}^2 \mid x + y > 1\}$$

$D$ is the closed unit disc and $H$ is the half-plane above the line $x + y = 1$. Their overlap is the set of points that satisfy both conditions:

$$D \cap H = \{(x, y) \in \mathbb{R}^2 \mid x^2 + y^2 \le 1 \text{ and } x + y > 1\}$$

For example $(0.8, 0.5)$ is in it, since $0.64 + 0.25 = 0.89 \le 1$ and $0.8 + 0.5 = 1.3 > 1$. A single condition can also describe an unbounded region: $\{(x, y) \in \mathbb{R}^2 \mid 0 \le y \le 1\}$ is a horizontal band of height $1$ that extends forever to the left and right, and it contains $(100, 0.5)$. Test the point $(0.5, 0.5)$: $0.25 + 0.25 = 0.5 \le 1$, so it is in $D$, but $0.5 + 0.5 = 1$ is not greater than $1$, so it is not in $H$. The point $(1, 1)$ is the other way round: $1 + 1 = 2 > 1$ puts it in $H$, while $1^2 + 1^2 = 2$ is not at most $1$, so it lies outside $D$.

Regions like these are everywhere in ML. A linear classifier's positive class is $\{\mathbf{x} \in \mathbb{R}^2 \mid w_1 x_1 + w_2 x_2 + b > 0\}$, and the feasible region of a constrained optimisation problem is the set of points that satisfy every constraint.

```check
question: 'Which point belongs to $R = \{(x, y) \in \mathbb{R}^2 \mid x \ge 0 \text{ and } x + 2y \le 0\}$?'
choices:
  - '$(1, 1)$'
  - '$(-1, -2)$'
  - '$(2, -1)$'
  - '$(0, 1)$'
answer: 2
explanation: 'For $(2, -1)$: $x = 2 \ge 0$ and $x + 2y = 2 - 2 = 0 \le 0$, so both conditions hold. $(1, 1)$ gives $x + 2y = 3$, $(0, 1)$ gives $2$, and $(-1, -2)$ has $x < 0$, so each fails one condition.'
```

## Reading notation in the wild

When you meet a definition such as

$$\mathcal{D} = \{(x_i, y_i) \mid i \in \{1, \dots, n\}\}, \qquad x_i \in \mathbb{R}^d, \quad y_i \in \{0, 1\}$$

translate it piece by piece. The data set $\mathcal{D}$ is the set of pairs $(x_i, y_i)$, one for each index $i$ from $1$ to $n$. Each input $x_i$ is a list of $d$ real numbers, and each label is $0$ or $1$. Inside a pair the order matters, so pairs are tuples; the pairs themselves are collected into a set.

Strictly speaking, a set cannot hold the same pair twice, so a data set with exact duplicates is not quite a set. Most papers gloss over this, and you can too, as long as you remember it whenever you count examples.

The next lesson combines sets with complements, De Morgan's laws and masks.
