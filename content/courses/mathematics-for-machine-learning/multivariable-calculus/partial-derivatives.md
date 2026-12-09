---
slug: partial-derivatives
title: "Partial derivatives"
summary: "Differentiate a function of several variables with respect to one of them while the others are held fixed, read the result as a slope along a coordinate direction, and check it with a numerical difference."
estimated_minutes: 19
prerequisites: [functions-of-several-variables, derivatives]
problems: [linear-regression-gd-step]
notation: [partial-derivative, partial-shorthand]
---

To train a model you ask how the loss changes when one parameter is nudged. The loss depends on many parameters at once, but the question concerns one of them, and everything else stays where it is. That is a partial derivative, and it needs nothing new beyond the single-variable derivatives you already know.

## Holding the others fixed

For a function $f(x, y)$, the **partial derivative with respect to $x$** is the ordinary derivative of $f$ in $x$, treating $y$ as a constant:

$$\frac{\partial f}{\partial x}(x, y) = \lim_{h \to 0}\frac{f(x + h, y) - f(x, y)}{h}$$

The curly $\partial$ replaces the straight $d$ to signal that other variables exist. In general, for $f(x_1, \dots, x_n)$,

$$\frac{\partial f}{\partial x_i} = \lim_{h \to 0}\frac{f(x_1, \dots, x_i + h, \dots, x_n) - f(x_1, \dots, x_n)}{h}$$

Only the $i$-th input moves. Short forms are common: $\partial_i f$ or $f_x$ mean the same thing, and you should expect to see all of them.

Geometrically, freezing the other inputs cuts the surface along a line parallel to the $x_i$ axis (a slice, as in the previous lesson), and the partial derivative is the slope of that slice at the point. In terms of a contour plot, it is how fast the function climbs as you walk east or north.

## Computing them

Every rule from one variable carries over, with the other variables treated as constants. Take

$$f(x, y) = x^2 y + 3y^2$$

To find $f_x$, regard $y$ as a number: $x^2 y$ has derivative $2xy$ and $3y^2$ is a constant, so $f_x = 2xy$. To find $f_y$, regard $x$ as a number: $x^2 y$ gives $x^2$ and $3y^2$ gives $6y$, so $f_y = x^2 + 6y$. At the point $(2, 1)$:

$$f_x(2, 1) = 2 \cdot 2 \cdot 1 = 4, \qquad f_y(2, 1) = 2^2 + 6 \cdot 1 = 10$$

The function climbs by about $4$ per unit step in $x$ and about $10$ per unit step in $y$ near this point. The usual tools apply: the product rule, the quotient rule and the chain rule are used inside each partial. For example, with $g(x, y) = e^{xy}$, the partial in $x$ uses the chain rule with inner function $xy$, giving $g_x = y\,e^{xy}$, and similarly $g_y = x\,e^{xy}$.

```check
question: 'For $f(x, y) = x\,y^2$, what is $\dfrac{\partial f}{\partial x}$ at the point $(3, 2)$?'
answer: "4"
accept: ["4.0"]
explanation: 'Treat $y$ as a constant: $\partial f/\partial x = y^2$, which is $4$ at $y = 2$. The value of $x$ does not matter. The other partial, $2xy = 12$ at this point, answers a different question.'
```

### A loss with two parameters

Take the mean squared error of the previous lesson, $L(w, b) = \frac{1}{3}\sum_i (w x_i + b - y_i)^2$ with points $(0, 1), (1, 3), (2, 5)$. With the residual $r_i = w x_i + b - y_i$, the chain rule inside the sum gives

$$\frac{\partial L}{\partial w} = \frac{2}{3}\sum_i r_i\,x_i, \qquad \frac{\partial L}{\partial b} = \frac{2}{3}\sum_i r_i$$

because $\partial r_i/\partial w = x_i$ and $\partial r_i/\partial b = 1$. At $(w, b) = (0, 0)$ the residuals are $r = (-1, -3, -5)$, so

$$\frac{\partial L}{\partial w} = \frac{2}{3}\big(0 \cdot (-1) + 1 \cdot (-3) + 2 \cdot (-5)\big) = -\frac{26}{3} \approx -8.67, \qquad \frac{\partial L}{\partial b} = \frac{2}{3}(-9) = -6$$

