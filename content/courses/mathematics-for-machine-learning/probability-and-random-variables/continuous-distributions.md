---
slug: continuous-distributions
title: "Continuous distributions"
summary: "Recognise and use the uniform, normal, exponential, Laplace, beta and gamma distributions: their densities, parameters, means and variances, and the roles they play in modelling, priors and initialisation."
estimated_minutes: 17
prerequisites: [variance-and-moments]
notation: [uniform-distribution, normal-distribution, standard-normal-functions, exponential-distribution, laplace-distribution, beta-distribution, gamma-distribution]
---

Continuous distributions describe quantities that vary smoothly: weights, losses, waiting times, probabilities themselves. Like the discrete families, each has a story and a handful of facts worth knowing. Throughout, a density $f$ is a rate: probabilities are areas under it.

## Uniform

$X \sim \mathcal{U}(a, b)$ has constant density $\frac{1}{b-a}$ on $[a, b]$ and $0$ outside. Every sub-interval of the same length is equally likely.

$$\mathbb{E}[X] = \frac{a+b}{2}, \qquad \operatorname{Var}(X) = \frac{(b-a)^2}{12}$$

Weight initialisers often draw from $\mathcal{U}(-r, r)$. With $r = 0.1$, the variance is $0.2^2/12 \approx 0.00333$ and the standard deviation $\approx 0.0577$: a uniform on $[-r, r]$ has standard deviation $r/\sqrt{3}$, so $r$ is chosen to hit a target variance. The uniform on $[0, 1]$ is also the raw material of random number generators; the next lesson turns it into any other distribution.

## Normal

The **normal** (Gaussian) distribution $X \sim \mathcal{N}(\mu, \sigma^2)$ has density

$$f(x) = \frac{1}{\sigma\sqrt{2\pi}}\exp\!\left(-\frac{(x-\mu)^2}{2\sigma^2}\right)$$

with mean $\mu$ and variance $\sigma^2$. Note that the second parameter is the *variance*; some software takes the standard deviation instead. It is a symmetric bell centred at $\mu$.

The **standard normal** $Z \sim \mathcal{N}(0, 1)$ has density $\phi(z) = e^{-z^2/2}/\sqrt{2\pi}$ and CDF $\Phi(z) = P(Z \le z)$, which has no closed form but is tabulated and built into every numerical library. Key values: $\Phi(0) = 0.5$, $P(|Z| \le 1) \approx 0.683$, $P(|Z| \le 1.96) \approx 0.950$ and $P(|Z| \le 3) \approx 0.997$.

**Location-scale.** Every normal is a shifted, stretched standard normal: if $Z \sim \mathcal{N}(0,1)$ then $\mu + \sigma Z \sim \mathcal{N}(\mu, \sigma^2)$, and conversely $(X - \mu)/\sigma$ is standard normal. So any normal probability reduces to $\Phi$. Suppose the validation loss across random seeds is $\mathcal{N}(0.52, 0.03^2)$. The chance of a seed doing better than $0.46$ is

$$P(X < 0.46) = \Phi\!\left(\frac{0.46 - 0.52}{0.03}\right) = \Phi(-2) \approx 0.0228$$

The normal is the most important distribution in the subject, for three reasons: it is the stable limit of sums of many small effects (the central limit theorem, later), its maths is unusually clean (sums, scalings and conditionings of normals stay normal), and it is fully described by just a mean and a variance. Gaussian noise, Gaussian priors and Gaussian initialisation are everywhere, though real data is often heavier-tailed than a normal.

```check
question: 'A latency is modelled as $\mathcal{N}(100, 20^2)$ milliseconds. About what fraction of requests take longer than $140$ ms? (Use $P(|Z| \le 1.96) \approx 0.95$.)'
choices:
  - 'About $2.5\%$, since $140$ is $2$ standard deviations above the mean.'
  - 'About $5\%$.'
  - 'About $16\%$.'
  - 'About $40\%$.'
answer: 0
explanation: '$(140 - 100)/20 = 2$ standard deviations above the mean. The two-sided probability beyond $\pm 1.96$ is about $5\%$, so the upper tail alone is about $2.5\%$ (more precisely $1 - \Phi(2) \approx 0.0228$).'
```

## Exponential

$X \sim \operatorname{Exp}(\lambda)$, for $x \ge 0$, models a waiting time with a constant event rate $\lambda$:

$$f(x) = \lambda e^{-\lambda x}, \qquad F(x) = 1 - e^{-\lambda x}, \qquad \mathbb{E}[X] = \frac{1}{\lambda}, \qquad \operatorname{Var}(X) = \frac{1}{\lambda^2}$$

If requests arrive at rate $\lambda = 4$ per second, the gap until the next request exceeds half a second with probability $P(X > 0.5) = e^{-4 \cdot 0.5} = e^{-2} \approx 0.135$. The exponential is the continuous cousin of the geometric distribution and is **memoryless**: for $s, t \ge 0$,

