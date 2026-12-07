---
slug: taylor-approximation
title: "Linear and Taylor approximation"
summary: "Approximate a function near a point by its tangent line and by Taylor polynomials, bound the error with the remainder term, and use first- and second-order models of a loss to understand optimisation steps and finite-difference accuracy."
estimated_minutes: 22
prerequisites: [exp-log-and-sigmoid]
notation: [second-order-taylor, taylor-remainder, derivative-prime, second-derivative, exponential, big-o]
---

Most functions in machine learning are too complicated to analyse exactly, but near a single point they look simple. Zoom far enough into a smooth curve and it looks like a straight line; zoom out a little and it looks like a parabola. Taylor approximation makes that precise, and it is the main tool for reasoning about what an optimisation step does and how accurate a numerical derivative is.

## Linearisation

The tangent line at $a$ is the best straight-line fit to $f$ near $a$:

$$f(x) \approx f(a) + f'(a)\,(x - a)$$

It matches $f$ in value and in slope at $a$. This is **linearisation**, and it is just the definition of the derivative read backwards: the change in output is about $f'(a)$ times the change in input.

### Worked example: a square root without a calculator

Take $f(x) = \sqrt{x}$ and $a = 4$. Then $f(4) = 2$ and $f'(x) = \frac{1}{2\sqrt{x}}$, so $f'(4) = \frac14$. To estimate $\sqrt{4.2}$, use $x - a = 0.2$:

$$\sqrt{4.2} \approx 2 + \tfrac14 (0.2) = 2.05$$

The true value is $2.04939\ldots$, so the error is about $0.0006$. The approximation is excellent when $x$ is close to $a$ and degrades as you move away: at $x = 9$ the tangent line predicts $2 + \frac14(5) = 3.25$ against the true value $3$.

```check
question: 'Using the tangent line of $\ln x$ at $a = 1$, what is the estimate of $\ln(1.1)$?'
answer: "0.1"
accept: ["0.10", ".1", "1/10"]
explanation: 'We have $\ln 1 = 0$ and $(\ln x)'' = \frac{1}{x}$, which is $1$ at $x = 1$. So $\ln(1.1) \approx 0 + 1 \cdot (1.1 - 1) = 0.1$. The true value is $0.0953$, so the linear estimate is slightly high.'
```

## Taylor polynomials

Adding the second derivative bends the line into a parabola, and adding more derivatives improves the fit further. The **Taylor polynomial of degree $n$** at $a$ is

$$T_n(x) = \sum_{k=0}^{n} \frac{f^{(k)}(a)}{k!}\,(x - a)^k = f(a) + f'(a)(x - a) + \frac{f''(a)}{2!}(x - a)^2 + \cdots + \frac{f^{(n)}(a)}{n!}(x - a)^n$$

where $f^{(k)}$ is the $k$-th derivative and $k! = 1 \cdot 2 \cdots k$. Its derivatives at $a$ up to order $n$ match those of $f$. The second-order version used most in ML is

$$f(x) \approx f(a) + f'(a)(x - a) + \tfrac{1}{2}f''(a)(x - a)^2$$

For $\sqrt{x}$ at $4$ we have $f''(x) = -\frac14 x^{-3/2}$, so $f''(4) = -\frac{1}{32}$. The new term for $x = 4.2$ is $\frac12 \cdot (-\frac1{32}) \cdot 0.04 = -0.000625$, giving $2.049375$, much closer to $2.049390$ than $2.05$ was.

Around $a = 0$ some standard polynomials are:

$$e^x = 1 + x + \frac{x^2}{2!} + \frac{x^3}{3!} + \cdots, \qquad \sin x = x - \frac{x^3}{3!} + \frac{x^5}{5!} - \cdots, \qquad \ln(1 + x) = x - \frac{x^2}{2} + \frac{x^3}{3} - \cdots$$

For $e^{0.5} = 1.64872\ldots$ the polynomials of degree $0, 1, 2, 3, 4$ give $1,\ 1.5,\ 1.625,\ 1.6458,\ 1.6484$, so each extra term closes in on the true value.

```check
question: 'Using the degree-2 Taylor polynomial of $e^x$ at $0$, what is the estimate of $e^{0.2}$?'
answer: "1.22"
accept: ["1.220"]
explanation: 'The polynomial is $1 + x + \frac{x^2}{2}$. At $x = 0.2$ this is $1 + 0.2 + 0.02 = 1.22$. The true value is $1.2214$.'
```

## How wrong is the approximation?

The difference between $f$ and its Taylor polynomial is the **remainder**. If $f$ has $n+1$ continuous derivatives, a bound for the error is

$$|f(x) - T_n(x)| \le \frac{M}{(n+1)!}\,|x - a|^{n+1}$$

where $M$ is an upper bound on $|f^{(n+1)}|$ between $a$ and $x$. For $e^x$ on $[0, 0.5]$ every derivative is at most $e^{0.5} < 2$, so for $n = 3$ the error is at most $\frac{2}{24}(0.5)^4 \approx 0.0052$, and the actual error is $1.64872 - 1.64583 = 0.0029$, inside the bound.

