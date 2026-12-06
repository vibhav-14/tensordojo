---
slug: proof-techniques
title: "How mathematical arguments work"
summary: "Recognise and write short direct proofs, proofs by contrapositive, contradiction and cases, inductive proofs and disproofs by counterexample, and know which technique suits which kind of statement."
estimated_minutes: 25
prerequisites: [quantifiers]
notation: [end-of-proof]
---

A proof is an argument that leaves no room for doubt: each line follows from definitions, from statements already proved, or from earlier lines. You will not need to invent proofs to use machine learning, but you will constantly need to read them, to see why a claim holds, which assumptions it uses and what would break it. This lesson names the common shapes and shows each on a small example.

## Words for statements

Statements that have been proved get names by importance. A **theorem** is a main result, a **lemma** is a stepping stone toward one, a **proposition** is a result of lesser rank, and a **corollary** follows quickly from another result. A **conjecture** is a claim not yet proved. The end of a proof is marked by $\blacksquare$ (older texts write Q.E.D.). The abbreviation "w.l.o.g." means "without loss of generality": a simplifying choice that does not affect the argument, such as assuming $a \le b$ when the roles of $a$ and $b$ are symmetric.

## Direct proof

To prove "if $P$ then $Q$", assume $P$ and reason forward until you reach $Q$.

**Claim.** The sum of two even integers is even.

*Proof.* Let $a$ and $b$ be even. By definition $a = 2m$ and $b = 2n$ for some integers $m$ and $n$. Then $a + b = 2m + 2n = 2(m + n)$, and $m + n$ is an integer, so $a + b$ is even. $\blacksquare$

The recipe is: unfold the definitions, do the algebra, and fold the definition back up.

## Proof by contrapositive

Since $P \Rightarrow Q$ is equivalent to $\neg Q \Rightarrow \neg P$, you may prove the second form. This helps when "not $Q$" gives you something concrete to work with.

**Claim.** If $n^2$ is even, then $n$ is even.

*Proof.* We prove the contrapositive: if $n$ is odd, then $n^2$ is odd. Let $n = 2k + 1$. Then $n^2 = 4k^2 + 4k + 1 = 2(2k^2 + 2k) + 1$, which is odd. $\blacksquare$

Starting from "$n^2$ is even" gives you almost nothing to unfold, while starting from "$n$ is odd" gives you a formula.

```check
question: 'To prove "if $n^2$ is even, then $n$ is even", which technique makes the argument easiest?'
choices:
  - 'Prove the converse instead.'
  - 'Prove the contrapositive: if $n$ is odd, then $n^2$ is odd.'
  - 'Check the claim for $n = 2, 4, 6$.'
  - 'Assume $n$ is odd and $n^2$ is even, and conclude both are even.'
answer: 1
explanation: 'The contrapositive is equivalent to the claim and starts from a concrete form $n = 2k + 1$. The converse is a different statement, a few examples are not a proof, and the last option assumes a contradictory situation without saying that a contradiction is the goal.'
```

## Proof by contradiction

To prove a statement $S$, assume $\neg S$ and derive something impossible, such as a statement and its negation. Then $\neg S$ cannot hold, so $S$ does.

**Claim.** There is no smallest positive rational number.

*Proof.* Suppose $r$ were the smallest positive rational number. Then $\tfrac{r}{2}$ is also a positive rational number, and $\tfrac{r}{2} < r$. This contradicts the choice of $r$ as the smallest. $\blacksquare$

The argument from the number systems lesson that $\sqrt{2}$ is not rational is also a proof by contradiction: assume $\sqrt{2} = p/q$ in lowest terms, and deduce that both $p$ and $q$ are even.

## Proof by cases

When a statement is hard in general but easy under each of a few exhaustive cases, split the cases.

**Claim.** For every integer $n$, the number $n(n + 1)$ is even.

*Proof.* Either $n$ is even or $n$ is odd. If $n$ is even, then $n(n + 1)$ has the even factor $n$, so it is even. If $n$ is odd, then $n + 1$ is even, so $n(n + 1)$ has an even factor. In both cases the product is even. $\blacksquare$

Make sure the cases cover everything. The classic slip is to treat only the cases that look typical.

