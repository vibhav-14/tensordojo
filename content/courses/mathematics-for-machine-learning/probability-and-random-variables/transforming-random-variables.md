---
slug: transforming-random-variables
title: "Functions of random variables"
summary: "Derive the distribution of a function of a random variable with the CDF method and the change-of-variables formula, see how densities stretch under multivariate maps, and generate samples from any distribution by inverse transform sampling."
estimated_minutes: 16
prerequisites: [continuous-distributions, determinants, multiple-integrals]
notation: [density-change-of-variables, cumulative-distribution-function, quantile-function]
---

If $X$ is random, so is $Y = g(X)$: a logit passed through a sigmoid, a pixel value scaled to $[0, 1]$, a standard normal turned into a weight. We often know the distribution of $X$ and need the distribution of $Y$. There are two tools, and a famous application: turning uniform random numbers into samples from any distribution.

## The CDF method

When in doubt, go through the CDF. Express $F_Y(y) = P(g(X) \le y)$ as an event about $X$, compute it, and differentiate to get the density.

**Example.** Let $U \sim \mathcal{U}(0, 1)$ and $Y = -\ln(U)/\lambda$ with $\lambda > 0$. Since $-\ln$ is decreasing, $Y \le y$ means $U \ge e^{-\lambda y}$, so for $y \ge 0$

$$F_Y(y) = P(U \ge e^{-\lambda y}) = 1 - e^{-\lambda y}$$

which is the CDF of $\operatorname{Exp}(\lambda)$. A logarithm of a uniform number is an exponential waiting time. The method handles non-monotone maps too: for $Y = X^2$ with $X$ standard normal, $F_Y(y) = P(-\sqrt{y} \le X \le \sqrt{y}) = 2\Phi(\sqrt y) - 1$.

## Change of variables for a monotone map

When $g$ is strictly monotone and differentiable, the CDF method produces a general formula. With $x = g^{-1}(y)$,

$$f_Y(y) = f_X\big(g^{-1}(y)\big)\left|\frac{d}{dy}g^{-1}(y)\right|$$

The first factor says "the density of $X$ at the point that maps to $y$". The second is the **stretching factor**: probability mass in a small interval of width $\Delta x$ is the same after the map, but the interval's width becomes $|g'(x)|\Delta x$, so the density must be divided by $|g'(x)|$, which is the same as multiplying by $|dg^{-1}/dy|$. Where $g$ stretches the axis the density thins out; where it squeezes, the density piles up.

**Linear maps.** For $Y = aX + b$ with $a \ne 0$, $g^{-1}(y) = (y-b)/a$ and the stretch factor is $1/|a|$:

$$f_Y(y) = \frac{1}{|a|}\,f_X\!\left(\frac{y-b}{a}\right)$$

This is the location-scale formula from the last lesson. For $X \sim \mathcal{U}(0, 1)$ and $Y = 3X + 1$, the density is $1/3$ on $[1, 4]$: the same unit of probability spread over three times the length.

```check
question: '$X \sim \mathcal{U}(0, 1)$ and $Y = 3X + 1$. What is the density of $Y$ at $y = 2$?'
answer: "1/3"
accept: ["0.333", "0.33", "0.3333", "1 / 3"]
explanation: '$Y$ is uniform on $[1, 4]$, an interval of length $3$, so its density is $1/3$ there. By the formula, $f_Y(2) = \frac{1}{3}f_X\big(\frac{2-1}{3}\big) = \frac13 \cdot 1$.'
```

**Log-normal.** If $X \sim \mathcal{N}(0, 1)$ and $Y = e^X$, then $g^{-1}(y) = \ln y$ with derivative $1/y$, so

$$f_Y(y) = \phi(\ln y)\cdot\frac{1}{y}, \qquad y > 0$$

At $y = 1$ this is $\phi(0) \approx 0.399$; at $y = 2$ it is $\phi(0.693)/2 \approx 0.157$. Positive quantities that grow multiplicatively, such as file sizes or response times, are often modelled this way.

**Sigmoid of a normal.** If $X \sim \mathcal{N}(0,1)$ and $Y = \sigma(X) = 1/(1+e^{-X})$, then $g^{-1}(y) = \ln\frac{y}{1-y}$ (the logit), whose derivative is $\frac{1}{y(1-y)}$. So

$$f_Y(y) = \frac{\phi\big(\ln\frac{y}{1-y}\big)}{y(1-y)}, \qquad 0 < y < 1$$

At $y = 0.5$ this equals $\phi(0)/0.25 \approx 1.596$, a density above $1$: the sigmoid squeezes the middle of the axis, so probability piles up there. A Gaussian pre-activation turned into a probability gives exactly such a distribution.

