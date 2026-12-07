---
slug: derivatives
title: "The derivative and its rules"
summary: "Define the derivative as the limit of difference quotients, read it as slope and rate of change, differentiate with the power, sum, product and quotient rules, and see why ReLU has no derivative at zero and how to estimate derivatives numerically."
estimated_minutes: 22
prerequisites: [limits-and-continuity]
problems: [leaky-relu]
labs: [activation-explorer]
notation: [derivative-prime, derivative-leibniz, second-derivative, time-derivative, exponential, natural-log]
---

Training a model means nudging its parameters so that a loss goes down, and to nudge sensibly you need to know how much the loss changes when a parameter changes a little. For a function of one variable that quantity is the derivative. This lesson builds it from the limits of the previous lesson, collects the rules you need to compute it, and ends with how to check a derivative numerically.

## From secant to tangent

Pick two points on the graph of $f$, at $x$ and at $x + h$. The straight line through them is a **secant**, and its slope is the **difference quotient**

$$\frac{f(x + h) - f(x)}{h}$$

the average rate of change of $f$ over a step of size $h$. Now let the second point slide towards the first. If the secant slopes settle towards a single value, that value is the slope of the curve at $x$, and the secant becomes the **tangent line**.

$$f'(x) = \lim_{h \to 0} \frac{f(x + h) - f(x)}{h}$$

When this limit exists, $f$ is **differentiable** at $x$ and $f'(x)$ is its **derivative**. It tells you how fast the output changes per unit change of the input, right there: if $f'(3) = 5$, a small step $\Delta x$ from $3$ changes the output by about $5\,\Delta x$.

### Worked example: the derivative of $x^2$

For $f(x) = x^2$,

$$\frac{(x+h)^2 - x^2}{h} = \frac{2xh + h^2}{h} = 2x + h$$

The division by $h$ is legitimate because $h \ne 0$ inside a limit. As $h \to 0$ this tends to $2x$, so $f'(x) = 2x$. At $x = 3$ the slope is $6$: stepping from $3$ to $3.01$ changes $x^2$ from $9$ to $9.0601$, a change of $0.0601$, which is close to $6 \times 0.01 = 0.06$.

## Notation

The same derivative has several names. Lagrange's $f'(x)$ is compact. Leibniz's $\frac{df}{dx}$ shows which variable is being varied, and $\frac{d}{dx}$ is the operator "differentiate with respect to $x$". Treat $\frac{df}{dx}$ as one symbol, not a fraction to cancel at will, though the chain rule soon makes it behave like one. Newton's dot, $\dot{x} = \frac{dx}{dt}$, is used when the variable is time, for example how a parameter moves along a training run. Second and higher derivatives stack the primes: $f''(x)$ is the derivative of $f'$, measuring how fast the slope itself changes. For $f(x) = x^3$ we get $f'(x) = 3x^2$ and $f''(x) = 6x$. A positive $f''$ means the graph bends upwards, like a bowl.

## Rules that save you from limits

Computing every derivative from the limit would be tedious. A few facts cover most functions you meet. For constants $c$ and $n$:

| Function | Derivative |
|---|---|
| $c$ | $0$ |
| $x^n$ | $n\,x^{n-1}$ |
| $e^x$ | $e^x$ |
| $\ln x$ | $\dfrac{1}{x}$ |
| $\sin x$ | $\cos x$ |
| $\cos x$ | $-\sin x$ |

(That $e^x$ is its own derivative is what makes $e$ special, and the next lessons explain why $\ln x$ has derivative $\frac1x$.) Differentiation is **linear**: $(af + bg)' = a f' + b g'$. So

$$\frac{d}{dx}\left(3x^4 - 2x\right) = 12x^3 - 2$$

and at $x = 1$ the slope is $10$.

```check
question: 'What is the derivative of $3x^4 - 2x$ at $x = 1$?'
answer: "10"
accept: ["10.0"]
explanation: 'By linearity and the power rule, the derivative is $12x^3 - 2$. At $x = 1$ this is $12 - 2 = 10$.'
```

### Product and quotient

Derivatives of products and quotients are not the products or quotients of derivatives. The correct rules are

$$(fg)' = f'g + fg', \qquad \left(\frac{f}{g}\right)' = \frac{f'g - fg'}{g^2}$$

where the quotient rule needs $g(x) \ne 0$. To see why the product rule has two terms, imagine a rectangle with sides $f$ and $g$ that both grow: its area grows from each side's growth times the other side's length.

