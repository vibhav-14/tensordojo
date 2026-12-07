---
slug: chain-rule
title: "Differentiating compositions"
summary: "Differentiate compositions of functions with the chain rule, trace derivatives through a chain of nested operations by multiplying local derivatives, and see why this single rule is the idea behind backpropagation."
estimated_minutes: 19
prerequisites: [derivatives]
problems: [sigmoid]
notation: [chain-rule-lagrange, chain-rule-leibniz, function-composition, sigmoid-function, derivative-prime, derivative-leibniz]
---

A neural network is a long composition: the output of one operation feeds the next, and the loss sits at the end. To train it you need the derivative of the loss with respect to a parameter buried at the start of the chain. The rule that gives you this is the chain rule, and it is short enough to state in one line.

## The rule

Recall that $(f \circ g)(x) = f(g(x))$: apply $g$ first, then $f$. The chain rule says

$$(f \circ g)'(x) = f'\big(g(x)\big)\cdot g'(x)$$

In words: the slope of the whole equals the slope of the outer function, evaluated at the inner function's output, times the slope of the inner function. The reason is that a small change $\Delta x$ in the input changes the inner output by about $g'(x)\,\Delta x$, and that change in $g$'s output changes $f$ by about $f'(g(x))$ times it. Rates multiply.

Leibniz's notation makes the pattern easy to remember. Name the intermediate value $y = g(x)$ and the final value $z = f(y)$, and then

$$\frac{dz}{dx} = \frac{dz}{dy}\cdot\frac{dy}{dx}$$

It looks as though $dy$ cancels. It is not literally a fraction, but the bookkeeping behaves as if it were, which is why this notation is so popular for chains.

### Worked example

Differentiate $z = (3x + 1)^4$. Let $y = 3x + 1$, so $z = y^4$. Then $\frac{dz}{dy} = 4y^3$ and $\frac{dy}{dx} = 3$, so

$$\frac{dz}{dx} = 4y^3 \cdot 3 = 12(3x + 1)^3$$

At $x = 0$ that is $12$. A common slip is to forget the inner factor $3$ and write $4(3x+1)^3$. The inner function's derivative is never optional. Another: $\frac{d}{dx}\sin(x^2) = \cos(x^2)\cdot 2x$, the cosine evaluated at the *inner* output $x^2$, not at $x$.

```check
question: 'What is the derivative of $(2x - 1)^3$ at $x = 1$?'
answer: "6"
accept: ["6.0"]
explanation: 'With $y = 2x - 1$, the outer derivative is $3y^2$ and the inner derivative is $2$, so the result is $3(2x - 1)^2 \cdot 2 = 6(2x-1)^2$. At $x = 1$ we have $2x - 1 = 1$, giving $6$.'
```

## Long chains

The rule extends link by link. For $z = f(g(h(x)))$ with $u = h(x)$ and $y = g(u)$,

$$\frac{dz}{dx} = \frac{dz}{dy}\cdot\frac{dy}{du}\cdot\frac{du}{dx}$$

Each factor is a **local derivative**: how one step's output responds to its own input, which you can compute knowing only that step. Then the derivative of the whole chain is the product of the local derivatives along it. For instance, if $\frac{dz}{dy} = 3$, $\frac{dy}{du} = -2$ and $\frac{du}{dx} = 0.5$, then $\frac{dz}{dx} = 3 \cdot (-2) \cdot 0.5 = -3$.

```check
question: 'In a chain $x \to u \to y \to z$ the local derivatives are $\frac{du}{dx} = 0.5$, $\frac{dy}{du} = -2$ and $\frac{dz}{dy} = 3$. What is $\frac{dz}{dx}$?'
answer: "-3"
accept: ["-3.0", "−3"]
explanation: 'Multiply the local derivatives along the chain: $0.5 \cdot (-2) \cdot 3 = -3$. A negative sign anywhere in the chain flips the direction of the overall effect.'
```

## Computational graphs

