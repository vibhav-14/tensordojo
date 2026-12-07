---
slug: functions-and-graphs
title: "The function families ML relies on"
summary: "Recognise linear, polynomial, exponential, logarithmic, trigonometric and piecewise functions from their formulas and graphs, and predict what shifting, scaling, reflecting and composing does to a graph."
estimated_minutes: 20
prerequisites: [functions-and-mappings]
problems: [leaky-relu]
labs: [activation-explorer]
notation: [function-value, exponential, natural-log, log-base, relu-function, absolute-value]
---

Calculus is the study of how functions change, so it helps to have a small zoo of functions you can recognise on sight. A handful of families cover most of what appears in machine learning: lines for models, polynomials for features, exponentials and logarithms for probabilities, sines and cosines for positions and periodic signals, and piecewise functions for activations. This lesson names each family, shows what its graph looks like and then explains how to bend a graph by editing its formula.

## Linear and affine functions

A **linear** function has the form $f(x) = mx$. An **affine** function adds a constant, $f(x) = mx + c$, and its graph is a straight line with slope $m$ and vertical intercept $c$. (In ordinary calculus talk, both are often called "linear", but in linear algebra only the version with $c = 0$ is.) The slope is the change in output per unit change in input.

Take $f(x) = 3x - 2$. Then $f(0) = -2$, $f(1) = 1$ and $f(2) = 4$: each step of $1$ in $x$ adds $3$ to the output, wherever you start. That constant rate of change is the defining property of a line, and it is exactly what the derivative will measure for curves that are not straight.

A single neuron before its activation is affine, $z = wx + b$, with weight $w$ as the slope and bias $b$ as the intercept.

## Polynomials

A **polynomial** of degree $n$ is a sum of powers of $x$:

$$p(x) = a_0 + a_1 x + a_2 x^2 + \cdots + a_n x^n, \qquad a_n \ne 0$$

The degree controls the shape. A quadratic $x^2 - 4x + 3$ is a parabola; completing the square gives $(x - 2)^2 - 1$, so its lowest point is at $x = 2$ with value $-1$. A cubic has either no turning points or two. The behaviour for very large $|x|$ is dominated by the highest power: $x^4$ climbs on both sides, while $x^3$ climbs on the right and falls on the left. Polynomial features such as $x, x^2, x^3$ let a linear model fit a curve, because the model stays linear in the coefficients.

## Exponentials and logarithms

An **exponential** function has the form $b^x$ with base $b > 0$. It is always positive, and each step of $1$ in $x$ multiplies the output by $b$. With $b = 2$: $2^0 = 1$, $2^1 = 2$, $2^{10} = 1024$. The most important base is $e \approx 2.71828$, so that $e^x$ is the exponential you meet in sigmoids, softmax and probability densities. Later lessons show why $e$ is special: the slope of $e^x$ at every point equals its height.

The **logarithm** undoes the exponential. $\log_b x$ is the power to which $b$ must be raised to give $x$, so $\log_2 1024 = 10$. It is defined only for $x > 0$. The base-$e$ logarithm is written $\ln x$, and many ML papers write plain $\log$ for it. Three laws do most of the work:

$$\ln(xy) = \ln x + \ln y, \qquad \ln\!\left(\frac{x}{y}\right) = \ln x - \ln y, \qquad \ln(x^k) = k\ln x$$

Changing base is a rescaling: $\log_b x = \dfrac{\ln x}{\ln b}$. The graph of $\ln x$ rises very slowly: $\ln 10 \approx 2.30$ but $\ln 1000 \approx 6.91$. It dives to $-\infty$ as $x$ approaches $0$ from the right, which is why a log-loss punishes a model that assigns near-zero probability to the true label.

```check
question: 'What is $\ln(e^3 \cdot e^{-1})$?'
answer: "2"
accept: ["2.0"]
explanation: 'By the product law the exponents add: $e^3 \cdot e^{-1} = e^2$, and $\ln(e^2) = 2$. Equivalently, $\ln(e^3) + \ln(e^{-1}) = 3 - 1 = 2$.'
```

## Trigonometric functions

$\sin x$ and $\cos x$ (with $x$ in radians) oscillate between $-1$ and $1$ and repeat every $2\pi$, the **period**. They are the same wave shifted by a quarter period: $\cos x = \sin(x + \pi/2)$. Replacing $x$ by $\omega x$ changes the frequency: $\sin(2x)$ completes two cycles in the time $\sin x$ completes one. Sine and cosine appear as the sinusoidal position encodings of transformers, in signal processing and in any model of a repeating pattern such as the hour of the day.

## Piecewise functions: ReLU and absolute value

A **piecewise** function uses different formulas on different parts of its domain. Two of them are everywhere in deep learning:

