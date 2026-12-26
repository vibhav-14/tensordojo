---
slug: exp-log-and-sigmoid
title: "Exponentials, logarithms, sigmoid and log-sum-exp"
summary: "Use the algebra and calculus of exponentials and logarithms, derive the sigmoid, tanh and softplus derivatives, and compute log-sum-exp and softmax without overflow using the max-shift trick."
estimated_minutes: 20
prerequisites: [chain-rule, floating-point]
problems: [sigmoid, stable-softmax]
labs: [activation-explorer, softmax-temperature]
notation: [exponential, natural-log, log-base, sigmoid-function, tanh-function, softplus-function, log-sum-exp-function, softmax-function]
---

Exponentials and logarithms are the working language of probability in ML. Sigmoid and softmax turn scores into probabilities with exponentials, and losses turn products of probabilities into sums of logs. This lesson collects the algebra and the calculus of these functions and then shows the numerical trick that every implementation of softmax relies on.

## Laws you will use constantly

For $a, b$ real and $x, y > 0$:

$$e^{a+b} = e^a e^b, \qquad (e^a)^k = e^{ak}, \qquad \ln(xy) = \ln x + \ln y, \qquad \ln(e^a) = a, \qquad e^{\ln x} = x$$

Logs of other bases are rescalings of the natural log, $\log_b x = \frac{\ln x}{\ln b}$. In particular $\log_2 x = \frac{\ln x}{\ln 2} \approx 1.4427\,\ln x$. The base only sets the unit of information: a **bit** for base $2$ and a **nat** for base $e$, with $1$ bit $= \ln 2 \approx 0.6931$ nats. ML code uses nats because the natural log has the simplest derivative.

**Derivatives.** From the previous lesson, $\frac{d}{dx}e^x = e^x$. To find the derivative of $\ln x$, differentiate both sides of $e^{\ln x} = x$ with the chain rule:

$$e^{\ln x}\cdot(\ln x)' = 1 \;\Longrightarrow\; (\ln x)' = \frac{1}{e^{\ln x}} = \frac{1}{x}$$

