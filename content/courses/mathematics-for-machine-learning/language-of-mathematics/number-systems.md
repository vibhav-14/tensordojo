---
slug: number-systems
title: "From counting numbers to the real line"
summary: "Tell the natural, integer, rational, real and complex numbers apart, know which one a model quantity lives in, and write intervals and Euclidean spaces correctly."
estimated_minutes: 15
prerequisites: [how-to-read-maths]
notation: [natural-numbers, integers, rational-numbers, real-numbers, complex-numbers, closed-interval, half-open-interval, euclidean-space, non-negative-reals]
---

Every quantity in a model, from a class label to a weight, takes its values from some number system. Knowing which one tells you what operations are safe, what a computer can store exactly and what a formula is allowed to return. This lesson walks up the chain of number systems and then shows how to write intervals and spaces of vectors.

## The chain of number systems

Each system below contains the one before it, and is built because the earlier one cannot do something we need.

| Symbol | Name | Members | New ability |
|---|---|---|---|
| $\mathbb{N}$ | natural numbers | $0, 1, 2, 3, \dots$ | counting |
| $\mathbb{Z}$ | integers | $\dots, -2, -1, 0, 1, 2, \dots$ | subtraction always works |
| $\mathbb{Q}$ | rationals | fractions $p/q$ with $p, q \in \mathbb{Z}$ and $q \neq 0$ | division always works (except by $0$) |
| $\mathbb{R}$ | reals | every point on the number line | limits always exist, and square roots of non-negative numbers exist |
| $\mathbb{C}$ | complex numbers | $a + bi$ with $i^2 = -1$ | every non-constant polynomial has a root |

Some books start $\mathbb{N}$ at $1$ and some at $0$. Check the convention whenever it matters, for example when an index might be zero. The containments are written $\mathbb{N} \subseteq \mathbb{Z} \subseteq \mathbb{Q} \subseteq \mathbb{R} \subseteq \mathbb{C}$, so $3$ is a natural number, an integer, a rational, a real and a complex number all at once.

## Why the rationals are not enough

The rationals look complete, since between any two of them lies another one. Yet they have holes. The length of the diagonal of a unit square is a number $d$ with $d^2 = 2$, and no fraction $p/q$ satisfies $(p/q)^2 = 2$. The argument is short. Suppose $p/q$ is in lowest terms. Then $p^2 = 2q^2$ makes $p$ even, so $p = 2r$ and $q^2 = 2r^2$ makes $q$ even too, which contradicts lowest terms.

The reals fill those holes. Informally, the real line has no gaps: every sequence whose terms eventually all stay within any chosen distance of one another has a limit on the line. This is the property that makes calculus work, so gradient descent, which produces a sequence of better and better parameters, can speak about its limit at all. Numbers such as $\sqrt{2}$, $\pi$ and $e$ are real but not rational.

### Worked example: which system?

Classify each quantity by the smallest system in the chain that contains every value it can take.

- The number of training examples: $\mathbb{N}$.
- The difference between two example counts, which can be negative: $\mathbb{Z}$.
- The accuracy $\tfrac{37}{50}$ computed from counts: $\mathbb{Q}$, and in fact a real number in $[0, 1]$.
- The learned weight in a linear model, which can be $\sqrt{2}$ in principle: $\mathbb{R}$.
- An eigenvalue of a rotation matrix, which can be $\cos\theta + i \sin\theta$: $\mathbb{C}$. Complex numbers come back much later, when eigenvalues are introduced.

A caution about computers: floating-point numbers are a finite set of rationals standing in for the reals. Most real numbers, including $0.1$, are stored only approximately. The mathematics in this course is about real numbers, and the code you write works with approximations of them.

```check
question: 'Which is the smallest system in the chain $\mathbb{N} \subseteq \mathbb{Z} \subseteq \mathbb{Q} \subseteq \mathbb{R} \subseteq \mathbb{C}$ that contains $-\tfrac{3}{4}$?'
choices:
  - '$\mathbb{N}$'
  - '$\mathbb{Z}$'
  - '$\mathbb{Q}$'
  - '$\mathbb{R}$'
answer: 2
explanation: 'The number is negative, so it is not in $\mathbb{N}$, and it is not a whole number, so it is not in $\mathbb{Z}$. It is a fraction of two integers, so it is in $\mathbb{Q}$. It is also in $\mathbb{R}$ and $\mathbb{C}$, but those are not the smallest.'
```