## Counterexamples

To disprove a statement of the form $\forall x,\ P(x)$, you need only one $x$ for which $P(x)$ is false, a **counterexample**. The negation rule from the quantifiers lesson says exactly this. Consider the claim "if $x^2 > x$ then $x > 1$". Take $x = -1$: then $x^2 = 1 > -1 = x$, but $x > 1$ is false. So the claim is false. No number of confirming examples proves a universal claim, but one counterexample refutes it.

The reverse holds for existence. To prove $\exists x,\ P(x)$ a single example, a **constructive** proof, is enough. Some existence proofs show that something must exist without constructing it, which is called **non-constructive**: for instance, "among any $13$ people, two share a birth month" shows that a pair exists without saying who it is.

```check
question: 'Which single value of $x$ shows that the claim "if $x^2 > x$ then $x > 1$" is false?'
choices:
  - '$x = 2$'
  - '$x = 1$'
  - '$x = -1$'
  - '$x = 0$'
answer: 2
explanation: 'For $x = -1$ the hypothesis $x^2 = 1 > -1 = x$ is true, but the conclusion $x > 1$ is false. For $x = 2$ both parts are true, and for $x = 1$ and $x = 0$ the hypothesis $x^2 > x$ is false, so those values do not violate an implication.'
```

## Mathematical induction

Induction proves a statement $P(n)$ for every integer $n \ge 1$ in two steps:

1. **Base case.** Show $P(1)$.
2. **Inductive step.** Show that for every $k \ge 1$, if $P(k)$ holds (the *inductive hypothesis*), then $P(k + 1)$ holds.

Together they give a chain of dominoes: $P(1)$ is true, so $P(2)$ is true, so $P(3)$ is true, and so on.

**Claim.** $1 + 2 + \dots + n = \dfrac{n(n + 1)}{2}$ for every $n \ge 1$.

*Proof.* For $n = 1$ the left side is $1$ and the right side is $\tfrac{1 \cdot 2}{2} = 1$. Now assume the formula holds for $k$. Then

$$1 + 2 + \dots + k + (k + 1) = \frac{k(k + 1)}{2} + (k + 1) = \frac{k(k + 1) + 2(k + 1)}{2} = \frac{(k + 1)(k + 2)}{2}$$

which is the formula for $n = k + 1$. $\blacksquare$

**Strong induction** lets the inductive step use all of $P(1), \dots, P(k)$ instead of only $P(k)$. It suits statements where the case $k + 1$ depends on several earlier cases.

Induction goes naturally with **recursive definitions**, where each term is defined by earlier ones. Let $a_0 = 1$ and $a_{k+1} = 2a_k$. Then $a_n = 2^n$ for every $n \ge 0$, by induction: the base case is $a_0 = 1 = 2^0$, and if $a_k = 2^k$ then $a_{k+1} = 2 \cdot 2^k = 2^{k+1}$.

```check
question: 'Using the formula proved above, what is $1 + 2 + \dots + 10$?'
answer: "55"
explanation: 'Put $n = 10$ in $\tfrac{n(n + 1)}{2}$ to get $\tfrac{10 \cdot 11}{2} = 55$. Adding the ten terms directly gives the same total.'
```

```check
question: 'In a proof by induction of $P(n)$ for all $n \ge 1$, what does the inductive step have to show?'
choices:
  - '$P(k)$ is true for a specific value of $k$.'
  - 'For every $k \ge 1$, if $P(k)$ is true then $P(k + 1)$ is true.'
  - '$P(k + 1)$ is true, with no other assumption.'
  - '$P(k)$ is true for every $k$ at once.'
answer: 1
explanation: 'The step is a conditional that links one case to the next, and the base case supplies the first domino. Proving $P(k)$ for every $k$ at once would be the whole claim, which is what induction is built to avoid assuming.'
```

## Where this shows up

You meet these shapes whenever you read a derivation. Induction proves formulas that involve $n$ terms and statements about layers of a network or steps of an algorithm. Contradiction and counterexamples show why an assumption in a theorem cannot be dropped. And the habit of writing "assume $P$; then ..." keeps your own derivations honest. The last lesson of this module introduces the notation for how fast costs grow.