Both are negative, so increasing either parameter lowers the loss, which makes sense since the line $\hat{y} = 0$ lies below every point. These are exactly the two gradients that a step of linear regression by gradient descent uses; the practice problem implements them for any number of features.

## Mixed partial derivatives

A partial derivative is itself a function of $(x, y)$, so you can differentiate it again, in the same variable or in the other one. The notation $f_{xy}$ means differentiate in $x$ first, then in $y$ (the order the letters are read); $\frac{\partial^2 f}{\partial y\,\partial x}$ is the same thing. For $f = x^2 y + 3y^2$ we have $f_x = 2xy$, so

$$f_{xy} = \frac{\partial}{\partial y}(2xy) = 2x, \qquad f_{yx} = \frac{\partial}{\partial x}(x^2 + 6y) = 2x$$

They agree, and that is no accident. If the second partial derivatives are continuous (true for every smooth function in this lesson), then $f_{xy} = f_{yx}$: the order does not matter. This symmetry is what makes the Hessian matrix, which collects all second partials, a symmetric matrix.

```check
question: 'For $f(x, y) = x^3 y^2$, what is the mixed partial derivative $f_{xy}$ at $(1, 2)$?'
answer: "12"
accept: ["12.0"]
explanation: 'First $f_x = 3x^2 y^2$. Then $f_{xy} = \partial_y(3x^2y^2) = 6x^2 y$, which at $(1, 2)$ is $12$. Differentiating in the other order gives $f_y = 2x^3 y$ and $f_{yx} = 6x^2 y$, the same.'
```

## Checking numerically

An analytic partial derivative is easy to get wrong by a factor or a sign. The cheap safeguard is to compare it with a **central difference**, which is the limit definition with a small but finite $h$ used on both sides:

$$\frac{\partial f}{\partial x_i} \approx \frac{f(\mathbf{x} + h\,\mathbf{e}_i) - f(\mathbf{x} - h\,\mathbf{e}_i)}{2h}$$

where $\mathbf{e}_i$ is the vector with a $1$ in place $i$ and zeros elsewhere. The central difference has error proportional to $h^2$, versus $h$ for the one-sided difference, so it is the one to use. Try it on $f(x, y) = x^3 y$ at $(1, 2)$, where the exact value is $f_x = 3x^2 y = 6$:

| $h$ | $10^{-1}$ | $10^{-3}$ | $10^{-5}$ | $10^{-8}$ | $10^{-11}$ |
|---|---|---|---|---|---|
| error of the central difference | $2.00 \times 10^{-2}$ | $2.00 \times 10^{-6}$ | $1.95 \times 10^{-10}$ | $-1.43 \times 10^{-8}$ | $4.96 \times 10^{-7}$ |

The error first falls like $h^2$, then rises again once $h$ is so small that the two function values agree in nearly all their digits and rounding error in the subtraction dominates. In double precision, an $h$ around $10^{-5}$ to $10^{-6}$ is a good compromise for central differences. The same check works for every gradient in this module, and the lesson on automatic differentiation returns to it.

```check
question: 'A central difference estimate of $\partial f/\partial x_i$ with $h = 10^{-5}$ is accurate to about $10^{-10}$ on a smooth function, but with $h = 10^{-14}$ it is far worse. Why?'
choices:
  - 'The two function values are so close that their difference is dominated by floating-point rounding error.'
  - 'A smaller $h$ makes the limit definition invalid.'
  - 'Central differences only work for $h$ larger than $10^{-8}$ because of the $h^2$ term.'
  - 'The partial derivative changes when $h$ is that small.'
answer: 0
explanation: 'The truncation error shrinks with $h$ but the rounding error in $f(\mathbf{x} + h\mathbf{e}_i) - f(\mathbf{x} - h\mathbf{e}_i)$, divided by $2h$, grows as $h$ falls. At $h = 10^{-14}$ the subtraction cancels almost every significant digit. The partial derivative itself does not change.'
```

## Where partials appear in ML

The training loss $L(\boldsymbol{\theta})$ has one partial derivative per parameter. Each one answers: if I nudge only this weight, how much does the loss move? A model with a million parameters has a million partial derivatives, all computed at the same point. The next lesson collects them into one vector, the gradient, and shows that this vector has a clear geometric meaning.
