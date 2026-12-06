---
slug: logic-and-boolean-algebra
title: "Statements, connectives and boolean algebra"
summary: "Recognise statements and predicates, combine them with not, and, or and xor, evaluate them with truth tables and simplify them with the laws of boolean algebra."
estimated_minutes: 20
prerequisites: [set-operations]
notation: [negation, conjunction, disjunction, exclusive-or, true-symbol, false-symbol]
---

Definitions, theorems and conditions in code are all built from statements joined by words like "and", "or" and "not". Mathematics gives these words exact meanings so that a long condition can be checked, rewritten and simplified without guessing. Everything here has a twin in the set operations you already know, and a third twin in the boolean arrays of NumPy.

## Statements and predicates

A **statement** (or proposition) is a sentence that is definitely true or definitely false. "$7$ is prime" is a true statement, "$2 + 2 = 5$" is a false one, and "add the numbers" is not a statement at all.

A **predicate** has free variables and becomes a statement once they are given values. "$x > 3$" is neither true nor false until $x$ is chosen: it is true for $x = 5$ and false for $x = 1$. A predicate defines a set, the set of inputs that make it true, which is how set-builder notation works: $\{x \in \mathbb{R} \mid x > 3\}$. A model's decision "is this email spam?" is a predicate on emails.

## Connectives

Four operations build new statements from old ones. Write $T$ for true and $F$ for false.

- **Negation** $\neg P$ ("not $P$") is true exactly when $P$ is false.
- **Conjunction** $P \land Q$ ("$P$ and $Q$") is true when both are true.
- **Disjunction** $P \lor Q$ ("$P$ or $Q$") is true when at least one is true. Mathematical "or" is inclusive: it is also true when both hold.
- **Exclusive or** $P \oplus Q$ is true when exactly one of them is true.

A **truth table** lists the value of an expression for every combination of values of its variables:

| $P$ | $Q$ | $\neg P$ | $P \land Q$ | $P \lor Q$ | $P \oplus Q$ |
|---|---|---|---|---|---|
| T | T | F | T | T | F |
| T | F | F | F | T | T |
| F | T | T | F | T | T |
| F | F | T | F | F | F |

With $n$ variables there are $2^n$ rows, one per way of assigning true or false, the same count as the subsets of an $n$-element set.

The set operations are these connectives in disguise. If $P(x)$ means "$x \in A$" and $Q(x)$ means "$x \in B$", then $x \in A \cap B$ is $P \land Q$, $x \in A \cup B$ is $P \lor Q$, $x \in A^c$ is $\neg P$ and $x \in A \triangle B$ is $P \oplus Q$.

```check
question: 'For which values of $P$ and $Q$ is $P \oplus Q$ false?'
choices:
  - 'Only when both are true.'
  - 'Only when both are false.'
  - 'When both are true, or both are false.'
  - 'Never.'
answer: 2
explanation: 'Exclusive or is true when exactly one of the two statements is true, so it is false when they have the same value: both true or both false. The inclusive "or" differs only in the first case, where it is true.'
```

## Tautologies and contradictions

A statement that is true for every assignment of its variables is a **tautology**, written equal to $\top$. A statement that is false for every assignment is a **contradiction**, equal to $\bot$. Two examples:

$$P \lor \neg P \equiv \top \qquad P \land \neg P \equiv \bot$$

Every value of $P$ is true or false and never both, so the first is always true and the second never is. Two expressions are **logically equivalent**, written with $\equiv$, if they have the same truth table.

### Worked example

Show that $(P \lor Q) \land \neg(P \land Q)$ is equivalent to $P \oplus Q$. Evaluate it row by row, in the order $(T,T), (T,F), (F,T), (F,F)$:

- $(T, T)$: $(T) \land \neg(T) = T \land F = F$
- $(T, F)$: $(T) \land \neg(F) = T \land T = T$
- $(F, T)$: $(T) \land \neg(F) = T \land T = T$
- $(F, F)$: $(F) \land \neg(F) = F \land T = F$

The column $F, T, T, F$ is the column of $P \oplus Q$. In words: "at least one, but not both".

## Laws of boolean algebra

Like arithmetic, the connectives obey rules that let you rewrite an expression without a truth table:

| Law | Statement |
|---|---|
| commutative | $P \land Q \equiv Q \land P$, $\ P \lor Q \equiv Q \lor P$ |
| associative | $(P \land Q) \land R \equiv P \land (Q \land R)$, and the same for $\lor$ |
| distributive | $P \land (Q \lor R) \equiv (P \land Q) \lor (P \land R)$ |
| distributive | $P \lor (Q \land R) \equiv (P \lor Q) \land (P \lor R)$ |
| De Morgan | $\neg(P \lor Q) \equiv \neg P \land \neg Q$, $\ \neg(P \land Q) \equiv \neg P \lor \neg Q$ |
| absorption | $P \lor (P \land Q) \equiv P$, $\ P \land (P \lor Q) \equiv P$ |
| double negation | $\neg\neg P \equiv P$ |
| identity | $P \land \top \equiv P$, $\ P \lor \bot \equiv P$ |

Absorption is easy to see in words: "$P$, or both $P$ and $Q$" is just "$P$", because the second option is a special case of the first. De Morgan's laws are the logic version of the set laws $(A \cup B)^c = A^c \cap B^c$. Negating "it is cold or it rains" gives "it is not cold and it does not rain".

Use them to simplify. Take $(P \land Q) \lor (P \land \neg Q)$. Pulling out the common factor with the distributive law gives $P \land (Q \lor \neg Q)$, which is $P \land \top$, which is $P$. The result says that the value of $Q$ never mattered.

```check
question: 'Which expression is equivalent to $\neg(P \lor Q)$?'
choices:
  - '$\neg P \lor \neg Q$'
  - '$\neg P \land \neg Q$'
  - '$P \land Q$'
  - '$\neg P \land Q$'
answer: 1
explanation: 'De Morgan''s law says the negation of an "or" is the "and" of the negations: neither $P$ nor $Q$ holds. The expression $\neg P \lor \neg Q$ is the negation of $P \land Q$, which is a different statement.'
```

```check
question: 'How many rows does a truth table need for an expression with $3$ variables?'
answer: "8"
explanation: 'Each variable is independently true or false, giving $2 \cdot 2 \cdot 2 = 2^3 = 8$ combinations.'
```

## Boolean tensors and logic gates

A boolean array stores a truth value per element, so a whole truth table can be computed at once. With `P = [True, True, False, False]` and `Q = [True, False, True, False]`, the NumPy expression `P ^ Q` gives `[False, True, True, False]`, the exclusive-or column, in one step. The operators `&`, `|`, `~` and `^` are conjunction, disjunction, negation and exclusive or applied element by element.

The same functions are the logic gates of digital hardware (AND, OR, NOT, XOR), and they appear in learning too. A single linear classifier can learn AND and OR of two binary inputs, but no single linear classifier can compute XOR, whose true cases $(T, F)$ and $(F, T)$ sit on opposite corners of a square with the false cases on the other two. This small fact is a classical reason for putting hidden layers in a network.

```check
question: 'How many assignments of $(P, Q)$ make $(P \land \neg Q) \lor (\neg P \land Q)$ true?'
answer: "2"
explanation: 'The first part is true only for $(T, F)$ and the second only for $(F, T)$. The expression is $P \oplus Q$, which is true in exactly two of the four rows.'
```

## Where this shows up

Boolean masks filter data, and the conditions in code (`if` statements, data-validation rules, query filters) are statements built from these connectives. In the next lesson we add the most important connective of all, the one behind every theorem: "if ... then".
