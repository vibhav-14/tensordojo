---
slug: probability-foundations
title: "Outcomes, events and the rules of probability"
summary: "Describe a random experiment with a sample space and events, apply the axioms and the complement and inclusion-exclusion rules, count outcomes with permutations and combinations, and contrast frequentist and Bayesian readings of probability."
estimated_minutes: 19
prerequisites: [set-operations, summation-and-product-notation]
labs: [set-operations]
notation: [sample-space, probability-of-event, factorial, binomial-coefficient]
---

A trained model never gives the same answer to every input, a data loader never shuffles the same way twice, and a sensor reading is never exactly the true value. Probability is the language for reasoning about all of these. This lesson builds it from three ingredients: the set of things that can happen, the questions we ask about it, and a rule for assigning numbers.

## Outcomes, sample spaces and events

A **random experiment** is a process whose result cannot be predicted with certainty. Each possible result is an **outcome**, and the set of all outcomes is the **sample space** $\Omega$ (omega).

Suppose an image classifier labels a photo as one of three things, so

$$\Omega = \{\text{cat}, \text{dog}, \text{bird}\}$$

An **event** is any subset of $\Omega$: a collection of outcomes we care about together. "The label is not a cat" is the event $\{\text{dog}, \text{bird}\}$. We say an event *occurs* when the outcome that actually happened is a member of it. Because events are sets, everything from the set-operations lesson applies:

- $A \cup B$ occurs when $A$ or $B$ (or both) occurs;
- $A \cap B$ occurs when both occur;
- the complement $A^c = \Omega \setminus A$ occurs exactly when $A$ does not;
- $A$ and $B$ are **disjoint** (mutually exclusive) when $A \cap B = \emptyset$.

The whole of $\Omega$ is the *certain* event and $\emptyset$ the *impossible* one.

## The axioms

A **probability** is a function $P$ that assigns a number $P(A)$ to each event $A$ and obeys three rules. Some texts write $\Pr(A)$ instead; it is the same thing.

1. $P(A) \ge 0$ for every event.
2. $P(\Omega) = 1$.
3. If $A_1, A_2, \dots$ are pairwise disjoint, then $P(A_1 \cup A_2 \cup \cdots) = P(A_1) + P(A_2) + \cdots$.

Everything else follows from these. For the classifier, suppose $P(\text{cat}) = 0.5$, $P(\text{dog}) = 0.3$ and $P(\text{bird}) = 0.2$. These are non-negative and add to $1$, so they define a valid probability, and rule 3 gives the probability of any event by adding up its outcomes: $P(\{\text{dog}, \text{bird}\}) = 0.3 + 0.2 = 0.5$.

### Rules that follow

**Complement.** $A$ and $A^c$ are disjoint and their union is $\Omega$, so $P(A) + P(A^c) = 1$:

$$P(A^c) = 1 - P(A)$$

This is the most useful shortcut in the subject: when "at least one" is hard to count, compute "none" and subtract. It also gives $P(\emptyset) = 1 - P(\Omega) = 0$.

**Monotonicity.** If $A \subseteq B$ then $P(A) \le P(B)$, and every probability lies in $[0, 1]$.

**Inclusion-exclusion.** For any two events,

$$P(A \cup B) = P(A) + P(B) - P(A \cap B)$$

Adding $P(A)$ and $P(B)$ counts the overlap $A \cap B$ twice, so one copy is removed. When $A$ and $B$ are disjoint the last term is $0$ and rule 3 is recovered.

**A worked example.** A table of 100 training rows has missing values in places: 18 rows lack an age, 12 lack an income and 5 lack both. Pick a row uniformly at random. Let $A$ be "age missing" and $B$ "income missing". Then $P(A) = 0.18$, $P(B) = 0.12$ and $P(A \cap B) = 0.05$, so

$$P(A \cup B) = 0.18 + 0.12 - 0.05 = 0.25$$

A quarter of the rows have at least one gap. Dropping those rows would leave $75$ of the $100$.

The lab below shades the union and intersection of two overlapping sets on a Venn diagram, which is the picture behind inclusion-exclusion.

```lab
key: set-operations
```

```check
question: 'Events $A$ and $B$ satisfy $P(A) = 0.6$, $P(B) = 0.5$ and $P(A \cup B) = 0.8$. What is $P(A \cap B)$?'
answer: "0.3"
accept: [".3", "30%", "3/10"]
explanation: 'Rearrange inclusion-exclusion: $P(A \cap B) = P(A) + P(B) - P(A \cup B) = 0.6 + 0.5 - 0.8 = 0.3$.'
```

## Equally likely outcomes and counting