$$P(X > s + t \mid X > s) = \frac{e^{-\lambda(s+t)}}{e^{-\lambda s}} = e^{-\lambda t} = P(X > t)$$

Having waited $s$ already does not shorten the remaining wait. It is the only continuous distribution with this property. Events with exponential gaps form a Poisson process, which links it to the Poisson distribution.

```check
question: 'A job has an exponential run time with mean $10$ minutes. It has already run for $30$ minutes. What is the probability it runs more than $5$ further minutes?'
choices:
  - '$e^{-3.5}$'
  - '$e^{-0.5}$'
  - '$e^{-3}$'
  - '$e^{-0.5} \cdot e^{-3}$'
answer: 1
explanation: 'The rate is $\lambda = 1/10$. By memorylessness the time already run is irrelevant, so the probability is $P(X > 5) = e^{-5/10} = e^{-0.5} \approx 0.607$.'
```

## Laplace

$X \sim \operatorname{Laplace}(\mu, b)$ has density $\frac{1}{2b}e^{-|x-\mu|/b}$: two exponentials back to back, with mean $\mu$ and variance $2b^2$. Compared with a normal of the same variance it has a sharper peak and heavier tails. With variance $1$ (so $b = 1/\sqrt2$), the probability of landing more than $3$ units from the mean is $e^{-3\sqrt2} \approx 0.0144$, against $0.0027$ for the standard normal.

The Laplace distribution appears in a classical correspondence: placing a Gaussian prior on weights corresponds to $L_2$ regularisation (a $\|\mathbf{w}\|_2^2$ penalty), and placing a Laplace prior corresponds to $L_1$ regularisation, which favours exact zeros.

## Beta

$X \sim \operatorname{Beta}(\alpha, \beta)$ lives on $[0, 1]$ with density proportional to $x^{\alpha-1}(1-x)^{\beta-1}$:

$$\mathbb{E}[X] = \frac{\alpha}{\alpha+\beta}, \qquad \operatorname{Var}(X) = \frac{\alpha\beta}{(\alpha+\beta)^2(\alpha+\beta+1)}$$

It is the natural distribution for an unknown *probability*: a click rate, an accuracy, a mixing weight. $\operatorname{Beta}(1, 1)$ is uniform. $\operatorname{Beta}(1, 3)$ has density $3(1-x)^2$, the error-rate example from earlier lessons, with mean $1/4$. $\operatorname{Beta}(3, 7)$ has mean $0.3$ and variance $\frac{21}{100 \cdot 11} \approx 0.0191$, so $\sigma \approx 0.138$. Larger $\alpha + \beta$ means a more concentrated, more confident belief, which is how the Beta distribution is used as a prior for a Bernoulli probability.

## Gamma

$X \sim \operatorname{Gamma}(k, \theta)$ with shape $k > 0$ and scale $\theta > 0$ lives on $x > 0$ with density proportional to $x^{k-1}e^{-x/\theta}$:

$$\mathbb{E}[X] = k\theta, \qquad \operatorname{Var}(X) = k\theta^2$$

It models positive quantities such as total waiting time, precisions (inverse variances) and rates. With $k = 1$ it is the exponential with $\lambda = 1/\theta$. $\operatorname{Gamma}(3, 2)$ has mean $6$ and variance $12$. **Convention warning:** many libraries and papers parametrise the gamma by a *rate* $1/\theta$ instead of the scale, which changes the formulas. Check before using one.

## Student's t, in outline

The Student's $t$ distribution with $\nu$ degrees of freedom looks like a normal but has heavier tails, with polynomial rather than exponential decay. As $\nu \to \infty$ it approaches the standard normal; at $\nu = 1$ it is the Cauchy distribution, which has no mean. It is used when data may contain outliers and when estimating a mean from few samples, because its heavier tails widen the plausible range of the mean when the variance must itself be estimated from few points.

## Location-scale families

The normal, Laplace and uniform are all **location-scale families**: if $X$ has one density, then $\mu + \sigma X$ has the same shape, shifted by $\mu$ and stretched by $\sigma$, and its density is $\frac{1}{\sigma}f\!\left(\frac{x-\mu}{\sigma}\right)$. The factor $1/\sigma$ keeps the total area at $1$. The next lesson explains where it comes from.

```check
question: 'Which pairing of distribution and typical use is the most appropriate?'
choices:
  - 'Beta: the uncertain click rate of an ad, a number between $0$ and $1$.'
  - 'Exponential: a class label among ten classes.'
  - 'Uniform: the sum of many small independent effects.'
  - 'Normal: the number of rare events in an hour.'
answer: 0
explanation: 'A Beta variable lives on $[0, 1]$, so it suits an unknown probability. An exponential is a positive waiting time, a class label is categorical, a sum of many small effects tends to a normal, and event counts are discrete, so they suit a Poisson rather than a continuous normal.'
```
