---
slug: divergences-between-distributions
title: "Other divergences and distances"
summary: "Compare Jensen-Shannon divergence, total variation, f-divergences and the Wasserstein distance, and learn which generative models and evaluation metrics use each."
estimated_minutes: 25
prerequisites: [kl-divergence]
problems: []
labs: []
notation: [js-divergence, total-variation, f-divergence, wasserstein-1, kl-divergence]
---

KL divergence is the workhorse, but it has awkward properties: it is not symmetric, it can be infinite, and it is blind to how far apart two outcomes are. Other measures fix one or more of these, and different tools in ML are built on different ones. Logarithms here are natural, so values are in nats, except where stated.

We will use one running pair of distributions on four outcomes located at positions $0, 1, 2, 3$ on a line:

$$p = (0.6,\ 0.3,\ 0.1,\ 0), \qquad q = (0.1,\ 0.2,\ 0.3,\ 0.4)$$

For reference, $D_{\mathrm{KL}}(p \,\|\, q) \approx 1.0868$ nats. In the other direction, $D_{\mathrm{KL}}(q \,\|\, p) = \infty$, because $q$ puts mass $0.4$ on an outcome where $p$ has none.

## Jensen-Shannon divergence

The **Jensen-Shannon divergence** (JS) repairs the asymmetry and the infinities by comparing each distribution with their average. Let $m = \tfrac12(p + q)$ be the mixture. Then

$$D_{\mathrm{JS}}(p, q) = \tfrac12 D_{\mathrm{KL}}(p \,\|\, m) + \tfrac12 D_{\mathrm{KL}}(q \,\|\, m)$$

It is symmetric, always finite, and bounded: $0 \le D_{\mathrm{JS}} \le \ln 2$ nats, which is $1$ bit. The mixture $m$ is positive wherever either distribution is, so no term is ever infinite.

For the running pair, $m = (0.35, 0.25, 0.2, 0.2)$. Then $D_{\mathrm{KL}}(p \,\|\, m) \approx 0.3088$ and $D_{\mathrm{KL}}(q \,\|\, m) \approx 0.2290$, so

$$D_{\mathrm{JS}}(p, q) \approx \tfrac12(0.3088 + 0.2290) = 0.2689 \text{ nats} \quad (0.388 \text{ bits})$$

If $p$ and $q$ never put mass on the same outcome, $D_{\mathrm{JS}}$ is exactly $\ln 2$ (one bit), its maximum, however far apart they are.

## Total variation

The **total variation distance** is half the sum of absolute differences:

$$\delta_{\mathrm{TV}}(p, q) = \tfrac12\sum_x |p(x) - q(x)|$$

For the running pair, $\tfrac12(0.5 + 0.1 + 0.2 + 0.4) = 0.6$. It lies in $[0, 1]$, is symmetric and satisfies the triangle inequality, so it is a genuine distance. Its meaning is concrete: $\delta_{\mathrm{TV}}(p, q)$ is the largest gap in probability that the two distributions assign to any single event. Here the event "$x \in \{0\}$" has probability $0.6$ under $p$ and $0.1$ under $q$, a gap of $0.5$, and the event $\{0, 1\}$ gives $0.9$ against $0.3$, a gap of $0.6$, which is the maximum.

It is linked to KL by **Pinsker's inequality**: $\delta_{\mathrm{TV}}(p, q) \le \sqrt{\tfrac12 D_{\mathrm{KL}}(p \,\|\, q)}$ with KL in nats. Check: $\sqrt{0.5 \times 1.0868} \approx 0.737 \ge 0.6$.

In speculative decoding for language models, a small draft model with next-token distribution $q$ proposes tokens that the large model $p$ accepts or rejects. The chance a draft token is accepted, averaged over draws, is $\sum_x \min(p(x), q(x)) = 1 - \delta_{\mathrm{TV}}(p, q)$. The closer the draft is to the target in total variation, the more of its tokens survive.

