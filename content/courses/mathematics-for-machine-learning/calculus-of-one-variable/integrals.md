---
slug: integrals
title: "Integrals, area and accumulation"
summary: "Define the definite integral through Riemann sums, evaluate integrals with antiderivatives, substitution and integration by parts, handle improper integrals, and interpret integrals as accumulated quantities, probabilities and the Gaussian normaliser."
estimated_minutes: 21
prerequisites: [derivatives, summation-and-product-notation]
notation: [definite-integral, antiderivative, gaussian-integral, summation, exponential, natural-log, sigmoid-function, softplus-function]
---

Differentiation asks how fast something changes. Integration asks the reverse: given the rate, how much has accumulated? A speed gives a distance, a probability density gives a probability, and a per-sample loss averaged over a continuum gives an expected loss. This lesson defines the integral as the limit of a sum, shows how derivatives let you compute it exactly, and then collects the integrals that appear in ML.

## Area as a limit of sums

Suppose $f(x) \ge 0$ on $[a, b]$ and you want the area under its graph. Cut $[a, b]$ into $n$ strips of equal width $\Delta x = \frac{b - a}{n}$, with left endpoints $x_i = a + i\,\Delta x$, and approximate each strip by a rectangle. The **Riemann sum** is

$$S_n = \sum_{i=0}^{n-1} f(x_i)\,\Delta x$$

(using left endpoints; right endpoints or midpoints also work). The **definite integral** is the limit as the strips get thinner:

$$\int_a^b f(x)\,dx = \lim_{n \to \infty} S_n$$

The symbol $\int$ is a stretched S for "sum", and $dx$ stands for the width of an infinitesimally thin strip. Where $f$ dips below the axis the rectangles count as negative, so the integral is a **signed** area.

### Worked example: area under $x^2$

Take $f(x) = x^2$ on $[0, 1]$. With $n = 4$ strips, $\Delta x = 0.25$ and left endpoints $0, 0.25, 0.5, 0.75$:

$$S_4 = 0.25\,(0 + 0.0625 + 0.25 + 0.5625) = 0.21875$$

Using right endpoints instead gives $0.46875$. The true area lies between them. Refining to $n = 10$ gives $0.285$ and $0.385$, and for $n = 100$, $0.32835$ and $0.33835$. Both sides squeeze towards $\frac13 \approx 0.3333$, so $\int_0^1 x^2\,dx = \frac13$.

## The fundamental theorem of calculus

Computing limits of sums by hand is hopeless in general. The **fundamental theorem of calculus** connects integrals to derivatives and removes the work. Call $F$ an **antiderivative** of $f$ if $F' = f$. Then

$$\int_a^b f(x)\,dx = F(b) - F(a)$$

A companion statement says the rate of change of the accumulated area is the integrand itself: $\frac{d}{dx}\int_a^x f(t)\,dt = f(x)$. Two antiderivatives of the same $f$ differ by a constant, which cancels in $F(b) - F(a)$. We write $\int f(x)\,dx = F(x) + C$ for the whole family.

With $F(x) = \frac{x^3}{3}$ and $f(x) = x^2$ we get $\int_0^1 x^2\,dx = \frac13 - 0 = \frac13$, matching the sums. Reading the derivative table from the previous lessons backwards gives antiderivatives:

| $f(x)$ | An antiderivative $F(x)$ |
|---|---|
| $x^n$ with $n \ne -1$ | $\dfrac{x^{n+1}}{n+1}$ |
| $\dfrac{1}{x}$ | $\ln\lvert x\rvert$ |
| $e^x$ | $e^x$ |
| $\sigma(x)$ | $\ln(1 + e^x)$ |
| $\cos x$ | $\sin x$ |

The sigmoid row connects to the previous lesson: the softplus is an antiderivative of the sigmoid. So $\int_0^2 \sigma(x)\,dx = \ln(1 + e^2) - \ln 2 \approx 1.4338$.

```check
question: 'What is $\int_0^2 3x^2\,dx$?'
answer: "8"
accept: ["8.0"]
explanation: 'An antiderivative of $3x^2$ is $x^3$. By the fundamental theorem the integral is $2^3 - 0^3 = 8$.'
```

```check
question: 'Let $G(x) = \int_0^x e^{-t^2}\,dt$. What is $G''(0)$?'
answer: "1"
accept: ["1.0"]
explanation: 'By the fundamental theorem (the derivative of an accumulated area is the integrand), $G''(x) = e^{-x^2}$. At $x = 0$ this is $e^0 = 1$. No integration is needed.'
```

## Substitution

