---
slug: implication-and-equivalence
title: "If, only if and if and only if"
summary: "Read conditional statements correctly, tell a conditional from its converse, inverse and contrapositive, and recognise necessary and sufficient conditions in theorem statements."
estimated_minutes: 15
prerequisites: [logic-and-boolean-algebra]
notation: [implies, implied-by, if-and-only-if, therefore]
---

Almost every theorem has the shape "if this, then that". The sentence looks harmless, and it is the most frequently misread piece of mathematical English. This lesson fixes what it says, what it does not say, and which nearby statements say the same thing.

## The conditional

The statement $P \Rightarrow Q$, read "$P$ implies $Q$" or "if $P$ then $Q$", is false in exactly one situation: $P$ is true and $Q$ is false. Its truth table is

| $P$ | $Q$ | $P \Rightarrow Q$ |
|---|---|---|
| T | T | T |
| T | F | F |
| F | T | T |
| F | F | T |

The last two rows surprise people. When $P$ is false the promise "if $P$ then $Q$" has not been put to the test, so it is not broken, and the statement counts as true. Consider "if it rains, the match is cancelled" on a sunny day: nobody has been lied to. Because of this, $P \Rightarrow Q$ is logically equivalent to $\neg P \lor Q$, which you can verify row by row.

The statement $P \Rightarrow Q$ asserts that $Q$ holds whenever $P$ does. It says nothing about $Q$ when $P$ fails. For example, $x > 2 \Rightarrow x^2 > 4$ is true. At $x = 1$, where the condition fails, the conclusion $1 > 4$ is also false, and the implication is still true.

## Converse, inverse and contrapositive

Three relatives of $P \Rightarrow Q$ appear constantly:

| Name | Form | Equivalent to the original? |
|---|---|---|
| converse | $Q \Rightarrow P$ | no |
| inverse | $\neg P \Rightarrow \neg Q$ | no |
| contrapositive | $\neg Q \Rightarrow \neg P$ | yes |

Take $P$: "$x > 2$" and $Q$: "$x^2 > 4$" over the real numbers.

- The original, $x > 2 \Rightarrow x^2 > 4$, is true.
- The converse, $x^2 > 4 \Rightarrow x > 2$, is false: $x = -3$ has $x^2 = 9 > 4$ but $x > 2$ fails.
- The inverse, $x \le 2 \Rightarrow x^2 \le 4$, is false for the same reason, again with $x = -3$.
- The contrapositive, $x^2 \le 4 \Rightarrow x \le 2$, is true: if $x^2 \le 4$ then $-2 \le x \le 2$.

The contrapositive always has the same truth value as the original, because both are false in the single case where $P$ is true and $Q$ is false. That makes it a useful tool: to prove "if $P$ then $Q$" you may instead prove "if not $Q$ then not $P$". The converse and the inverse can differ in truth value, and confusing a statement with its converse is a classic error, called affirming the consequent.

```check
question: 'The statement is "if a model overfits, then its training accuracy exceeds its validation accuracy". Which statement is its contrapositive?'
choices:
  - 'If training accuracy exceeds validation accuracy, then the model overfits.'
  - 'If a model does not overfit, then training accuracy does not exceed validation accuracy.'
  - 'If training accuracy does not exceed validation accuracy, then the model does not overfit.'
  - 'If a model overfits, then training accuracy does not exceed validation accuracy.'
answer: 2
explanation: 'The contrapositive negates both parts and swaps them: $\neg Q \Rightarrow \neg P$. The first choice is the converse, the second is the inverse, and the fourth keeps the hypothesis but denies the conclusion.'
```

```check
question: 'Is the statement $F \Rightarrow T$ (a false hypothesis and a true conclusion) true or false? Answer "true" or "false".'
answer: "true"
accept: ["t"]
explanation: 'An implication is false only when the hypothesis is true and the conclusion is false. Here the hypothesis is false, so the promise is never tested and the implication holds.'
```