```check
question: 'What is the total variation distance between $p = (0.5, 0.5)$ and $q = (0.8, 0.2)$?'
answer: "0.3"
accept: ["0.30", ".3", "3/10"]
explanation: '$\tfrac12(|0.5 - 0.8| + |0.5 - 0.2|) = \tfrac12(0.3 + 0.3) = 0.3$. Equivalently, the event "first outcome" has probability $0.5$ under $p$ and $0.8$ under $q$, a gap of $0.3$.'
```

## The f-divergence family

KL and total variation are both instances of one recipe. Pick a convex function $f$ on positive numbers with $f(1) = 0$, and define

$$D_f(p \,\|\, q) = \sum_x q(x)\, f\!\left(\frac{p(x)}{q(x)}\right)$$

Convexity and $f(1) = 0$ make $D_f \ge 0$ by the same Jensen argument as before, with $D_f = 0$ when $p = q$. Different choices of $f$ give familiar members:

| $f(t)$ | $D_f(p \,\|\, q)$ | Running pair |
|---|---|---|
| $t\ln t$ | KL, $D_{\mathrm{KL}}(p \,\|\, q)$ | $1.0868$ |
| $-\ln t$ | reverse KL, $D_{\mathrm{KL}}(q \,\|\, p)$ | $\infty$ |
| $\tfrac12\lvert t - 1\rvert$ | total variation | $0.6$ |
| $(t - 1)^2$ | Pearson $\chi^2$, $\sum_x \frac{(p - q)^2}{q}$ | $3.0833$ |

Check one row by hand: with $f(t) = t\ln t$, $q f(p/q) = p\ln(p/q)$, which is the KL summand. The Jensen-Shannon divergence is also an $f$-divergence, for a particular choice of $f$. The family matters because several generative-model training objectives are $f$-divergences, and one can pick the one that behaves best for a task.

## Wasserstein distance

All the measures above compare probabilities outcome by outcome. They never use the *location* of an outcome: swapping where two outcomes sit on the number line changes nothing. The **Wasserstein-1 distance**, or earth mover's distance, does use location. Imagine each distribution as piles of earth on a line. $W_1$ is the least total work, mass times distance moved, needed to reshape one pile into the other.

On the real line there is a simple formula: $W_1(p, q)$ is the area between the two cumulative distribution functions (CDFs). For the running pair at unit spacing, the CDFs at $0, 1, 2$ are $p: 0.6, 0.9, 1.0$ and $q: 0.1, 0.3, 0.6$, with differences $0.5, 0.6, 0.4$, so

$$W_1(p, q) = 0.5 + 0.6 + 0.4 = 1.5$$

For two **samples of equal size** $n$, $x_1, \dots, x_n$ and $y_1, \dots, y_n$, treated as equally weighted piles, sort each sample and pair them in order:

$$W_1 = \frac1n\sum_{i=1}^{n}\big|x_{(i)} - y_{(i)}\big|$$

where $x_{(i)}$ is the $i$-th smallest value. Example: $x = (3, 0, 1)$ and $y = (2, 4, 2)$. Sorted, they are $(0, 1, 3)$ and $(2, 2, 4)$, with gaps $2, 1, 1$, so $W_1 = \tfrac43 \approx 1.33$. Pairing the values in the order given would instead give $\tfrac{1 + 4 + 1}{3} = 2$, which is not the minimum. Sorting first is what makes the pairing optimal in one dimension.

```check
question: 'Samples $x = (1, 5, 3)$ and $y = (2, 2, 7)$ have equal size. What is $W_1$ between them, treating each as equally weighted points on a line? Give a decimal to two places.'
answer: "1.33"
accept: ["4/3", "1.3333", "1.333"]
explanation: 'Sort both: $(1, 3, 5)$ and $(2, 2, 7)$. The gaps are $1$, $1$ and $2$, so $W_1 = \frac{1 + 1 + 2}{3} = \frac43 \approx 1.33$. Pairing in the given order, $(1,2), (5,2), (3,7)$, would give $\frac{1 + 3 + 4}{3} \approx 2.67$, which is not optimal.'
```