Substitution is the chain rule run backwards. If an integrand has the form $g'(x)\,h(g(x))$, set $u = g(x)$, so $du = g'(x)\,dx$, and integrate in $u$. Example: $\int 2x\,e^{x^2}\,dx$. Let $u = x^2$, so $du = 2x\,dx$ and the integral becomes $\int e^u\,du = e^u + C = e^{x^2} + C$. Check by differentiating with the chain rule: $\frac{d}{dx}e^{x^2} = 2x\,e^{x^2}$. For a definite integral you can also change the limits: $\int_0^1 2x\,e^{x^2}\,dx = e^{1} - e^{0} = e - 1 \approx 1.7183$.

## Integration by parts

The product rule run backwards gives $\int u\,dv = uv - \int v\,du$. Use it when the integrand is a product in which one factor gets simpler on differentiation. For $\int x\,e^x\,dx$ take $u = x$ and $dv = e^x\,dx$, so $du = dx$ and $v = e^x$:

$$\int x\,e^x\,dx = x e^x - \int e^x\,dx = (x - 1)e^x + C$$

Then $\int_0^1 x\,e^x\,dx = \big[(x-1)e^x\big]_0^1 = 0 - (-1) = 1$.

## Improper integrals

If a limit of integration is infinite or the integrand blows up, define the integral as a limit. For example

$$\int_1^\infty \frac{1}{x^2}\,dx = \lim_{R \to \infty}\left[-\frac1x\right]_1^R = \lim_{R\to\infty}\left(1 - \frac1R\right) = 1$$

so the integral converges. By contrast $\int_1^\infty \frac{1}{x}\,dx = \lim_{R \to \infty}\ln R = \infty$ diverges, even though $\frac1x$ also tends to $0$. A function tending to zero is not enough; it has to do so fast enough.

```check
question: 'Which improper integral converges?'
choices:
  - '$\int_1^\infty \frac{1}{x}\,dx$'
  - '$\int_1^\infty \frac{1}{x^2}\,dx$'
  - '$\int_1^\infty 1\,dx$'
  - 'None of them'
answer: 1
explanation: '$\int_1^R \frac{1}{x}\,dx = \ln R$ grows without bound, and $\int_1^R 1\,dx = R - 1$ does too. Only $\int_1^R \frac{1}{x^2}\,dx = 1 - \frac1R$ approaches a finite limit, namely $1$.'
```

## Integrals in ML

**Probability.** A continuous random variable has a density $p(x) \ge 0$, and probabilities are integrals: $P(a \le X \le b) = \int_a^b p(x)\,dx$, with $\int_{-\infty}^{\infty} p(x)\,dx = 1$. Probabilities are areas, never the height of the density at a point.

**The Gaussian integral.** The bell curve has no elementary antiderivative, yet its total area is known exactly:

$$\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi} \approx 1.7725$$

The substitution $x = u/\sqrt{2}$ turns this into $\int_{-\infty}^\infty e^{-u^2/2}\,du = \sqrt{2\pi} \approx 2.5066$, so dividing by $\sqrt{2\pi}$ gives a function with area $1$. That is the normalising constant of the standard normal density $\frac{1}{\sqrt{2\pi}}e^{-x^2/2}$.

**Accumulation.** If a quantity changes at rate $r(t)$, its total change from $t = a$ to $t = b$ is $\int_a^b r(t)\,dt$. A loss averaged over a continuum of inputs weighted by a density is an integral, and a sum over many samples is its numerical approximation.

## Numerical integration: the trapezoid rule

Often you cannot find an antiderivative and have only function values on a grid. The **trapezoid rule** replaces the curve by straight segments between neighbouring samples; each strip is a trapezoid of area $\frac{y_i + y_{i+1}}{2}\Delta x$, so

$$\int_a^b f \approx \Delta x\left(\tfrac12 y_0 + y_1 + \cdots + y_{n-1} + \tfrac12 y_n\right)$$

For the samples $y = 0, 1, 4, 9$ of $x^2$ at $x = 0, 1, 2, 3$ (so $\Delta x = 1$) it gives $0.5\cdot 0 + 1 + 4 + 0.5\cdot 9 = 9.5$, against the true $\int_0^3 x^2\,dx = 9$. Trapezoids on a convex curve like this lie above it, so the rule overestimates. Refining the strips on $\int_0^1 x^2\,dx$: with $n = 4$ it gives $0.34375$ and with $n = 10$ it gives $0.335$, against the truth $0.3333$. The error shrinks like $\frac{1}{n^2}$, much faster than left or right sums, whose error shrinks like $\frac{1}{n}$.

```check
question: 'The trapezoid rule is applied to a strictly convex function such as $x^2$, one whose graph bends upwards everywhere. Compared with the exact integral, the estimate is'
choices:
  - 'always too small'
  - 'always too large'
  - 'exactly right'
  - 'too small for some strips and too large for others, with no general pattern'
answer: 1
explanation: 'On a convex curve every chord between two sample points lies on or above the curve, so each trapezoid contains the area under that part of the curve and the total is too large. For $x^2$ on $[0, 1]$ with $4$ strips the estimate $0.34375$ is above the true $0.3333$.'
```