## Biconditionals

When both directions hold, we write $P \Leftrightarrow Q$, read "$P$ if and only if $Q$", often shortened to "iff". It means $(P \Rightarrow Q) \land (Q \Rightarrow P)$, which is true exactly when $P$ and $Q$ have the same truth value. For example, $x > 2 \Leftrightarrow x - 2 > 0$ is true for every real $x$, while $x > 2 \Leftrightarrow x^2 > 4$ is not, because of $x = -3$.

Two expressions with $\Leftrightarrow$ between them that holds for every value of the variables are logically equivalent. Many definitions are really biconditionals even when written with a bare "if": "a set is *convex* if the segment between any two of its points lies inside it" means iff, because a definition fixes what the word means in both directions.

## Necessary and sufficient

For the statement $P \Rightarrow Q$:

- $P$ is a **sufficient** condition for $Q$: having $P$ is enough to get $Q$.
- $Q$ is a **necessary** condition for $P$: you cannot have $P$ without $Q$.

"Being a square is sufficient for being a rectangle, and being a rectangle is necessary for being a square." The words "only if" mark the necessary side, so $P$ only if $Q$ means $P \Rightarrow Q$. A biconditional says each is necessary and sufficient for the other.

In machine learning texts: differentiability is sufficient for continuity (differentiable $\Rightarrow$ continuous) but not necessary, since $|x|$ is continuous without being differentiable at $0$. For a differentiable convex function on all of $\mathbb{R}^n$, a point with zero gradient is a global minimiser and a global minimiser has zero gradient, so a zero gradient is necessary and sufficient. For a differentiable function on all of $\mathbb{R}^n$ that is not convex, a zero gradient is necessary at a minimiser but not sufficient: $f(x) = x^3$ has zero slope at $0$, which is not a minimum.

```check
question: 'Which statement about $x$ is true for every real $x$?'
choices:
  - '$x^2 > 4 \Rightarrow x > 2$'
  - '$x > 2 \Rightarrow x^2 > 4$'
  - '$x^2 > 4 \Leftrightarrow x > 2$'
  - '$x \le 2 \Rightarrow x^2 \le 4$'
answer: 1
explanation: 'If $x > 2$ then $x^2 > 4$, so the second statement holds. The value $x = -3$ refutes each of the others: it has $x^2 = 9 > 4$ while $x > 2$ is false, which breaks the first and third statements, and it has $x \le 2$ while $x^2 \le 4$ is false, which breaks the fourth.'
```

```check
question: 'The sentence "a number is divisible by $6$ only if it is even" is the same as which implication?'
choices:
  - 'even $\Rightarrow$ divisible by $6$'
  - 'divisible by $6$ $\Rightarrow$ even'
  - 'even $\Leftrightarrow$ divisible by $6$'
  - 'not even $\Rightarrow$ divisible by $6$'
answer: 1
explanation: '"$P$ only if $Q$" means $P \Rightarrow Q$. Here $P$ is "divisible by $6$" and $Q$ is "even". The converse is false, since $4$ is even and not divisible by $6$.'
```

## Therefore

The symbol $\therefore$ means "therefore" and introduces a conclusion drawn from the lines above. In a chain of reasoning, each step should follow from the earlier ones by an implication you could justify. Here is a chain proving $x > 2 \Rightarrow x^2 > 4$:

- Assume $x > 2$.
- $\therefore\ x - 2 > 0$.
- Also $x > 2 > -2$, $\therefore\ x + 2 > 0$.
- A product of two positive numbers is positive, $\therefore\ (x - 2)(x + 2) = x^2 - 4 > 0$.
- $\therefore\ x^2 > 4$.

## Where this shows up

Convergence theorems state sufficient conditions ("if the step size is small enough and the loss is smooth, then gradient descent converges"), and a careful reader never silently reverses them. If those conditions fail, the theorem says nothing, and the algorithm may still work. The next lesson adds the quantifiers that most theorems also contain.