In big-O notation, the error after the quadratic term is written $O\big((x - a)^3\big)$: for $x$ near $a$ it is at most a constant times $|x - a|^3$. Halving the distance to $a$ cuts that error by a factor of about $8$, while it cuts the quadratic term only by $4$.

**Radius of convergence.** Letting $n \to \infty$ gives a Taylor series, but it does not always converge to $f$ for all $x$. The series for $e^x$ and $\sin x$ converge for every $x$. The series for $\frac{1}{1 - x}$, which is $1 + x + x^2 + \cdots$, converges only for $|x| < 1$, even though the function itself is perfectly well behaved at $x = 2$. The set of $x$ where it works is an interval around $a$ with a **radius of convergence**. A polynomial is a local description, and a good one only within its range.

## First- and second-order models of a loss

Treat a loss $L(\theta)$ in one parameter. A step of size $\Delta\theta$ from $\theta$ changes the loss by

$$L(\theta + \Delta\theta) \approx L(\theta) + L'(\theta)\,\Delta\theta \qquad\text{(first order)}$$

so moving against the sign of $L'$ decreases the loss for a small enough step. This is gradient descent: the step $\Delta\theta = -\eta L'(\theta)$ with learning rate $\eta$ gives a first-order change of $-\eta L'(\theta)^2$, never positive. The linear model is unbounded, though, and says nothing about how far to go. Adding curvature gives a bowl-shaped model,

$$L(\theta + \Delta\theta) \approx L(\theta) + L'(\theta)\,\Delta\theta + \tfrac12 L''(\theta)\,(\Delta\theta)^2$$

When $L'' > 0$ it has a minimum at $\Delta\theta = -\dfrac{L'(\theta)}{L''(\theta)}$. This is the one-dimensional **Newton step**.

Example: $L(\theta) = e^{\theta} - 2\theta$ at $\theta = 0$. Here $L(0) = 1$, $L'(0) = 1 - 2 = -1$ and $L''(0) = 1$. The quadratic model is $1 - \Delta\theta + \frac{(\Delta\theta)^2}{2}$ with minimum at $\Delta\theta = 1$, so Newton moves to $\theta = 1$, while the true minimum of $L$ is at $\theta = \ln 2 \approx 0.693$ (set $L' = e^\theta - 2 = 0$). The model overshoots because the loss curves more sharply to the right than at $0$. A gradient step with $\eta = 0.1$ moves only to $0.1$. The step size matters, and the curvature $L''$ is what tells you how big a safe step is.

## Finite-difference error

Taylor's theorem explains the numerical derivatives of the earlier lesson. Expand $f(x + h) = f(x) + f'(x)h + \frac12 f''(x)h^2 + \cdots$ and rearrange:

$$\frac{f(x+h) - f(x)}{h} = f'(x) + \tfrac12 f''(x)\,h + \cdots$$

so the forward difference has error about $\frac12 f''(x)h$, proportional to $h$. In the central difference the $h^2$ terms of $f(x+h)$ and $f(x-h)$ are equal and cancel, leaving an error of about $\frac16 f'''(x)h^2$. For $f(x) = x^3$ at $x = 1$ with $h = 0.1$, the forward error predicted is $\frac12 \cdot 6 \cdot 0.1 + \frac16 \cdot 6 \cdot 0.01 = 0.31$, matching the $3.31$ observed, and the central error is $\frac16 \cdot 6 \cdot 0.01 = 0.01$, matching $3.01$.

```check
question: 'At the current parameter value a loss has slope $L''(\theta) = -4$ and curvature $L''''(\theta) = 2$. Which step $\Delta\theta$ minimises the second-order model $L(\theta) - 4\Delta\theta + \frac{1}{2}\cdot 2\,(\Delta\theta)^2$?'
choices:
  - '$\Delta\theta = 2$'
  - '$\Delta\theta = -2$'
  - '$\Delta\theta = 4$'
  - '$\Delta\theta = 0.5$'
answer: 0
explanation: 'The model is $L(\theta) - 4\Delta\theta + (\Delta\theta)^2$. Its derivative in $\Delta\theta$ is $-4 + 2\Delta\theta$, which is zero at $\Delta\theta = 2$, and the model curves upwards there, so this is the minimum. This agrees with the Newton step $-L''/L''''$, which is $4/2$.'
```

```check
question: 'A Taylor approximation has an error of order $O\big((x - a)^3\big)$. If you move $x$ twice as close to $a$, by roughly what factor does the error shrink?'
choices:
  - '$2$'
  - '$4$'
  - '$8$'
  - '$16$'
answer: 2
explanation: 'The error is at most a constant times $|x - a|^3$. Halving $|x - a|$ multiplies that bound by $\left(\frac{1}{2}\right)^3 = \frac{1}{8}$, so the error shrinks by a factor of about $8$.'
```