## Intervals

Most real quantities in ML live in an interval, a connected stretch of the line. Square brackets include an endpoint and round brackets leave it out:

$$[a, b] = \{x \in \mathbb{R} \mid a \le x \le b\} \qquad (a, b) = \{x \in \mathbb{R} \mid a < x < b\}$$

$$(a, b] = \{x \in \mathbb{R} \mid a < x \le b\} \qquad [a, b) = \{x \in \mathbb{R} \mid a \le x < b\}$$

The first is **closed**, the second **open**, and the last two are **half-open**. An end that runs forever is written with the symbol $\infty$ and always with a round bracket, because infinity is not a number you can include: $[0, \infty)$ is every non-negative real number, written $\mathbb{R}_{\ge 0}$ for short.

The brackets decide real questions. A probability can equal $0$ or $1$, so it lives in $[0, 1]$. The output of a sigmoid never reaches either, so it lives in $(0, 1)$. A learning rate must be strictly positive, so it lives in $(0, \infty)$. A mistake in a bracket is a mistake about whether a boundary value can occur, for instance a probability of exactly $0$, whose logarithm is undefined.

```check
question: 'How many integers belong to $(-2, 3]$?'
answer: "5"
accept: ["five"]
explanation: 'The interval leaves out $-2$ and keeps $3$, so its integers are $-1, 0, 1, 2, 3$. That is five of them.'
```

## Euclidean space

A single real number is a point on a line. A list of $n$ real numbers is a point in $n$-dimensional space, and the set of all such lists is

$$\mathbb{R}^n = \{(x_1, x_2, \dots, x_n) \mid x_i \in \mathbb{R} \text{ for each } i\}$$

So $(1.5, -2, 0) \in \mathbb{R}^3$. Round brackets do double duty: $(a, b)$ is an open interval when you are describing a stretch of the line and a pair when you are describing a point, and the context says which. A data point with $784$ pixel values is a member of $\mathbb{R}^{784}$, and a model with a million weights has its parameters in $\mathbb{R}^{1000000}$. The unusual feature of high dimension is not the notation but that we cannot draw it, so we reason with the algebra and borrow intuition from $\mathbb{R}^2$ and $\mathbb{R}^3$.

Subscripts on $\mathbb{R}$ restrict it: $\mathbb{R}_{\ge 0}$ is the non-negative reals, and a set such as $[0, 1]^n$ is the set of vectors whose every entry lies in $[0, 1]$, the usual range of a normalised image.

## A glimpse of complex numbers

A complex number $z = a + bi$ has a real part $a$ and an imaginary part $b$, and the rule $i^2 = -1$ lets the equation $x^2 + 1 = 0$ have the solutions $x = i$ and $x = -i$. Arithmetic works as it does for polynomials, with $i^2$ replaced by $-1$:

$$(1 + 2i)(3 - i) = 3 - i + 6i - 2i^2 = 3 + 5i + 2 = 5 + 5i$$

You can picture $a + bi$ as the point $(a, b)$ in the plane. Complex numbers matter in this curriculum mainly because a real matrix that rotates the plane by any angle other than $0$ or $\pi$ has complex eigenvalues, and then they are needed for an honest description of what the matrix does.

```check
question: 'Which of these statements is true?'
choices:
  - '$\sqrt{2} \in \mathbb{Q}$'
  - '$\mathbb{Z} \subseteq \mathbb{N}$'
  - '$(0.5, 2, 1) \in \mathbb{R}^3$'
  - '$0 \in (0, 1]$'
answer: 2
explanation: 'A list of three real numbers is a member of $\mathbb{R}^3$. The number $\sqrt{2}$ is irrational. The integers contain negative numbers, so they are not inside $\mathbb{N}$. And the interval $(0, 1]$ is open at $0$, so $0$ is not in it.'
```

## Where this shows up

Feature vectors live in $\mathbb{R}^n$, probabilities in $[0, 1]$, counts in $\mathbb{N}$ and class labels in a finite set often encoded as integers. When a formula divides by a quantity, a good reader asks whether that quantity can be $0$. When it takes a logarithm or a square root, the reader asks whether the argument stays in the allowed interval. The next lesson builds the general tool for describing such collections: sets.
