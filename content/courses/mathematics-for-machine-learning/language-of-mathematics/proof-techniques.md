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

Statements that have been proved get names by importance. A **theorem** is a main result, a **lemma** is a stepping stone toward one, a **proposition** is a result of lesser rank, and a **corollary** follows quickly from another result. A **conjecture** is a claim not yet proved. The end of a proof is marked by $\blacksquare$ or an empty square $\square$ (older texts write Q.E.D.). The abbreviation "w.l.o.g." means "without loss of generality": a simplifying choice that does not affect the argument, such as assuming $a \le b$ when the roles of $a$ and $b$ are symmetric.

## Direct proof

To prove "if $P$ then $Q$", assume $P$ and reason forward until you reach $Q$.

**Claim.** The mean squared error $\tfrac{1}{n} \sum_{i=1}^{n} (y_i - \hat{y}_i)^2$ is never negative, for any $n \ge 1$.

*Proof.* Each error $y_i - \hat{y}_i$ is a real number, and the square of a real number is at least $0$. A sum of numbers that are each at least $0$ is at least $0$, and dividing by $n > 0$ keeps it so. $\blacksquare$

The recipe is: unfold the definitions, do the algebra, and fold the definition back up. An algebraic example in the same style: if $a = 2m$ and $b = 2n$ are even, then $a + b = 2(m + n)$ is even.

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
  - 'Write $n^2 = 2m$, so $n = \sqrt{2m}$, which is even.'
answer: 1
explanation: 'The contrapositive is equivalent to the claim and starts from a concrete form $n = 2k + 1$. The converse is a different statement, a few examples are not a proof, and the last option is not a valid argument: it simply asserts that $\sqrt{2m}$ is even, with nothing to justify the step.'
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

To disprove a statement of the form $\forall x,\ P(x)$, you need only one $x$ for which $P(x)$ is false, a **counterexample**. The negation rule from the quantifiers lesson says exactly this. Consider the claim "if a model's training loss goes down, its accuracy does not go down". Take three positive examples whose predicted probabilities of the positive class are $(0.51, 0.51, 0.01)$, with predictions above $0.5$ counted as positive. The accuracy is $\tfrac{2}{3}$ and the mean log loss $-\tfrac{1}{3}\sum_i \ln p_i$ is about $1.98$. After an update the probabilities are $(0.49, 0.49, 0.45)$: the loss has fallen to about $0.74$, yet no example is classified correctly any more, so the accuracy is $0$. The claim is false.

No number of confirming examples proves a universal claim over an infinite or unchecked domain, but one counterexample refutes it. Over a small finite set you can instead check every member, which is a proof by exhaustion.

The reverse holds for existence. To prove $\exists x,\ P(x)$ a single example, a **constructive** proof, is enough. Some existence proofs show that something must exist without constructing it, which is called **non-constructive**: for instance, "among any $13$ people, two share a birth month" shows that a pair exists without saying who it is.

```check
question: 'The claim is "if a model''s training loss decreases, its accuracy does not decrease". Which before-and-after pair of (loss, accuracy) is a counterexample?'
choices:
  - 'Loss $1.0 \to 0.9$, accuracy $0.7 \to 0.8$'
  - 'Loss $1.0 \to 0.7$, accuracy $0.8 \to 0.6$'
  - 'Loss $1.0 \to 1.2$, accuracy $0.8 \to 0.6$'
  - 'Loss $1.0 \to 1.1$, accuracy $0.8 \to 0.9$'
answer: 1
explanation: 'A counterexample makes the hypothesis true and the conclusion false: the loss decreases while the accuracy decreases, which is the second pair. The first pair satisfies the claim, and in the third and fourth pairs the loss increases, so the hypothesis is false and the claim is not tested.'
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

**Claim.** Every integer $n \ge 2$ is a product of primes (a prime counts as a product of one prime).

*Proof.* Assume the claim holds for every integer from $2$ up to $k$, and consider $k + 1$. If $k + 1$ is prime, we are done. Otherwise $k + 1 = ab$ with $2 \le a, b \le k$, and by the hypothesis each of $a$ and $b$ is a product of primes, so $k + 1$ is too. The base case $n = 2$ is prime. $\blacksquare$

Ordinary induction would not be enough here, because the factors $a$ and $b$ are not $k$ itself.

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
