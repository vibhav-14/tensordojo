---
slug: markov-chain-monte-carlo
title: "Markov chain Monte Carlo"
summary: "Sample from a distribution known only up to a constant by building a Markov chain that has it as its stationary distribution, with Metropolis-Hastings and Gibbs sampling, and diagnose mixing with burn-in, autocorrelation and step size."
estimated_minutes: 21
prerequisites: [monte-carlo, markov-chains]
notation: [unnormalised-density, metropolis-hastings-acceptance, stationary-distribution]
---

Rejection and importance sampling need a good proposal, and in high dimensions one is hard to find. **Markov chain Monte Carlo** (MCMC) takes a different route: instead of drawing independent samples, it walks. Each step depends on the current position, and the walk is designed so that, in the long run, the positions visited are samples from the target distribution. The remarkable part is that the target only has to be known up to a constant.

## Why unnormalised densities matter

Bayes' rule gives a posterior $p(\theta \mid \mathcal{D}) = p(\mathcal{D} \mid \theta)\,p(\theta)/p(\mathcal{D})$, where the denominator $p(\mathcal{D}) = \int p(\mathcal{D} \mid \theta)p(\theta)\,d\theta$ is an integral over all parameters, usually intractable. The numerator is easy to evaluate. Energy-based models are in the same position: $p(\mathbf{x}) = e^{-E(\mathbf{x})}/Z$ with an intractable $Z$. In both cases we can compute an **unnormalised density**

$$\tilde{p}(x) = Z\,p(x), \qquad Z = \int \tilde{p}(x)\,dx \text{ unknown}$$

and MCMC needs nothing more.

## Markov chains with a target stationary distribution

