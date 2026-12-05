---
slug: set-operations
title: "Combining sets"
summary: "Compute complements, symmetric differences and power sets, simplify expressions with De Morgan's laws, recognise partitions and see set operations as boolean masks on arrays."
estimated_minutes: 20
prerequisites: [reading-set-notation]
labs: [set-operations]
notation: [union, intersection, set-difference, complement, symmetric-difference, power-set, indexed-union, indexed-intersection]
---

You already know union, intersection and difference. This lesson adds the operations that need a fixed universe, shows the two laws that let you rewrite a negated expression, and then turns all of it into the boolean masks you use on arrays every day.

## Complement and the universe

The complement of a set only makes sense inside a larger set that contains everything under discussion. Call that larger set the **universe** $U$. The **complement** of $A$ is everything in the universe that is not in $A$:

$$A^c = U \setminus A$$

Take $U = \{1, 2, \dots, 10\}$, $A = \{1, 2, 3, 4, 5, 6\}$ and $B = \{4, 5, 6, 7, 8\}$. Then $A^c = \{7, 8, 9, 10\}$ and $B^c = \{1, 2, 3, 9, 10\}$. Change the universe to $\{1, \dots, 20\}$ and $A^c$ changes too, which is why papers state the universe, or leave it clearly implied, such as "all possible inputs".

The **symmetric difference** keeps what is in exactly one of the two sets:

$$A \triangle B = (A \setminus B) \cup (B \setminus A)$$

For the sets above, $A \setminus B = \{1, 2, 3\}$ and $B \setminus A = \{7, 8\}$, so $A \triangle B = \{1, 2, 3, 7, 8\}$. The overlap $\{4, 5, 6\}$ and the outsiders $\{9, 10\}$ are both left out.

## De Morgan's laws

Negating a union or an intersection swaps one for the other:

$$(A \cup B)^c = A^c \cap B^c \qquad (A \cap B)^c = A^c \cup B^c$$

In words, "not in $A$ or $B$" means "not in $A$ and not in $B$", and "not in both" means "missing from at least one". Check the first law on the example: $A \cup B = \{1, \dots, 8\}$, so $(A \cup B)^c = \{9, 10\}$. On the other side, $A^c \cap B^c = \{7, 8, 9, 10\} \cap \{1, 2, 3, 9, 10\} = \{9, 10\}$. The second law gives $(A \cap B)^c = \{1, 2, 3, 7, 8, 9, 10\}$, and $A^c \cup B^c$ is the same set.

A single example is a check, not a proof. The laws hold for all sets because an element is in the left side exactly when it satisfies the same condition as the right side, as the logic lessons later in this module will show.

Use the lab to build expressions on a Venn diagram of numbers $1$ to $12$. Predict the shaded region before you shade it, then compare.

```lab
key: set-operations
```

```check
question: 'Let $U = \{1, \dots, 8\}$, $A = \{1, 2, 3, 4\}$ and $B = \{3, 4, 5, 6\}$. What is $(A \cup B)^c$?'
choices:
  - '$\{7, 8\}$'
  - '$\{1, 2, 5, 6, 7, 8\}$'
  - '$\{3, 4\}$'
  - '$\{1, 2, 5, 6\}$'
answer: 0
explanation: 'The union is $\{1, 2, 3, 4, 5, 6\}$, and what is left of the universe is $\{7, 8\}$. By De Morgan, $A^c \cap B^c = \{5, 6, 7, 8\} \cap \{1, 2, 7, 8\} = \{7, 8\}$ agrees. The set $\{1, 2, 5, 6, 7, 8\}$ is $(A \cap B)^c$, the complement of the overlap.'
```

## Disjoint sets and partitions

Two sets are **disjoint** when $A \cap B = \varnothing$. A **partition** of a set $S$ is a collection of non-empty, pairwise disjoint subsets whose union is $S$: every member of $S$ lies in exactly one piece. With indexed notation, pieces $P_1, \dots, P_k$ partition $S$ when $P_i \cap P_j = \varnothing$ for $i \neq j$ and $\bigcup_{i=1}^{k} P_i = S$.

