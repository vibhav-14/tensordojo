---
slug: limits-and-continuity
title: "Limits and continuity"
summary: "Evaluate limits informally and with the epsilon-delta definition, handle one-sided limits and limits at infinity, and decide whether a function is continuous and what kind of break it has if not."
estimated_minutes: 24
prerequisites: [functions-and-graphs, quantifiers]
notation: [limit-at-point, right-limit, left-limit, limit-at-infinity, limit-epsilon, limit-delta, for-all, there-exists]
---

A limit answers one question: what value does $f(x)$ head towards as $x$ gets close to some point $a$, regardless of what $f$ does at $a$ itself? The question sounds like a technicality, but it is the foundation for derivatives (slopes are limits), integrals (areas are limits) and the behaviour of models at extreme inputs. It also explains why computers can only approximate some quantities.

## The informal idea

Write $\lim_{x \to a} f(x) = L$ to say that $f(x)$ gets as close as you like to $L$ when $x$ is close enough to $a$, with $x \ne a$. The exclusion matters: the limit is about the neighbourhood, not the point.

### Worked example: a hole in the graph

Consider $f(x) = \dfrac{x^2 - 1}{x - 1}$. It is undefined at $x = 1$, since that gives $\frac{0}{0}$. Away from $1$ the numerator factors as $(x-1)(x+1)$ and the fraction simplifies to $x + 1$. Evaluate near $1$:

| $x$ | $0.9$ | $0.99$ | $1.01$ | $1.1$ |
|---|---|---|---|---|
| $f(x)$ | $1.9$ | $1.99$ | $2.01$ | $2.1$ |

The values close in on $2$ from both sides, so $\lim_{x \to 1} f(x) = 2$, even though $f(1)$ does not exist. The graph is the line $y = x + 1$ with a single hole at $(1, 2)$. Factoring and cancelling is the standard way to remove a $\frac{0}{0}$.

```check
question: 'What is $\lim_{x \to 2} \dfrac{x^2 - 4}{x - 2}$?'
answer: "4"
accept: ["4.0"]
explanation: 'For $x \ne 2$, $\frac{x^2 - 4}{x - 2} = \frac{(x-2)(x+2)}{x - 2} = x + 2$. As $x \to 2$ this tends to $4$. The function is undefined at $2$ itself, which does not affect the limit.'
```

## One-sided limits

Sometimes the answer depends on the side you approach from. $\lim_{x \to a^+} f(x)$ uses only inputs larger than $a$ (from the right), and $\lim_{x \to a^-} f(x)$ only inputs smaller than $a$ (from the left). The two-sided limit exists exactly when both one-sided limits exist and are equal.

A hard threshold is the standard example. Let $H(x) = 0$ for $x < 0$ and $H(x) = 1$ for $x \ge 0$, the rule a classifier applies when it turns a score into a yes or no. Then $\lim_{x \to 0^-} H(x) = 0$ and $\lim_{x \to 0^+} H(x) = 1$. The one-sided limits disagree, so $\lim_{x \to 0} H(x)$ does not exist. Another: $\lim_{x \to 0^+} \frac{1}{x} = +\infty$ while $\lim_{x \to 0^-} \frac{1}{x} = -\infty$. Writing "$= \infty$" is shorthand for "grows without bound", not a claim that infinity is a number.

## Limits at infinity

$\lim_{x \to \infty} f(x) = L$ says that $f(x)$ gets as close as you like to $L$ once $x$ is large enough. A line $y = L$ that the graph approaches this way is a **horizontal asymptote**. Three to know:

- $\lim_{x \to \infty} \frac{1}{x} = 0$.
- $\lim_{x \to \infty} \frac{3x^2 + 1}{x^2 + 5} = 3$: divide top and bottom by $x^2$ to get $\frac{3 + 1/x^2}{1 + 5/x^2}$, and the $1/x^2$ terms vanish.
- For the sigmoid, $\lim_{x \to \infty} \frac{1}{1 + e^{-x}} = 1$, because $e^{-x} \to 0$, and $\lim_{x \to -\infty} \sigma(x) = 0$ because $e^{-x}$ grows without bound. Because $e^{-x}$ is always positive and finite, $\sigma(x)$ stays strictly between $0$ and $1$ and approaches each end only in the limit, which is why a sigmoid output can be read as a probability.

```check
question: 'What is $\lim_{x \to \infty} \dfrac{3x^2 + 1}{x^2 + 5}$?'
choices:
  - '$0$'
  - '$\frac{1}{5}$'
  - '$3$'
  - 'It does not exist'
answer: 2
explanation: 'Divide every term by $x^2$: the expression is $\frac{3 + 1/x^2}{1 + 5/x^2}$. As $x \to \infty$ both $1/x^2$ and $5/x^2$ tend to $0$, leaving $\frac{3}{1} = 3$. The leading coefficients decide the answer when numerator and denominator have the same degree.'
```

## The epsilon-delta definition

"As close as you like" and "close enough" are made exact with two tolerances. The definition of $\lim_{x \to a} f(x) = L$ is