Recall from the eigenvalue module that a Markov chain with transition probabilities $T(x \to x')$ has a **stationary distribution** $\pi$ if one step leaves it unchanged. We want a chain whose stationary distribution is our target $p$, and which converges to it from any starting point. **Detailed balance** is a convenient sufficient condition for $p$ to be stationary; convergence from any start also needs the chain to be irreducible and aperiodic (see the Markov chains lesson):

$$p(x)\,T(x \to x') = p(x')\,T(x' \to x) \quad\text{for all } x, x'$$

In words, the probability flow from $x$ to $x'$ equals the flow back. Summing both sides over $x$ gives $\sum_x p(x)T(x \to x') = p(x')$, so $p$ is stationary.

**A tiny example.** For the two-state chain $\mathbf{P} = \begin{pmatrix} 0.9 & 0.1 \\ 0.3 & 0.7 \end{pmatrix}$ the stationary distribution is $(0.75, 0.25)$. Detailed balance holds: $0.75 \cdot 0.1 = 0.075 = 0.25 \cdot 0.3$. MCMC runs this backwards: pick the target distribution first and then construct transition probabilities that satisfy detailed balance with it.

## The Metropolis-Hastings algorithm

Given the current state $x$:

1. **Propose** a new state $x' \sim q(x' \mid x)$ from an easy distribution.
2. Compute the **acceptance probability**

   $$\alpha = \min\!\left(1,\; \frac{\tilde{p}(x')\,q(x \mid x')}{\tilde{p}(x)\,q(x' \mid x)}\right)$$

3. Draw $u \sim \mathcal{U}(0, 1)$. If $u \le \alpha$, move to $x'$. Otherwise **stay at $x$** (and count $x$ again as a sample).

The constant $Z$ cancels in the ratio, so $\tilde{p}$ suffices. This rule satisfies detailed balance with $p$: the flow $p(x)q(x'\mid x)\alpha(x \to x')$ equals $\min\big(p(x)q(x'\mid x),\,p(x')q(x\mid x')\big)$, which is symmetric in $x$ and $x'$. When the proposal is symmetric, $q(x' \mid x) = q(x \mid x')$ (for example a Gaussian step centred on $x$), the rule reduces to the **Metropolis** rule $\alpha = \min(1, \tilde{p}(x')/\tilde{p}(x))$: always accept uphill moves, and accept downhill moves with probability equal to the density ratio.

**A worked step.** Let the target be a two-bump density, $\tilde{p}(x) = e^{-(x-2)^2/2} + e^{-(x+2)^2/2}$ (its normalising constant is irrelevant). The chain sits at $x = 0.5$ and the proposal is $x' = 1.5$.

- $\tilde{p}(0.5) = e^{-1.125} + e^{-3.125} \approx 0.3247 + 0.0439 = 0.3686$
- $\tilde{p}(1.5) = e^{-0.125} + e^{-6.125} \approx 0.8825 + 0.0022 = 0.8847$

The ratio is $0.8847/0.3686 \approx 2.40 > 1$, so $\alpha = 1$ and the chain moves. Had the chain been at $1.5$ and proposed $0.5$, the ratio would be $0.3686/0.8847 \approx 0.417$: with a uniform draw $u = 0.6$ the move is rejected and the chain stays at $1.5$; with $u = 0.3$ it moves.

```check
question: 'For the two-bump target above, the chain is at $x = 1.5$ and proposes $x'' = 0.5$ with a symmetric proposal. What is the acceptance probability $\alpha$, to two decimal places? (Use $\tilde{p}(0.5) \approx 0.3686$ and $\tilde{p}(1.5) \approx 0.8847$.)'
answer: "0.42"
accept: ["0.417", "0.4166", ".42", "0.4167"]
explanation: 'With a symmetric proposal $\alpha = \min(1, \tilde{p}(x'')/\tilde{p}(x)) = 0.3686/0.8847 \approx 0.417$.'
```

```check
question: 'Why can Metropolis-Hastings sample from a posterior without ever computing the evidence $p(\mathcal{D})$?'
choices:
  - 'The evidence is always equal to $1$.'
  - 'The acceptance probability depends only on the ratio $\tilde{p}(x'')/\tilde{p}(x)$ (times the proposal ratio), in which the unknown constant cancels.'
  - 'The algorithm replaces the posterior by the prior.'
  - 'The evidence is estimated by averaging the first $100$ samples.'
answer: 1
explanation: 'Both the numerator and the denominator of the ratio contain the same constant factor $Z$, which divides out. That is the whole reason MCMC works for Bayesian posteriors and energy-based models.'
```

## Gibbs sampling

When the variables can be sampled one at a time given the others, **Gibbs sampling** avoids proposals altogether. Cycle through the coordinates and resample each from its conditional distribution given the current values of all the others:

$$x_j \sim p(x_j \mid x_1, \dots, x_{j-1}, x_{j+1}, \dots, x_d)$$

Each update is a Metropolis-Hastings step whose acceptance probability is always $1$. For a bivariate Gaussian with unit variances and correlation $\rho$ the conditionals are known from the multivariate-Gaussian lesson: $x \mid y \sim \mathcal{N}(\rho y,\, 1-\rho^2)$ and symmetrically for $y \mid x$. With $\rho = 0.8$ each update has standard deviation $\sqrt{0.36} = 0.6$. Notice the problem already: moves are short and the chain crawls along the narrow, tilted ellipse. Gibbs sampling is natural for models built from simple conditionals, such as mixture models and topic models.

## Burn-in, autocorrelation and mixing

The chain's samples are **not independent**, and they are not distributed like $p$ until the chain has forgotten its starting point.

- **Burn-in.** Discard the early iterations, while the chain travels from its arbitrary start to the region where $p$ lives. Trace plots (value against iteration) and several chains started from different points that agree are standard checks.
- **Autocorrelation.** Neighbouring samples are correlated, so $n$ samples carry less information than $n$ independent draws. The **effective sample size** is roughly $n/(1 + 2\sum_{k \ge 1}\rho_k)$, where $\rho_k$ is the correlation between samples $k$ steps apart. A chain with lag-1 correlation $0.9$ is worth far fewer than $n$ draws.
- **Mixing.** A chain *mixes* well if it explores the whole target quickly. Multimodal targets are hard: with the two-bump density above and small steps, a chain may stay in one bump for a very long time, and its averages will be wrong without any visible warning.

**Step size.** For random-walk Metropolis on a standard normal target with a Gaussian step of standard deviation $s$, a simulation of $50\,000$ iterations shows:

| step $s$ | acceptance rate | lag-1 autocorrelation |
|---|---|---|
| 0.1 | $97\%$ | $0.995$ |
| 1 | $71\%$ | $0.77$ |
| 2.4 | $45\%$ | $0.63$ |
| 10 | $13\%$ | $0.84$ |

Tiny steps are nearly always accepted but barely move; huge steps propose far-away points that are nearly always rejected, so the chain sits still. A moderate step, with a moderate acceptance rate (often $20\%$ to $50\%$), mixes best. High acceptance is *not* a sign of a good sampler.

```check
question: 'A random-walk Metropolis chain accepts $98\%$ of its proposals, yet its trace plot drifts slowly and its samples have lag-1 autocorrelation $0.99$. What is the most likely cause?'
choices:
  - 'The step size is too small, so the chain explores slowly even though proposals are accepted.'
  - 'The step size is too large, so proposals are rarely accepted.'
  - 'The target distribution is not normalised.'
  - 'Detailed balance is violated.'
answer: 0
explanation: 'A high acceptance rate with strong autocorrelation means tiny steps: each accepted move barely changes the position. Too-large steps would give a low acceptance rate. Normalisation is irrelevant to the algorithm, and Metropolis-Hastings satisfies detailed balance by construction.'
```

## Langevin dynamics, in outline

Random-walk proposals ignore the shape of the target. **Langevin dynamics** uses its gradient to drift towards high-probability regions:

$$x_{t+1} = x_t + \frac{\epsilon^2}{2}\,\nabla_x \log\tilde{p}(x_t) + \epsilon\,z_t, \qquad z_t \sim \mathcal{N}(0, \mathbf{I})$$

Here $\nabla_x$ is the gradient: the vector of partial derivatives that points in the direction in which the function increases fastest.

The gradient of $\log\tilde{p}$ equals the gradient of $\log p$, because the constant $Z$ vanishes under differentiation, so again only the unnormalised density is needed. For small $\epsilon$ the iterates are approximately samples from $p$, and the Metropolis correction can remove the discretisation bias. Training energy-based models draws such samples at each step, and score-based and diffusion models learn the gradient $\nabla_x\log p(x)$ and generate data by running a reverse-time version of this walk.

## Where MCMC fits

MCMC is the standard tool for exact-in-the-limit Bayesian inference when the posterior has no closed form, but it is slow: samples are correlated, mixing must be checked, and every iteration needs a full evaluation of $\tilde{p}$ (which for a big dataset means a pass over the data). Variational inference trades exactness for speed and is the usual alternative at scale. The related methods in this lesson and the last form a ladder: independent sampling when $p$ is easy, weighted sampling when a good proposal exists, and a chain when nothing better is available.