Some experiments have a finite $\Omega$ whose outcomes are equally likely: a shuffled dataset, a uniformly random mini-batch. Then rule 3 forces $P(\{\omega\}) = 1/|\Omega|$ and

$$P(A) = \frac{|A|}{|\Omega|}$$

Probability turns into counting. Two principles carry most of the load.

**Multiplication principle.** If a procedure has $k$ steps and step $i$ can be done in $n_i$ ways regardless of earlier choices, the whole procedure can be done in $n_1 n_2 \cdots n_k$ ways.

**Permutations.** An ordering of $n$ distinct items can be chosen in $n \cdot (n-1) \cdots 1 = n!$ ways (read "$n$ factorial", with $0! = 1$). Ordering just $k$ of the $n$ items gives

$$n(n-1)\cdots(n-k+1) = \frac{n!}{(n-k)!}$$

A leaderboard that shows the top $3$ of $8$ candidate models, in rank order, has $8 \cdot 7 \cdot 6 = 336$ possible displays.

**Combinations.** When only *which* items were chosen matters, not their order, each chosen set has been counted $k!$ times by the formula above, so

$$\binom{n}{k} = \frac{n!}{k!\,(n-k)!}$$

read "$n$ choose $k$". Useful facts: $\binom{n}{k} = \binom{n}{n-k}$ (choosing what to take is the same as choosing what to leave), $\binom{n}{0} = \binom{n}{n} = 1$, and $\sum_{k=0}^{n}\binom{n}{k} = 2^n$ (every subset of an $n$-element set has some size $k$). The last identity says that $5$ candidate features have $2^5 = 32$ possible feature subsets, of which $\binom{5}{2} = 10$ have exactly two features.

### A mini-batch example

A training set has $10$ examples, and a mini-batch of $4$ is drawn uniformly without replacement, so every $4$-element subset is equally likely. The number of possible batches is $\binom{10}{4} = 210$.

- *Is example #7 in the batch?* Batches containing it: choose the other $3$ members from the other $9$ examples, $\binom{9}{3} = 84$. So $P = 84/210 = 0.4$, which is just $4/10$: each example is equally likely to be picked.
- *Does the batch contain both of two known duplicates?* Choose the other $2$ members from the remaining $8$: $\binom{8}{2} = 28$, so $P = 28/210 = 2/15 \approx 0.133$.

The same counts work for any batch size and dataset size; they only need $n!$ to be computed carefully. For large $n$ the factorials overflow long before the coefficient does, so code computes $\binom{n}{k}$ as a running product of $k$ ratios.

```check
question: 'A team picks $2$ of $6$ candidate features to test first. Order does not matter. How many different pairs are possible?'
answer: "15"
explanation: '$\binom{6}{2} = \frac{6 \cdot 5}{2 \cdot 1} = 15$. Counting ordered pairs gives $6 \cdot 5 = 30$, but each unordered pair appears twice, once in each order.'
```

## What does probability mean?

The axioms say how probabilities behave, not what they are. Two readings dominate.

- **Frequentist.** $P(A)$ is the long-run fraction of repetitions of the experiment in which $A$ occurs. "This classifier is right with probability $0.8$" means that on a very large stream of similar inputs it is right about $80\%$ of the time. This reading is natural for data that can be sampled repeatedly.
- **Bayesian.** $P(A)$ is a degree of belief, given what is known. It applies to one-off statements too: "the probability that model A beats model B on next month's data is $0.7$" cannot be repeated a million times, but it can still express how strongly we expect it.

The two readings obey the same axioms and the same calculus, so every rule in this module works under either. They differ in what they let you attach a probability to, which matters for inference: a frequentist treats model parameters as fixed unknowns, while a Bayesian gives them a probability distribution. In ML you meet both: test-set accuracy is a frequency, while a prior over model parameters is a belief.

```check
question: 'Which assignment of probabilities to the outcomes $\{\text{cat}, \text{dog}, \text{bird}\}$ is valid?'
choices:
  - '$(0.6,\ 0.3,\ 0.2)$, because every value is between $0$ and $1$'
  - '$(0.6,\ 0.5,\ -0.1)$, because the values add to $1$'
  - '$(0.6,\ 0.3,\ 0.1)$'
  - '$(0.5,\ 0.3,\ 0.1)$, because the remaining $0.1$ is "unknown"'
answer: 2
explanation: 'A valid assignment needs non-negative values (axiom 1) that add to $1$ (axioms 2 and 3). The first option adds to $1.1$, the second contains a negative value, and the fourth adds to $0.9$: nothing may be left over, because $P(\Omega) = 1$. Only $(0.6, 0.3, 0.1)$ passes both tests.'
```
