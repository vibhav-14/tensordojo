---
slug: kl-divergence
title: "Kullback-Leibler divergence"
summary: "Define KL divergence, prove it is never negative with Jensen's inequality, contrast forward and reverse KL, and recognise KL terms in VAEs, distillation and fine-tuning penalties."
estimated_minutes: 25
prerequisites: [cross-entropy, integrals, convexity]
problems: []
labs: []
notation: [kl-divergence, cross-entropy, entropy, natural-log]
---

Cross-entropy told us that scoring data from $p$ with a model $q$ costs at least $H(p)$ on average. The part above that floor, found by subtracting the floor $H(p)$, is the interesting quantity: it measures how far $q$ is from $p$, in a way that does not depend on how random $p$ already was. It is the **Kullback-Leibler divergence**, and it appears whenever a model is pulled towards a reference distribution. All values below are in nats unless they say bits.

## Definition

For discrete distributions $p$ and $q$ on the same set of outcomes,

$$D_{\mathrm{KL}}(p \,\|\, q) = \sum_x p(x)\log\frac{p(x)}{q(x)} = H(p, q) - H(p)$$

Read it as the expected log-ratio $\log\frac{p(x)}{q(x)}$ when $x$ is drawn from $p$. The second form follows by splitting the log: $\sum_x p\log p - \sum_x p\log q = -H(p) + H(p, q)$. So KL is the extra average surprisal paid for using $q$ when the truth is $p$.

Conventions for zeros, which matter in code:

- If $p(x) = 0$, the term is $0$ (as for entropy), whatever $q(x)$ is.
- If $p(x) > 0$ but $q(x) = 0$, the term is $+\infty$, so the whole divergence is $+\infty$. A model that rules out something that happens is infinitely bad.

### Worked example

With $p = (0.7, 0.2, 0.1)$ and $q = (0.5, 0.3, 0.2)$:

$$D_{\mathrm{KL}}(p \,\|\, q) = 0.7\ln\tfrac{0.7}{0.5} + 0.2\ln\tfrac{0.2}{0.3} + 0.1\ln\tfrac{0.1}{0.2} \approx 0.2355 - 0.0811 - 0.0693 = 0.0851$$

which agrees with $H(p, q) - H(p) = 0.8869 - 0.8018$ from the previous lesson.

```check
question: 'What is $D_{\mathrm{KL}}(p \,\|\, p)$ for any distribution $p$?'
answer: "0"
accept: ["zero", "0.0"]
explanation: 'Every ratio $\frac{p(x)}{p(x)}$ is $1$ and $\log 1 = 0$, so every term vanishes.'
```

## Non-negativity: Gibbs' inequality

The central fact is

$$D_{\mathrm{KL}}(p \,\|\, q) \ge 0, \qquad \text{with equality if and only if } p = q$$

The proof needs **Jensen's inequality**: for a concave function such as $\log$, the average of the function is at most the function of the average. For weights $w_i \ge 0$ summing to $1$ and positive numbers $t_i$,

$$\sum_i w_i \log t_i \le \log\sum_i w_i t_i$$

Picture the chord of a concave curve lying below the curve: the left side is a point on a chord, the right side the curve above the same point. (Convexity gets its own treatment in the optimisation module; this one inequality is all we use.)

If $q(x) = 0$ somewhere that $p(x) > 0$, the divergence is $+\infty$ and there is nothing to prove, so assume $q$ is positive wherever $p$ is. Apply Jensen to $-D_{\mathrm{KL}}(p \,\|\, q)$, summing only over outcomes with $p(x) > 0$, with weights $w = p(x)$ and $t = \frac{q(x)}{p(x)}$:

$$-D_{\mathrm{KL}}(p \,\|\, q) = \sum_{x:\,p(x) > 0} p(x)\log\frac{q(x)}{p(x)} \le \log\sum_{x:\,p(x) > 0} p(x)\frac{q(x)}{p(x)} = \log\sum_{x:\,p(x) > 0} q(x) \le \log 1 = 0$$