A training, validation and test split of a data set is a partition: no example is in two pieces, and none is lost. The set $\{1, 2, 3, 4, 5\}$ is partitioned by $\{1, 3\}$, $\{2, 4\}$ and $\{5\}$. The collection $\{1, 2\}$, $\{2, 3\}$ and $\{4, 5\}$ is not a partition because $2$ appears twice, and $\{1, 2\}$, $\{3, 4\}$ is not one because $5$ is lost.

For many sets at once, $\bigcup_{i=1}^{n} A_i$ collects what lies in at least one $A_i$, and $\bigcap_{i=1}^{n} A_i$ keeps what lies in every one. They are to sets what $\sum$ is to numbers.

```check
question: 'Which collection is a partition of $\{1, 2, 3, 4, 5\}$?'
choices:
  - '$\{1, 2\}$, $\{2, 3\}$, $\{4, 5\}$'
  - '$\{1, 2\}$, $\{3, 4\}$'
  - '$\{1, 3\}$, $\{2, 4\}$, $\{5\}$'
  - '$\{1, 2, 3\}$, $\{4, 5\}$, $\varnothing$'
answer: 2
explanation: 'The third collection has non-empty pieces that do not overlap and together cover all five numbers. The first overlaps at $2$, the second loses $5$, and the fourth contains the empty set, which is not allowed as a piece.'
```

## The power set

The **power set** $\mathcal{P}(A)$ is the set of all subsets of $A$, including $\varnothing$ and $A$ itself. For $A = \{a, b\}$,

$$\mathcal{P}(A) = \{\varnothing, \{a\}, \{b\}, \{a, b\}\}$$

Each subset is decided by asking, for each member, "in or out?". With $n$ members that is $n$ independent yes or no choices, so $|\mathcal{P}(A)| = 2^n$, which is why the notation $2^A$ is also used. A set of $3$ features has $2^3 = 8$ subsets of features, and a set of $30$ features has over a billion. This explosion is why feature selection cannot simply try every subset.

```check
question: 'How many subsets does a set with $5$ members have, counting $\varnothing$ and the set itself?'
answer: "32"
explanation: 'Each of the $5$ members is either in or out of a subset, giving $2^5 = 32$ choices.'
```

## Set operations are mask operations

A boolean array marks which positions satisfy a condition, and that is exactly a subset of the positions. Let `x = [2, 5, 8, 11, 14]` and consider two conditions, "greater than $4$" and "even":

| position | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| $x$ | 2 | 5 | 8 | 11 | 14 |
| $a$ = greater than 4 | F | T | T | T | T |
| $b$ = even | T | F | T | F | T |
| $a$ and $b$ (intersection) | F | F | T | F | T |
| $a$ or $b$ (union) | T | T | T | T | T |
| not $a$ (complement) | T | F | F | F | F |
| $a$ and not $b$ (difference) | F | T | F | T | F |

In NumPy these are `a & b`, `a | b`, `~a` and `a & ~b`, and the symmetric difference is `a ^ b`. Selecting rows with a mask, `X[a & b]`, keeps exactly the examples in the intersection. De Morgan's laws hold for masks too: `~(a | b)` equals `~a & ~b`, which is how you can rewrite a filter to be cheaper or easier to read.

```check
question: 'With masks $a = (T, T, F, F)$ and $b = (T, F, T, F)$, what is $a \land \neg b$, read position by position?'
choices:
  - '$(F, T, F, F)$'
  - '$(T, F, F, F)$'
  - '$(F, F, T, F)$'
  - '$(T, T, T, F)$'
answer: 0
explanation: 'Position by position: $\neg b = (F, T, F, T)$, and "and" with $a$ keeps $T$ only where both are true, which is the second position only. This is the set difference $A \setminus B$ as a mask.'
```

## Where this shows up

Filtering a data set (rows that are in one class and missing no features), defining events in probability, and writing the constraints of an optimisation problem all use these operations. In the next lesson you build sets of pairs and tuples, the shape of data sets and parameter grids.