## When supports do not overlap

The real difference between these measures shows up when $p$ and $q$ live on different places. Let $p$ be a point mass at $0$ and $q_\theta$ a point mass at $\theta \ne 0$:

| Measure | Value for $p = \delta_0$ and $q = \delta_\theta$ |
|---|---|
| $D_{\mathrm{KL}}(p \,\|\, q_\theta)$ | $\infty$ for every $\theta \ne 0$ |
| $D_{\mathrm{JS}}(p, q_\theta)$ | $\ln 2$ for every $\theta \ne 0$ |
| $\delta_{\mathrm{TV}}(p, q_\theta)$ | $1$ for every $\theta \ne 0$ |
| $W_1(p, q_\theta)$ | $\lvert\theta\rvert$ |

Only the Wasserstein distance shrinks as $q_\theta$ approaches $p$. The others are flat, so they carry no signal about which way to move $\theta$ to improve, and a gradient with respect to $\theta$ is zero or undefined. This is the practical argument for Wasserstein-based training of generative models, and it applies whenever the model and data distributions concentrate on thin, non-overlapping sets, which can happen for images.

```check
question: 'A generator and the data distribution have completely disjoint supports. Which measure still changes continuously as the generator moves closer to the data?'
choices:
  - 'Jensen-Shannon divergence'
  - 'Total variation distance'
  - 'Wasserstein-1 distance'
  - 'KL divergence $D_{\mathrm{KL}}(p \,\|\, q)$'
answer: 2
explanation: 'JS stays at $\ln 2$, total variation stays at $1$ and KL stays infinite while the supports are disjoint. Wasserstein-1 grows with the distance the mass must travel, so it decreases as the generator approaches the data.'
```

## Where each one appears

- **Original GANs.** With an optimal discriminator, the standard GAN objective equals $2\,D_{\mathrm{JS}}(p_{\text{data}}, p_G) - \ln 4$, so training the generator minimises a Jensen-Shannon divergence. Its flatness for disjoint supports is one reason this objective is hard to optimise.
- **Wasserstein GANs.** They estimate $W_1$ using a dual formulation and a critic constrained to be 1-Lipschitz, which keeps the signal informative even without overlap.
- **Distribution-level evaluation.** The Fréchet inception distance (FID), used to score image generators, fits a Gaussian to features of real images and one to features of generated images and reports the squared Wasserstein-2 distance between them.
- **Training language models and fine-tuning.** KL, in either direction, is the default because it matches maximum likelihood (forward) and policy regularisation (reverse), and it is easy to estimate from samples.
- **Decoding.** Total variation measures how far a draft model's token distribution is from the target in speculative decoding, as above.

## Choosing one

| If you need... | Reach for |
|---|---|
| a loss matching maximum likelihood | forward KL / cross-entropy |
| symmetry and a bounded value | Jensen-Shannon |
| a true metric with a probability interpretation | total variation |
| sensitivity to how far apart outcomes are | Wasserstein |

No measure is best everywhere. The question to ask is what should happen when the distributions barely overlap, and whether closeness of outcomes, not just closeness of probabilities, counts.

## Summary

- $D_{\mathrm{JS}}$ compares each distribution with the mixture $m = \frac12(p + q)$: symmetric, finite and at most $\ln 2$.
- $\delta_{\mathrm{TV}} = \frac12\sum_x |p - q|$ is the largest probability gap on any event.
- $D_f = \sum_x q\,f(p/q)$ unifies KL, reverse KL, total variation and $\chi^2$ for convex $f$ with $f(1) = 0$.
- $W_1$ in one dimension is the area between the CDFs, or the mean gap of sorted samples of equal size; it respects distances between outcomes.
- With disjoint supports, KL, JS and TV are flat or infinite while $W_1$ still changes continuously.
