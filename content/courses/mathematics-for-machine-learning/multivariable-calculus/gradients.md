---
slug: gradients
title: "Gradients and directional derivatives"
summary: "Collect the partial derivatives into the gradient vector, use it to get the rate of change in any direction, and see why it points uphill the fastest and stands perpendicular to the level sets."
estimated_minutes: 22
prerequisites: [partial-derivatives, dot-product]
problems: [linear-regression-gd-step]
labs: [gradient-descent-path]
notation: [gradient, parameter-gradient, directional-derivative, level-set, dot-product]
---

Partial derivatives give the slope along each coordinate axis, but a model's parameters do not know about your axes. What you need is the rate of change in any direction, and above all the direction in which the loss falls fastest. Both come from one object, the gradient.

## The gradient vector

For a scalar function $f : \mathbb{R}^n \to \mathbb{R}$, the **gradient** at $\mathbf{x}$ is the column vector of its partial derivatives:

$$\nabla f(\mathbf{x}) = \begin{pmatrix} \partial f/\partial x_1 \\ \vdots \\ \partial f/\partial x_n \end{pmatrix}$$

The symbol $\nabla$ is read "nabla" or "del". The gradient has the same shape as the input: one slope per input coordinate. When the variables are the parameters of a model it is common to write which ones are differentiated as a subscript, as in $\nabla_{\boldsymbol{\theta}} L$, the gradient of the loss $L$ with respect to the parameters $\boldsymbol{\theta}$. The training data are held fixed, as they are not being differentiated.

Take the running example

$$f(x, y) = x^2 + xy + 2y^2$$

Its partials are $f_x = 2x + y$ and $f_y = x + 4y$, so $\nabla f(x, y) = (2x + y,\; x + 4y)^\top$. At the point $(1, 1)$ the gradient is $(3, 5)^\top$ and the value is $f(1, 1) = 4$.

## Directional derivatives

The partial derivative $f_x$ is the rate of change when moving along the $x$ axis, with unit speed. Any other direction is described by a unit vector $\mathbf{u}$ (so $\|\mathbf{u}\| = 1$), and the **directional derivative** is the rate of change in that direction:

$$D_{\mathbf{u}} f(\mathbf{x}) = \lim_{h \to 0}\frac{f(\mathbf{x} + h\mathbf{u}) - f(\mathbf{x})}{h}$$

A function is **differentiable** at $\mathbf{x}$ when it is well approximated by its linear part there, meaning the error is $o(\|\mathbf{d}\|)$: smaller than the step itself as the step shrinks. Merely having all partial derivatives is not enough (the function $f = \frac{xy}{x^2+y^2}$ with $f(0,0)=0$ has both partials at the origin but is not even continuous there), while continuous partial derivatives do guarantee differentiability, which covers every function in this course unless stated otherwise. For a differentiable function, $f(\mathbf{x} + \mathbf{d}) \approx f(\mathbf{x}) + \nabla f(\mathbf{x})^\top\mathbf{d}$. Put $\mathbf{d} = h\mathbf{u}$, subtract $f(\mathbf{x})$ and divide by $h$, and the limit is

$$D_{\mathbf{u}} f(\mathbf{x}) = \nabla f(\mathbf{x}) \cdot \mathbf{u}$$

So once you have the gradient, the slope in every direction is one dot product. At $(1, 1)$ in the direction $\mathbf{u} = (0.6, 0.8)^\top$ (a unit vector, as $0.36 + 0.64 = 1$):

$$D_{\mathbf{u}} f = 3(0.6) + 5(0.8) = 1.8 + 4 = 5.8$$

A finite difference $\frac{f(\mathbf{x} + h\mathbf{u}) - f(\mathbf{x} - h\mathbf{u})}{2h}$ with $h = 10^{-6}$ returns $5.8000$ to eight digits, agreeing. The direction must be a unit vector. With a longer vector $\mathbf{v}$, the dot product $\nabla f \cdot \mathbf{v}$ is the rate per unit of *parameter* $h$, which is $\|\mathbf{v}\|$ times the rate per unit distance.

```check
question: 'At a point where $\nabla f = (2, -1)^\top$, what is the directional derivative along the unit vector $\mathbf{u} = \tfrac{1}{\sqrt{2}}(1, 1)^\top$?'
choices:
  - '$\tfrac{1}{\sqrt{2}} \approx 0.707$'
  - '$1$'
  - '$\sqrt{5}$'
  - '$\tfrac{3}{\sqrt{2}}$'
answer: 0
explanation: 'The dot product is $\tfrac{1}{\sqrt{2}}(2 \cdot 1 + (-1) \cdot 1) = \tfrac{1}{\sqrt{2}}$. The value $1$ forgets to use the unit vector. $\sqrt{5}$ is $\|\nabla f\|$, the largest rate over all directions, which is only reached along $\nabla f$ itself. $\tfrac{3}{\sqrt{2}}$ comes from a sign error.'
```

## The direction of steepest ascent

Write the dot product with the angle $\theta$ between $\nabla f$ and $\mathbf{u}$:

$$D_{\mathbf{u}} f = \|\nabla f\|\,\|\mathbf{u}\|\cos\theta = \|\nabla f\|\cos\theta$$

Since $\cos\theta$ lies between $-1$ and $1$, three things follow.

1. The rate of change is **largest** when $\theta = 0$: moving along $\nabla f$. The maximal rate is $\|\nabla f\|$, so the length of the gradient is the steepest slope available at that point.
2. The rate is **most negative**, $-\|\nabla f\|$, when moving against the gradient, along $-\nabla f$. This is the direction of steepest descent.
3. The rate is **zero** when $\theta = 90^\circ$: moving perpendicular to the gradient does not change $f$ to first order.