Example: $\frac{d}{dx}\left(x\,e^x\right) = 1 \cdot e^x + x \cdot e^x = (1 + x)e^x$, which is $e \cdot 2 \approx 5.437$ at $x = 1$. Example with a quotient: for $f(x) = \frac{x}{1 + x^2}$,

$$f'(x) = \frac{1 \cdot (1 + x^2) - x \cdot 2x}{(1 + x^2)^2} = \frac{1 - x^2}{(1 + x^2)^2}$$

At $x = 2$ this is $\frac{1 - 4}{25} = -0.12$: the graph is already falling there.

```check
question: 'What is the derivative of $x\,e^x$ at $x = 0$?'
answer: "1"
accept: ["1.0"]
explanation: 'The product rule gives $(x e^x)'' = e^x + x e^x = (1 + x)e^x$. At $x = 0$ this is $(1 + 0) \cdot 1 = 1$.'
```

## Differentiability and kinks

If $f$ is differentiable at $a$, it is continuous at $a$: the difference quotient can only settle if the function does not jump. The converse fails. A function can be continuous and still have no derivative at a point because the two one-sided slopes disagree.

The ReLU is the leading example. For $x > 0$ the function is $x$ with slope $1$; for $x < 0$ it is $0$ with slope $0$. At $x = 0$ the difference quotient is $\frac{\max(0, h)}{h}$, which is $1$ for $h > 0$ and $0$ for $h < 0$. The two one-sided limits are different, so $\operatorname{ReLU}'(0)$ does not exist. $|x|$ behaves the same way, with slopes $-1$ and $+1$ either side of $0$.

Backpropagation still needs a number at the kink. Any slope between the two one-sided slopes gives a valid **subgradient**, here any value in $[0, 1]$ for ReLU. In practice deep learning libraries pick one convention, often $0$, and move on; because a continuous input lands exactly on $0$ rarely, it seldom matters. The leaky ReLU has one-sided slopes $\alpha$ and $1$ at its kink, so it has a kink too, but its slope never drops to zero. Use the lab to read off the slope of the activations on either side of $0$.

```lab
key: activation-explorer
```

```check
question: 'What is true of $\operatorname{ReLU}(x) = \max(0, x)$ at $x = 0$?'
choices:
  - 'It is differentiable with derivative $0$'
  - 'It is differentiable with derivative $1$'
  - 'It is continuous but not differentiable'
  - 'It is neither continuous nor differentiable'
answer: 2
explanation: 'The value $\max(0, h)$ shrinks to $0$ as $h \to 0$, so ReLU is continuous at $0$. The one-sided slopes are $0$ from the left and $1$ from the right. They disagree, so the derivative does not exist there, although any number in $[0, 1]$ is a valid subgradient.'
```

## Numerical derivatives

You can estimate $f'(x)$ without any algebra by evaluating $f$ near $x$. The **forward difference** uses the quotient above with a small $h$. The **central difference** looks both ways:

$$f'(x) \approx \frac{f(x + h) - f(x - h)}{2h}$$

Try $f(x) = x^3$ at $x = 1$, where the true slope is $3$ and $h = 0.1$:

- forward: $\frac{1.1^3 - 1}{0.1} = \frac{0.331}{0.1} = 3.31$, an error of $0.31$;
- central: $\frac{1.1^3 - 0.9^3}{0.2} = \frac{1.331 - 0.729}{0.2} = 3.01$, an error of only $0.01$.

The central version is far more accurate because its errors cancel to first order: for step $h$ the forward error scales like $h$, but the central error scales like $h^2$. The Taylor lesson shows why. Shrinking $h$ cannot go on forever because of rounding in the subtraction, as the previous lesson warned; values around $10^{-5}$ to $10^{-6}$ are a common compromise in double precision. Comparing an analytic gradient against a finite-difference estimate is a standard way to catch bugs in hand-written backward passes.

```check
question: 'Use the central difference with $h = 0.5$ to estimate the derivative of $f(x) = x^2$ at $x = 2$. What do you get?'
answer: "4"
accept: ["4.0"]
explanation: 'The estimate is $\frac{f(2.5) - f(1.5)}{2 \cdot 0.5} = \frac{6.25 - 2.25}{1} = 4$, which equals the exact derivative $2x = 4$. For a quadratic the central difference is exact for any $h$, because the error terms cancel.'
```

The product and quotient rules handle functions built by multiplying and dividing. The next lesson handles functions built by feeding one function into another, which covers essentially every neural network.