So $D_{\mathrm{KL}} \ge 0$. Jensen's inequality is strict unless the ratio $\frac{q(x)}{p(x)}$ is constant on the support of $p$, and the last step is strict unless $q$ has no mass outside it; together this forces $q = p$.

This also finishes a promise from the entropy lesson. Let $u$ be the uniform distribution on $K$ outcomes. Then

$$D_{\mathrm{KL}}(p \,\|\, u) = \sum_x p(x)\log\big(p(x)\,K\big) = \log K - H(p) \ge 0$$

so $H(p) \le \log K$: nothing beats the uniform distribution.

```check
question: 'Which statement about $D_{\mathrm{KL}}(p \,\|\, q)$ is false?'
choices:
  - 'It is zero only when $p = q$.'
  - 'It is never negative.'
  - 'It always equals $D_{\mathrm{KL}}(q \,\|\, p)$.'
  - 'It can be infinite.'
answer: 2
explanation: 'KL is not symmetric. For $p = (0.9, 0.1)$ and $q = (0.5, 0.5)$ in bits, $D_{\mathrm{KL}}(p \,\|\, q) \approx 0.531$ but $D_{\mathrm{KL}}(q \,\|\, p) \approx 0.737$. The other three statements are true, the last when $q(x) = 0$ somewhere $p(x) > 0$.'
```

## Asymmetry, and what it means for fitting

Since the two arguments play different roles, KL is called a divergence, not a distance. Besides the coin example in the check above, the effect is clearest when $p$ has two separated peaks and the model $q$ cannot represent both. Take four outcomes with

$$p = (0.48,\ 0.02,\ 0.02,\ 0.48)$$

and compare two candidate models: a spread-out $q_{\text{cover}} = (0.25, 0.25, 0.25, 0.25)$ and a concentrated $q_{\text{seek}} = (0.94, 0.02, 0.02, 0.02)$ that models only the first peak.

| | $D_{\mathrm{KL}}(p \,\|\, q)$ (forward) | $D_{\mathrm{KL}}(q \,\|\, p)$ (reverse) |
|---|---|---|
| $q_{\text{cover}}$ | $0.525$ | $0.937$ |
| $q_{\text{seek}}$ | $1.203$ | $0.568$ |

- **Forward KL**, $D_{\mathrm{KL}}(p \,\|\, q)$, is the cross-entropy-training direction: data come from $p$ and $q$ is penalised wherever $p$ has mass that $q$ underweights. Here it prefers the spread-out model. It is **mode-covering**: $q$ is pushed to put mass on every region where $p$ does.
- **Reverse KL**, $D_{\mathrm{KL}}(q \,\|\, p)$, averages over $q$ instead, so it is penalised for putting mass where $p$ has little. Here it prefers the concentrated model. It is **mode-seeking**: $q$ may lock onto one peak and ignore the rest.

These are tendencies when $q$ comes from a limited family (here, two hand-picked candidates), not guarantees for every model. They still explain why forward-KL training spreads probability over many possible outputs, while reverse-KL objectives often give sharper, less diverse fits.

## Closed form for two Gaussians

For continuous variables with densities $p(x)$ and $q(x)$, the sum becomes an integral, $D_{\mathrm{KL}}(p \,\|\, q) = \int p(x)\ln\frac{p(x)}{q(x)}\,dx$, and everything above carries over. For one-dimensional Gaussians, whose densities are $\mathcal{N}(x;\mu,\sigma^2) = \frac{1}{\sigma\sqrt{2\pi}}\exp\!\left(-\frac{(x-\mu)^2}{2\sigma^2}\right)$, the integral can be done by hand:

$$D_{\mathrm{KL}}\big(\mathcal{N}(\mu_1, \sigma_1^2) \,\|\, \mathcal{N}(\mu_2, \sigma_2^2)\big) = \ln\frac{\sigma_2}{\sigma_1} + \frac{\sigma_1^2 + (\mu_1 - \mu_2)^2}{2\sigma_2^2} - \frac12$$