```check
question: 'Why does the change-of-variables formula contain the factor $\left|\frac{d}{dy}g^{-1}(y)\right|$?'
choices:
  - 'Because $Y$ must have mean $0$.'
  - 'Because probability in a small interval is preserved by the map, so where $g$ stretches the axis the density must shrink by the same factor.'
  - 'Because $g$ must be linear.'
  - 'Because densities are always derivatives of the map.'
answer: 1
explanation: 'The probability of landing in a tiny interval is the same before and after the map. The interval is stretched by $|g''|$, so density, probability per unit length, is divided by it. The formula holds for any strictly monotone differentiable $g$, not only linear ones, and says nothing about the mean.'
```

## Several variables

For vectors the stretch factor becomes a volume factor. If $\mathbf{y} = \mathbf{g}(\mathbf{x})$ is an invertible differentiable map between spaces of the same dimension, its **Jacobian matrix** collects all partial derivatives $\partial g_i/\partial x_j$ (the many-variable version of the derivative: row $i$ says how output $i$ responds to each input), and the volume scaling is the absolute value of its determinant. The density transforms as

$$f_{\mathbf{Y}}(\mathbf{y}) = f_{\mathbf{X}}\big(\mathbf{g}^{-1}(\mathbf{y})\big)\,\left|\det \mathbf{J}_{\mathbf{g}^{-1}}(\mathbf{y})\right|$$

where $\mathbf{J}_{\mathbf{g}^{-1}}$ is the Jacobian of the inverse map. The one-dimensional formula is the special case of a $1 \times 1$ Jacobian.

The linear case needs only the determinant, from the determinants lesson of the linear systems and maps module. If $\mathbf{Y} = \mathbf{A}\mathbf{X}$ with $\mathbf{A}$ invertible, then $\mathbf{g}^{-1}(\mathbf{y}) = \mathbf{A}^{-1}\mathbf{y}$ and $f_{\mathbf{Y}}(\mathbf{y}) = f_{\mathbf{X}}(\mathbf{A}^{-1}\mathbf{y})/|\det\mathbf{A}|$. Take $\mathbf{X}$ uniform on the unit square, with density $1$, and $\mathbf{A} = \begin{pmatrix} 2 & 0 \\ 1 & 1 \end{pmatrix}$. Then $\det\mathbf{A} = 2$, and $\mathbf{Y}$ is uniform on a parallelogram of area $2$ with density $1/2$: total probability $1/2 \cdot 2 = 1$, as required. Normalising flows, a family of generative models, stack many invertible maps and track this determinant to keep the density exact.

## Inverse transform sampling

The CDF method has a famous converse. If $F$ is a continuous, strictly increasing CDF with inverse $F^{-1}$ (the quantile function), and $U \sim \mathcal{U}(0, 1)$, then

$$X = F^{-1}(U) \quad\text{has CDF } F$$

Proof: $P(X \le x) = P(F^{-1}(U) \le x) = P(U \le F(x)) = F(x)$, since $U$ is uniform on $[0,1]$ and $F(x) \in [0, 1]$.

So any distribution whose quantile function we can compute can be sampled from uniform random numbers.

**Exponential.** With $F(x) = 1 - e^{-\lambda x}$, $F^{-1}(u) = -\ln(1-u)/\lambda$. For $\lambda = 2$ and the uniform draws $u = 0.5$ and $u = 0.75$ we get $x = 0.347$ and $x = 0.693$. For $\lambda = 0.5$ and $u = 0.9$ the draw is $-\ln(0.1)/0.5 \approx 4.61$.

**The error-rate distribution** of the earlier lessons has $F^{-1}(q) = 1 - (1-q)^{1/3}$; the draw $u = 0.875$ gives $1 - 0.125^{1/3} = 1 - 0.5 = 0.5$.

For discrete variables the same idea works with the generalised inverse: sort the values, and return the first one whose cumulative probability reaches $u$. This is how a categorical sample is drawn from a softmax output.

```check
question: 'Use inverse transform sampling for $\operatorname{Exp}(\lambda)$, with $F^{-1}(u) = -\ln(1-u)/\lambda$. What sample does the uniform draw $u = 0.95$ produce when $\lambda = 2$, to two decimal places?'
answer: "1.50"
accept: ["1.5", "1.498", "1.4979"]
explanation: '$-\ln(1 - 0.95)/2 = \ln(20)/2 = 2.9957/2 \approx 1.498$.'
```

## The reparameterisation idea

To sample $X \sim \mathcal{N}(\mu, \sigma^2)$, draw $\varepsilon \sim \mathcal{N}(0, 1)$ and set $X = \mu + \sigma\varepsilon$. The randomness now sits in $\varepsilon$, which does not depend on the parameters, while $X$ is a smooth function of $\mu$ and $\sigma$. A gradient can flow from a loss on $X$ back to $\mu$ and $\sigma$ through that deterministic map. This **reparameterisation trick** underlies variational autoencoders, and it is nothing more than the location-scale transform of this lesson.