So the log has slope $\frac{1}{x}$: steep near $0$, flat for large $x$. By the chain rule, $\frac{d}{dx}\ln(g(x)) = \frac{g'(x)}{g(x)}$, and $\frac{d}{dx}e^{g(x)} = g'(x)\,e^{g(x)}$.

```check
question: 'What is $\sigma(\ln 3)$, where $\sigma(x) = \frac{1}{1 + e^{-x}}$?'
answer: "0.75"
accept: ["3/4", ".75", "75%"]
explanation: 'Since $e^{-\ln 3} = \frac{1}{3}$, we get $\sigma(\ln 3) = \frac{1}{1 + 1/3} = \frac{3}{4} = 0.75$. In general $\sigma(\ln\text{odds})$ returns the probability, which is why the sigmoid turns log-odds into probabilities.'
```

## The sigmoid and its relatives

The **sigmoid** $\sigma(x) = \frac{1}{1 + e^{-x}}$ maps every real number into $(0, 1)$. Two properties are worth remembering. It is symmetric about the point $(0, \frac12)$: $\sigma(-x) = 1 - \sigma(x)$. And its derivative, found with the chain rule in the previous lesson, is expressed through its own value:

$$\sigma'(x) = \sigma(x)\big(1 - \sigma(x)\big)$$

This reaches its maximum $\frac14$ at $x = 0$ and falls towards $0$ in both tails. For example $\sigma(2) \approx 0.8808$, so $\sigma'(2) \approx 0.8808 \times 0.1192 \approx 0.105$. Implementations reuse the forward value to get the slope almost for free.

The **hyperbolic tangent** $\tanh x = \frac{e^x - e^{-x}}{e^x + e^{-x}}$ is a rescaled sigmoid: $\tanh x = 2\sigma(2x) - 1$. It maps to $(-1, 1)$, is odd, and has derivative $1 - \tanh^2 x$, with maximum slope $1$ at the origin. For instance $\tanh 0.7 \approx 0.6044$, and $2\sigma(1.4) - 1 \approx 0.6044$ as well.

The **softplus** $\operatorname{softplus}(x) = \ln(1 + e^x)$ is a smooth, always-positive version of ReLU: it is close to $0$ for very negative $x$ and close to $x$ for large $x$, with no kink. Its derivative is

$$\frac{d}{dx}\ln(1 + e^x) = \frac{e^x}{1 + e^x} = \sigma(x)$$

so the softplus is an antiderivative of the sigmoid, and the sigmoid is a smoothed version of ReLU's step-shaped slope. Move the input in the lab and watch each curve's slope.

```lab
key: activation-explorer
```

## Log-sum-exp

For a vector $\mathbf{x} = (x_1, \dots, x_n)$,

$$\operatorname{LSE}(\mathbf{x}) = \log\sum_{i=1}^{n} e^{x_i}$$

It is a smooth stand-in for the maximum: it always lies between $\max_i x_i$ and $\max_i x_i + \log n$. With two equal scores, $\operatorname{LSE}(0, 0) = \ln(e^0 + e^0) = \ln 2 \approx 0.693$, a little above the maximum $0$.

### The overflow problem and the max-shift trick

Computing the formula literally breaks on large scores. In 64-bit floating point $e^{x}$ overflows to infinity once $x$ exceeds about $709.78$, so for $\mathbf{x} = (1000, 1001, 1002)$ every exponential is infinite, and the result is useless. The fix uses the law $e^{x_i} = e^{m}e^{x_i - m}$ with $m = \max_i x_i$:

$$\operatorname{LSE}(\mathbf{x}) = m + \log\sum_{i=1}^{n} e^{x_i - m}$$

Every exponent is now $\le 0$, so every term lies in $(0, 1]$ and the largest is exactly $1$, so the sum is at least $1$ and the log is safe. Worked out for $(1000, 1001, 1002)$ with $m = 1002$:

$$1002 + \ln\left(e^{-2} + e^{-1} + 1\right) = 1002 + \ln 1.5032 \approx 1002.4076$$

The algebra is identical, only the order of operations changed to keep numbers in range.

```check
question: 'Why does the max-shift trick subtract $m = \max_i x_i$ rather than, say, the smallest score?'
choices:
  - 'Subtracting the maximum makes every exponent at most $0$, so no term can overflow'
  - 'It changes the value of the log-sum-exp so that it is smaller and easier to store'
  - 'It makes the scores sum to $1$'
  - 'Subtracting the minimum would give a wrong answer'
answer: 0
explanation: 'Subtracting any constant and adding it back leaves the result exactly unchanged, so the minimum would also be correct in exact arithmetic. But subtracting the minimum would leave large positive exponents that still overflow. The maximum makes every exponent $\le 0$.'
```

## Softmax

The **softmax** turns scores into a probability vector:

$$\operatorname{softmax}(\mathbf{x})_i = \frac{e^{x_i}}{\sum_j e^{x_j}} = \exp\big(x_i - \operatorname{LSE}(\mathbf{x})\big)$$

The second form shows that softmax is invariant to shifting every score by the same constant, which is exactly why the max-shift trick is legitimate. For $\mathbf{x} = (1000, 1001, 1002)$, softmax is approximately $(0.0900, 0.2447, 0.6652)$: only the differences between scores matter. For two scores $(x, 0)$ the first output is $\frac{e^{x}}{e^x + 1} = \sigma(x)$, so the sigmoid is the two-class special case of softmax. When one input $x_j$ is varied with the others held fixed, the derivative of an output is $\operatorname{softmax}_i\,(\mathbb{1}[i = j] - \operatorname{softmax}_j)$, where $\mathbb{1}[i = j]$ is $1$ if $i = j$ and $0$ otherwise. For $i = j$ and two classes this is the familiar $\sigma(1 - \sigma)$. The general many-variable form is a topic for the multivariable module.

The **temperature** version divides the scores by $T$ first: a low $T$ sharpens the distribution towards the largest score, a high $T$ flattens it. The second lab lets you drag the logits and the temperature, and shows the plain formula break down for large logits.

```lab
key: softmax-temperature
```

```check
question: 'What is $\operatorname{softmax}(\ln 2,\, 0)$, that is, the pair $\left(\frac{e^{\ln 2}}{e^{\ln 2} + e^0},\ \frac{e^0}{e^{\ln 2} + e^0}\right)$?'
choices:
  - '$\left(\frac{1}{2}, \frac{1}{2}\right)$'
  - '$\left(\frac{2}{3}, \frac{1}{3}\right)$'
  - '$\left(\frac{1}{3}, \frac{2}{3}\right)$'
  - '$\left(\frac{3}{4}, \frac{1}{4}\right)$'
answer: 1
explanation: 'The exponentials are $e^{\ln 2} = 2$ and $e^0 = 1$, summing to $3$. So the probabilities are $\frac{2}{3}$ and $\frac{1}{3}$.'
```

## Log-probabilities

Probabilities of independent events multiply, and long products underflow. Two hundred events with probability $0.01$ each have joint probability $10^{-400}$, which 64-bit floats round to exactly $0.0$ (the smallest positive double is about $5 \times 10^{-324}$, and the smallest normal one about $2.2 \times 10^{-308}$). But the log of the product is the sum $200\ln 0.01 \approx -921.03$, an ordinary number. This is why models work with **log-probabilities**: sums are safe where products are not, and the log is increasing, so the same parameters maximise both. A stable **log-softmax** is $x_i - \operatorname{LSE}(\mathbf{x})$, computed with the max-shift, and the cross-entropy loss of a classifier is built directly from it. The practice problems apply these ideas: the sigmoid problem asks for values that must not overflow for very negative inputs, and the softmax problem asks for the max-shift directly.