For $\mathcal{N}(0, 1)$ against $\mathcal{N}(1, 2^2)$ this gives $\ln 2 + \frac{1 + 1}{8} - \frac12 \approx 0.4431$ nats; in the other direction, $\ln\frac12 + \frac{4 + 1}{2} - \frac12 \approx 1.3069$ nats. Again asymmetric.

The special case $\mathcal{N}(\mu, \sigma^2)$ against the standard normal $\mathcal{N}(0, 1)$ is

$$D_{\mathrm{KL}} = \tfrac12\big(\mu^2 + \sigma^2 - 1 - \ln\sigma^2\big)$$

This is the regularisation term of a **variational autoencoder** (VAE): an encoder outputs $\mu$ and $\sigma$ for each input, and this term keeps the encoder's Gaussian close to a standard-normal prior. For $\mu = 0.5$ and $\sigma = 0.8$ it equals $\frac12(0.25 + 0.64 - 1 - \ln 0.64) \approx 0.1681$ nats. It is $0$ exactly at $\mu = 0$, $\sigma = 1$.

```check
question: 'What is $D_{\mathrm{KL}}\big(\mathcal{N}(2, 1) \,\|\, \mathcal{N}(0, 1)\big)$ in nats?'
answer: "2"
accept: ["2.0", "2 nats"]
explanation: 'With $\sigma_1 = \sigma_2 = 1$, $\ln(\sigma_2/\sigma_1) = 0$ and $\sigma_1^2/(2\sigma_2^2) = \frac12$ cancels the $-\frac12$, leaving $(\mu_1 - \mu_2)^2/2 = 4/2 = 2$ nats.'
```

## Where KL shows up in ML

- **VAEs:** the Gaussian term above, added to a reconstruction loss.
- **Distillation:** a student is trained to match a teacher's output distribution $p$ by minimising $D_{\mathrm{KL}}(p \,\|\, q_{\text{student}})$, often at a raised softmax temperature. Since $H(p)$ does not depend on the student, this equals minimising cross-entropy against the teacher's soft labels.
- **RL fine-tuning of language models:** a penalty $\beta\, D_{\mathrm{KL}}(\pi \,\|\, \pi_{\text{ref}})$ is often added to the reward so the tuned policy $\pi$ stays near a reference model $\pi_{\text{ref}}$. This is reverse KL, taken over $\pi$'s own samples.
- **Trust-region methods (and some policy-gradient variants)** bound a KL between the old and new policy to limit how far one update can move.

## Estimating KL from samples

When $p$ or $q$ is too large to sum over (a language model's distribution over all sequences), sample $x_1, \dots, x_n$ from $p$ and average:

$$\widehat{D}_{\mathrm{KL}} = \frac1n\sum_{i=1}^{n}\log\frac{p(x_i)}{q(x_i)}$$

This is unbiased but can be noisy, and individual terms can be negative, even though the true value is not. A common variant, with $r = \frac{q(x)}{p(x)}$, averages $(r - 1) - \log r$ instead. Each term is non-negative because $\log r \le r - 1$, and its mean is still the true KL, provided $q$ has no mass outside the support of $p$: then $\mathbb{E}_p[r - 1] = \sum_x q(x) - 1 = 0$ and $\mathbb{E}_p[-\log r]$ is the KL itself. It is also unbiased, and in many practical settings it has lower variance than the plain log-ratio.

## Summary

- $D_{\mathrm{KL}}(p \,\|\, q) = \sum_x p(x)\log\frac{p(x)}{q(x)} = H(p, q) - H(p)$.
- It is $\ge 0$, zero only if $p = q$ (Jensen's inequality), infinite if $q$ gives zero to something $p$ allows, and not symmetric.
- Forward KL is mode-covering; reverse KL is mode-seeking.
- Between Gaussians it has a closed form; against $\mathcal{N}(0, 1)$ it is $\frac12(\mu^2 + \sigma^2 - 1 - \ln\sigma^2)$.
- It shows up as a regulariser (VAE), a matching loss (distillation) and a leash (fine-tuning penalties).