In the example, the steepest ascent direction at $(1, 1)$ is $(3, 5)/\sqrt{34} \approx (0.514, 0.857)$ and the maximal slope is $\sqrt{34} \approx 5.83$. The direction $(0.6, 0.8)$ gave $5.8$, just below that maximum, which is consistent.

```check
question: 'At a point where $\nabla f = (3, 4)^\top$, which unit vector is the direction of steepest descent?'
choices:
  - '$(-0.6, -0.8)^\top$'
  - '$(-3, -4)^\top$'
  - '$(0.6, 0.8)^\top$'
  - '$(0.8, -0.6)^\top$'
answer: 0
explanation: 'Steepest descent is along $-\nabla f$, normalised to length $1$. The length of $(3, 4)$ is $5$, so the unit vector is $(-3/5, -4/5) = (-0.6, -0.8)$. The vector $(-3, -4)$ points the right way but has length $5$. $(0.6, 0.8)$ is the steepest ascent direction, and $(0.8, -0.6)$ is perpendicular to the gradient, along which $f$ does not change to first order.'
```

```check
question: 'If $\nabla f = (3, 4)^\top$ at a point, what is the largest possible directional derivative of $f$ there, over all unit directions?'
answer: "5"
accept: ["5.0"]
explanation: 'The largest value of $\nabla f \cdot \mathbf{u}$ over unit vectors is $\|\nabla f\|$, reached when $\mathbf{u}$ points along the gradient. Here $\|\nabla f\| = \sqrt{9 + 16} = 5$.'
```

## The gradient is perpendicular to level sets

The third fact above has a picture. A level set is where $f$ does not change, so moving along it gives zero rate. Take a curve $\mathbf{r}(t)$ that stays on the level set $f = c$, so $f(\mathbf{r}(t)) = c$ for all $t$. Differentiating with the chain rule,

$$\nabla f(\mathbf{r}(t)) \cdot \mathbf{r}'(t) = 0$$

and the velocity $\mathbf{r}'(t)$ is tangent to the curve. So the gradient is orthogonal to every tangent of the level set: it points straight across the contour, towards higher values.

In the example, the level set through $(1, 1)$ is $f = 4$. A tangent direction there is perpendicular to $(3, 5)$, for instance $(5, -3)/\sqrt{34}$, and indeed $3 \cdot 5 + 5 \cdot (-3) = 0$. A finite difference of $f$ along it comes out as $0$ up to rounding.

This is the reason the descent path in the plot below leaves each contour at a right angle, and why the path for a stretched bowl zig-zags: the gradient points across the narrow direction, not along the valley towards the minimum. The lab shows the bowl $\tfrac{1}{2}(x^2 + 4y^2)$, whose gradient is $(x, 4y)^\top$.

```lab
key: gradient-descent-path
```

## Using the gradient to step downhill

Because $-\nabla f$ is the direction of steepest descent, the gradient descent update

$$\boldsymbol{\theta} \leftarrow \boldsymbol{\theta} - \eta\,\nabla_{\boldsymbol{\theta}} L$$

moves the parameters to where the loss is locally lower. The number $\eta > 0$ is the **learning rate**. On the example function, one step from $(1, 1)$ with $\eta = 0.1$ lands at $(1, 1) - 0.1(3, 5) = (0.7, 0.5)$, and $f(0.7, 0.5) = 1.34$, much lower than $4$. The gradient only describes the function near the current point; with a step that is too large the loss can go up instead. Gradient descent has its own module later; here the point is only that the gradient supplies the direction.

```check
question: 'Why does the gradient at a point on a contour line point at a right angle to that contour?'
choices:
  - 'Along the contour the function does not change, so its rate of change there, $\nabla f \cdot \mathbf{r}''$, is zero for every tangent $\mathbf{r}''$.'
  - 'Because the gradient is always a unit vector.'
  - 'Because contours are always circles centred on the minimum.'
  - 'Because the gradient is defined as the tangent vector of the level set.'
answer: 0
explanation: 'Differentiating $f(\mathbf{r}(t)) = c$ along a curve inside the level set gives $\nabla f \cdot \mathbf{r}'' = 0$, which is orthogonality. The gradient is not generally a unit vector, contours are usually not circles, and the gradient is perpendicular to, not equal to, the tangent.'
```

## Rules for gradients

Differentiating is linear, so gradients are too: $\nabla(f + g) = \nabla f + \nabla g$ and $\nabla(c\,f) = c\,\nabla f$ for a constant $c$. Two simple cases come up constantly:

- the linear function $f(\mathbf{x}) = \mathbf{a}^\top\mathbf{x}$ has $\nabla f = \mathbf{a}$ (every partial derivative is a coefficient);
- the squared norm $f(\mathbf{x}) = \tfrac{1}{2}\|\mathbf{x}\|^2$ has $\nabla f = \mathbf{x}$.

The first rule explains an everyday fact in machine learning. A training loss is usually an average over examples, $L = \frac{1}{N}\sum_i \ell_i$, so its gradient is the average of the per-example gradients, $\nabla L = \frac{1}{N}\sum_i \nabla\ell_i$. That is why a mini-batch gradient, the average over a subset, is an unbiased estimate of the full gradient when the subset is drawn at random. The linear-regression step in the practice problem is this sum, with each example contributing its residual times its feature vector.

Finally, the gradient vanishes, $\nabla f = \mathbf{0}$, at the bottom of a bowl, the top of a hill and the middle of a saddle alike. The Hessian lesson separates these three cases.