Draw each operation as a node and each value as an arrow between nodes: that is a **computational graph**. The chain rule gives a two-pass procedure. First run **forward**, computing every value from the input to the output and keeping them. Then run **backward** from the output, multiplying the local derivatives as you go, so that each node learns how the final result responds to it. This procedure is **backpropagation**. For the single-variable chains of this lesson it is the plain chain rule, and later in the course the same idea handles many variables at once.

### Worked example: one neuron, one example

Let a single sigmoid neuron see input $x = 2$ with weight $w = 0.8$ and bias $b = -0.5$, and let the target be $y = 1$. The loss is squared error. The forward pass is:

$$z = wx + b = 1.1, \qquad a = \sigma(z) = \frac{1}{1 + e^{-z}} \approx 0.7503, \qquad L = (a - 1)^2 \approx 0.0624$$

Before the backward pass we need the local derivative of the sigmoid. Write it as $\sigma(z) = u^{-1}$ with $u = 1 + e^{-z}$. By the chain rule,

$$\frac{d\sigma}{dz} = -u^{-2}\cdot\frac{du}{dz} = -u^{-2}\cdot(-e^{-z}) = \frac{e^{-z}}{(1 + e^{-z})^2} = \sigma(z)\,\big(1 - \sigma(z)\big)$$

the last step because $1 - \sigma = \frac{e^{-z}}{1 + e^{-z}}$. The next lesson makes use of this. Now go backwards through the chain $w \to z \to a \to L$:

| Step | Local derivative | Value |
|---|---|---|
| $L$ with respect to $a$ | $2(a - 1)$ | $-0.4995$ |
| $a$ with respect to $z$ | $a(1 - a)$ | $0.1874$ |
| $z$ with respect to $w$ | $x$ | $2$ |

Multiply them: $\dfrac{dL}{dw} \approx (-0.4995)(0.1874)(2) \approx -0.1872$. The negative sign says that raising $w$ lowers the loss, which makes sense because the neuron's output $0.75$ is below the target $1$. Likewise $z$ with respect to $b$ has local derivative $1$, so $\frac{dL}{db} \approx -0.0936$. A central finite difference of the loss in $w$ with $h = 10^{-6}$ gives $-0.18717$, agreeing with the hand computation.

```check
question: 'What is $\sigma''(0)$, the slope of the sigmoid at $z = 0$?'
choices:
  - '$0$'
  - '$\frac{1}{4}$'
  - '$\frac{1}{2}$'
  - '$1$'
answer: 1
explanation: 'Use $\sigma''(z) = \sigma(z)(1 - \sigma(z))$ with $\sigma(0) = \frac{1}{2}$. The product is $\frac{1}{2}\cdot\frac{1}{2} = \frac{1}{4}$. This is also the largest value the sigmoid''s slope ever takes.'
```

## Why long chains can misbehave

Because the overall derivative is a product of local ones, its size depends on every factor. Each sigmoid contributes a factor of at most $\frac14$ to the backward pass. A chain of ten sigmoids can therefore multiply the signal by at most $0.25^{10} \approx 10^{-6}$ from this source alone, so the learning signal reaching early layers can become tiny, one reason deep sigmoid networks were hard to train and ReLU, whose slope is exactly $1$ on its active side, became popular. Factors larger than $1$ can instead make the product explode. Seeing the backward pass as a product of local factors explains both failures.

## Implicit differentiation in outline

Sometimes $y$ is tied to $x$ by an equation instead of an explicit formula. The chain rule still applies: treat $y$ as a function of $x$ and differentiate both sides. For the unit circle $x^2 + y^2 = 1$, differentiating gives $2x + 2y\,\frac{dy}{dx} = 0$, where the second term has the chain-rule factor $\frac{dy}{dx}$, so $\frac{dy}{dx} = -\frac{x}{y}$. At the point $(0.6, 0.8)$ the slope is $-0.75$. This idea returns when a quantity is defined as the solution of an equation, for example an optimum, rather than by a formula.

Later in the course, when a value depends on a parameter through several different paths, the contributions of the paths add. The product-along-a-path rule from this lesson is the building block for that.
