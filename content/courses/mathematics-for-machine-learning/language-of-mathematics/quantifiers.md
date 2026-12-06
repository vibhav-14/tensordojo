---
slug: quantifiers
title: "For all and there exists"
summary: "Read and negate statements with universal and existential quantifiers, see why the order of nested quantifiers matters, and parse quantified definitions such as the limit of a sequence."
estimated_minutes: 15
prerequisites: [implication-and-equivalence]
notation: [for-all, there-exists, exists-unique, not-exists]
---

A predicate such as $x^2 \ge 0$ becomes a statement only when $x$ is given a value. Quantifiers are the other way to turn a predicate into a statement: instead of choosing $x$, you say how many values of $x$ must satisfy it. Two of them carry nearly all the weight, and the key skill is reading them in order.

## The two quantifiers

The **universal quantifier** $\forall$ reads "for all" or "for every". The statement

$$\forall x \in S,\ P(x)$$

says that $P(x)$ is true for every member $x$ of $S$. A single member that fails makes the whole statement false. For instance, $\forall x \in \mathbb{R},\ x^2 \ge 0$ is true.

The **existential quantifier** $\exists$ reads "there exists". The statement

$$\exists x \in S,\ P(x)$$

says that at least one member of $S$ makes $P(x)$ true. A single witness makes it true, and it is false only if every member fails. So $\exists x \in \mathbb{R},\ x^2 = 2$ is true (take $x = \sqrt{2}$), while $\exists x \in \mathbb{R},\ x^2 = -1$ is false.

Always name the set being quantified over. "$\forall x,\ x^2 \ge 0$" is true over the reals, and the same sentence over the complex numbers makes no sense, since complex numbers are not ordered in that way. Two variants are common:

- $\exists!\,x,\ P(x)$ means exactly one $x$ works: $\exists!\,x \in \mathbb{R},\ 2x = 6$ is true because only $x = 3$ works.
- $\nexists\,x,\ P(x)$ means no $x$ works, the same as $\forall x,\ \neg P(x)$.

On a finite set the quantifiers are a loop: $\forall$ is `all(...)` and $\exists$ is `any(...)`. Over $S = \{1, 2, 3\}$, $\forall x \in S,\ P(x)$ is $P(1) \land P(2) \land P(3)$ and $\exists x \in S,\ P(x)$ is $P(1) \lor P(2) \lor P(3)$.

```check
question: 'Which of these statements is true?'
choices:
  - '$\forall x \in \mathbb{R},\ x > 0$'
  - '$\exists x \in \mathbb{R},\ x^2 = -4$'
  - '$\exists! \, x \in \mathbb{R},\ 2x = 6$'
  - '$\forall x \in \mathbb{Z},\ x^2 > x$'
answer: 2
explanation: 'The equation $2x = 6$ has exactly one solution, $x = 3$. The first statement fails at $x = 0$, the second has no real solution, and the fourth fails at $x = 0$ and $x = 1$, where $x^2 = x$.'
```

## Negating a quantified statement

To refute "everyone passed", you need one person who did not. To refute "someone passed", you need to show that nobody did. In symbols:

$$\neg\big(\forall x,\ P(x)\big) \equiv \exists x,\ \neg P(x) \qquad \neg\big(\exists x,\ P(x)\big) \equiv \forall x,\ \neg P(x)$$

Negation flips the quantifier and pushes the negation inward. These are De Morgan's laws for a possibly infinite "and" and "or". Take "every row of this grid has a red cell". Its negation is "some row has no red cell", with the quantifiers swapped and the condition negated, not "no row has a red cell", which is much stronger.

```check
question: 'What is the negation of "every example in the batch has a positive loss"?'
choices:
  - 'Every example in the batch has a non-positive loss.'
  - 'Some example in the batch has a non-positive loss.'
  - 'Some example in the batch has a positive loss.'
  - 'No example in the batch has a loss.'
answer: 1
explanation: 'Negating $\forall$ gives $\exists$, and the condition "positive" becomes "not positive", which means zero or negative. The first choice is too strong: a batch with one zero loss and several positive ones violates the original claim without every example having a non-positive loss.'
```

## Order matters

When quantifiers are nested, they are read left to right, and each later choice may depend on the earlier ones. Compare, over the real numbers,