$$\operatorname{ReLU}(x) = \max(0, x) = \begin{cases} x & x > 0 \\ 0 & x \le 0 \end{cases} \qquad\qquad |x| = \begin{cases} x & x \ge 0 \\ -x & x < 0 \end{cases}$$

Both are built from straight pieces joined at a **kink** at $x = 0$. The leaky ReLU keeps a small slope $\alpha$ on the negative side, $x$ for $x > 0$ and $\alpha x$ otherwise, so negative inputs still pass a weak signal. The lab plots these activations on shared axes: drag the input along the axis and compare the value and slope of each curve at that point.

```lab
key: activation-explorer
```

## Transforming a graph

Editing the formula of $f$ in a systematic way moves or stretches its graph in a predictable way. Starting from $y = f(x)$:

| New formula | Effect on the graph |
|---|---|
| $f(x - h)$ | shift right by $h$ (left if $h < 0$) |
| $f(x) + k$ | shift up by $k$ |
| $a\,f(x)$ | scale vertically by the factor $|a|$ (also flip over the $x$-axis if $a < 0$) |
| $f(bx)$ | scale horizontally by the factor $1/|b|$ (also mirror in the $y$-axis if $b < 0$) |

The sign in the first row trips people up: replacing $x$ by $x - h$ moves the graph in the *opposite* direction to the sign, because the output you used to get at $x$ now appears when $x - h$ equals that old input, that is, at $x$ larger by $h$.

### Worked example: where does a neuron switch on?

Take the neuron $\operatorname{ReLU}(2x - 3)$. Factor out the weight: $2x - 3 = 2(x - 1.5)$, and since $\max(0, 2u) = 2\max(0, u)$ for the same $u$,

$$\operatorname{ReLU}(2x - 3) = 2\,\operatorname{ReLU}(x - 1.5)$$

So the graph is the plain ReLU shifted right by $1.5$ and stretched vertically by a factor of $2$. The kink sits at $x = 1.5$, where the pre-activation $2x - 3$ crosses zero. In general the kink of $\operatorname{ReLU}(wx + b)$ is at $x = -b/w$, so the bias slides the activation threshold and the weight sets how steeply the output rises after it.

```check
question: 'The graph of $y = f(x)$ passes through the point $(3, 5)$. Which point must the graph of $y = f(x - 2) + 1$ pass through?'
choices:
  - '$(1, 6)$'
  - '$(5, 6)$'
  - '$(5, 4)$'
  - '$(1, 4)$'
answer: 1
explanation: 'The new function equals $f(\text{input} - 2) + 1$, so it reproduces the old output $f(3) = 5$ when the input is $5$, and then adds $1$, giving $(5, 6)$. The $-2$ inside the bracket moves the graph right by $2$, and the $+1$ outside lifts it by $1$.'
```

## Monotonicity

A function is **increasing** on an interval if larger inputs never give smaller outputs, and **strictly increasing** if larger inputs always give strictly larger outputs; decreasing is the mirror image. Monotonic functions are well behaved for optimisation and for probabilities. $e^x$ and $\ln x$ are strictly increasing; the sigmoid $\sigma(x) = \frac{1}{1 + e^{-x}}$ is strictly increasing on all of $\mathbb{R}$, so a higher score always means a higher probability. ReLU is increasing but not strictly: it is flat on $x \le 0$. Because ReLU outputs the same value for every negative input, it cannot be inverted there, whereas the leaky ReLU with $\alpha > 0$ is strictly increasing and invertible.

## Even and odd functions

A function is **even** if $f(-x) = f(x)$ for every $x$: its graph is mirrored by the $y$-axis. It is **odd** if $f(-x) = -f(x)$: the graph is unchanged by turning it half a turn about the origin. Examples: $x^2$, $|x|$ and $\cos x$ are even; $x^3$, $\sin x$ and $\tanh x = \frac{e^x - e^{-x}}{e^x + e^{-x}}$ are odd. Most functions are neither: $e^x$ and ReLU are neither even nor odd, and $x^2 + x$ is a mix. Symmetry cuts work in half, since an even or odd function is known everywhere once you know it for $x \ge 0$.

```check
question: 'Which of these functions is odd?'
choices:
  - '$x^2 + 1$'
  - '$|x|$'
  - '$x^3 - x$'
  - '$e^x$'
answer: 2
explanation: 'For $f(x) = x^3 - x$, $f(-x) = -x^3 + x = -f(x)$, so it is odd. $x^2 + 1$ and $|x|$ satisfy $f(-x) = f(x)$, so they are even. $e^{-x}$ is neither $e^x$ nor $-e^x$, so $e^x$ is neither even nor odd.'
```

Next you will meet the idea that makes calculus possible: what happens to a function's output as its input gets close to a point. That is a limit.