$$\forall \varepsilon > 0\;\; \exists \delta > 0\;\; \forall x:\quad 0 < |x - a| < \delta \;\Longrightarrow\; |f(x) - L| < \varepsilon$$

Read it as a game. A challenger names any tolerance $\varepsilon > 0$ on the output. You must reply with a tolerance $\delta > 0$ on the input such that every $x$ within $\delta$ of $a$ (but not equal to $a$) lands within $\varepsilon$ of $L$. If you can always reply, however small $\varepsilon$ is, the limit holds. The order of the quantifiers is the whole point: your $\delta$ may depend on $\varepsilon$ (and on $a$), but it is chosen after seeing $\varepsilon$.

### Worked example: proving a limit

Claim: $\lim_{x \to 2} (3x + 1) = 7$. Here $|f(x) - L| = |3x + 1 - 7| = 3|x - 2|$. To force $3|x - 2| < \varepsilon$ it suffices that $|x - 2| < \varepsilon / 3$, so reply $\delta = \varepsilon / 3$. Test with $\varepsilon = 0.03$: then $\delta = 0.01$, and any $x$ with $0 < |x - 2| < 0.01$, such as $x = 2.009$, gives $f(x) = 7.027$, within $0.03$ of $7$. The slope $3$ stretches input errors by a factor of $3$, so the input tolerance must be a third of the output tolerance. Any $\delta$ smaller than $\varepsilon / 3$ also works.

```check
question: 'For $f(x) = 5x$ and the limit $\lim_{x \to 1} f(x) = 5$, which value of $\delta$ guarantees $|f(x) - 5| < 0.1$ whenever $0 < |x - 1| < \delta$?'
choices:
  - '$\delta = 0.5$'
  - '$\delta = 0.05$'
  - '$\delta = 0.01$'
  - '$\delta = 0.2$'
answer: 2
explanation: 'Here $|f(x) - 5| = 5|x - 1|$, so we need $|x - 1| < 0.02$. Only $\delta = 0.01$ keeps every allowed $x$ inside that range. With $\delta = 0.05$ the point $x = 1.04$ is allowed, but $f(1.04) = 5.2$ is $0.2$ away from $5$. The larger values fail even more.'
```

## Continuity

A function $f$ is **continuous at $a$** if three things hold: $f(a)$ is defined, $\lim_{x \to a} f(x)$ exists, and the two are equal,

$$\lim_{x \to a} f(x) = f(a)$$

Informally you can draw the graph near $a$ without lifting the pen. $f$ is continuous on a set if it is continuous at each point there. Polynomials, $e^x$, $\sin x$, $\cos x$, $|x|$ and ReLU are continuous everywhere, and $\ln x$ and $\sqrt{x}$ are continuous on their domains. Sums, products and compositions of continuous functions are continuous, and so are quotients wherever the denominator is not zero. That last rule explains why a sigmoid, built from $e^{-x}$ and a never-zero denominator, is continuous on all of $\mathbb{R}$.

When continuity fails the break comes in three common kinds:

- **Removable**: the limit exists but $f(a)$ is missing or wrong, like the hole in $\frac{x^2-1}{x-1}$. Define $f(1) = 2$ and the break is gone.
- **Jump**: both one-sided limits exist but differ, like the threshold $H$ at $0$.
- **Infinite**: the function blows up, like $\frac{1}{x}$ at $0$.
- **Oscillating**: the function swings between values ever faster as $x \to a$, like $\sin(1/x)$ at $0$, so no limit exists.

Continuity matters for learning. A loss that depends on a hard threshold, such as the number of misclassified examples, is a staircase of jumps, so a small change in the weights usually changes nothing and then suddenly changes a lot. That is why training uses smooth stand-ins such as cross-entropy.

## The squeeze theorem

If $g(x) \le f(x) \le h(x)$ near $a$ and both $g$ and $h$ tend to the same limit $L$, then $f$ is trapped and also tends to $L$. For $x^2 \sin(1/x)$ at $0$, the sine factor is somewhere in $[-1, 1]$, so

$$-x^2 \le x^2 \sin\!\left(\tfrac{1}{x}\right) \le x^2$$

and both bounds tend to $0$, so the middle does too, even though $\sin(1/x)$ oscillates wildly and has no limit by itself.

## A glance at sequences, and where limits meet computers

A sequence is a list $a_1, a_2, \dots$, and $\lim_{n \to \infty} a_n = L$ has the same flavour: the terms get and stay as close as you like to $L$. For $a_n = \frac{1}{n}$ the limit is $0$; for $a_n = (-1)^n$ there is none, because the terms alternate. The final lesson of this module returns to sequences.

Limits also mark where finite precision bites. We will soon define a derivative as a limit of a ratio such as $\frac{e^h - 1}{h}$ as $h \to 0$, whose true limit is $1$. In ordinary 64-bit arithmetic, $h = 10^{-4}$ gives $1.00005$ and $h = 10^{-8}$ gives $0.99999999$, but $h = 10^{-16}$ gives $0.0$, because $e^h$ rounds to exactly $1$ and the subtraction wipes out everything. A limit is a statement about the exact mathematical process, and shrinking $h$ forever on a computer eventually makes things worse, not better.