$$\forall x\ \exists y,\ y > x \qquad\qquad \exists y\ \forall x,\ y > x$$

The first says that for every number there is a larger one, which is true: take $y = x + 1$. The second says that there is one number larger than every number, including itself, which is false. Same symbols, different order, opposite truth values. A second pair:

$$\forall x \in \mathbb{R}\ \exists y \in \mathbb{R},\ x + y = 0 \quad (\text{true: } y = -x) \qquad \exists y \in \mathbb{R}\ \forall x \in \mathbb{R},\ x + y = 0 \quad (\text{false})$$

In the true versions, $y$ is allowed to depend on $x$. In the false versions a single $y$ has to serve all $x$ at once. Swapping two adjacent quantifiers is safe only when they are of the same kind, so $\forall x\,\forall y$ equals $\forall y\,\forall x$. When they differ, $\exists y\,\forall x$ implies $\forall x\,\exists y$, but not the other way round.

```check
question: 'Over the real numbers, which statement is false?'
choices:
  - '$\forall x\ \exists y,\ y > x$'
  - '$\forall x\ \exists y,\ x + y = 0$'
  - '$\exists y\ \forall x,\ y > x$'
  - '$\forall x\ \forall y,\ x + y = y + x$'
answer: 2
explanation: 'The third statement claims a single number $y$ larger than every $x$, including $x = y$ itself, which is impossible. In each of the other statements the later variable may depend on the earlier ones, or the order does not matter, and they are true.'
```

## Reading a quantified definition

Definitions in analysis and learning theory stack quantifiers. The statement "the sequence $a_1, a_2, \dots$ converges to $L$" is defined as

$$\forall \varepsilon > 0\ \exists N \in \mathbb{N}\ \forall n \ge N,\ |a_n - L| < \varepsilon$$

Read it as a game. An opponent picks any tolerance $\varepsilon > 0$, however small. You must answer with a cutoff $N$, which may depend on $\varepsilon$. Then from the cutoff onwards, every term must lie within $\varepsilon$ of $L$. For $a_n = \tfrac{1}{n}$ and $L = 0$, the opponent picks $\varepsilon = 0.01$. You answer $N = 101$: for every $n \ge 101$, $\left|\tfrac{1}{n} - 0\right| = \tfrac{1}{n} \le \tfrac{1}{101} < 0.01$. For any $\varepsilon$ you can choose an integer $N > 1/\varepsilon$, so you always win, and the sequence converges to $0$.

The same game defines **continuity** of a function $f$ at a point $c$:

$$\forall \varepsilon > 0\ \exists \delta > 0\ \forall x,\ |x - c| < \delta \Rightarrow |f(x) - f(c)| < \varepsilon$$

The opponent picks a tolerance $\varepsilon$ for the output, and you answer with a tolerance $\delta$ for the input, which may depend on $\varepsilon$ (and on $c$). For $f(x) = 2x$ at $c = 0$, the answer $\delta = \varepsilon / 2$ always wins: if $|x| < \varepsilon / 2$ then $|2x - 0| < \varepsilon$. The implication inside is the conditional from the previous lesson.

Swapping the quantifiers in the limit definition to $\exists N\ \forall \varepsilon$ would demand one cutoff that works for all tolerances at once, a much stronger statement. The same shape appears in learning theory: "for every tolerance and every confidence level, there exists a number of samples after which the error is small with high probability" is a quantified claim, and its order tells you what the sample size is allowed to depend on.

```check
question: 'For the sequence $a_n = \tfrac{1}{n}$ with limit $L = 0$ and tolerance $\varepsilon = 0.1$, what is the smallest integer cutoff $N$ such that $|a_n - L| < \varepsilon$ for all $n \ge N$?'
answer: "11"
explanation: 'We need $\tfrac{1}{n} < 0.1$, which means $n > 10$. At $n = 10$ we get exactly $0.1$, which is not less than $0.1$, so the cutoff is $N = 11$.'
```

## Where this shows up

"For every distribution there exists an algorithm" and "there exists an algorithm that works for every distribution" are different claims, and the gap between them is the subject of whole theorems in learning theory. Reading the order of quantifiers is the habit that stops you from believing the stronger one when only the weaker one was proved. The next lesson shows how such statements are proved.
