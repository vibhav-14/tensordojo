---
slug: functions-of-several-variables
title: "Surfaces, level sets and contours"
summary: "Picture a function of several variables as a surface, as slices and as contour lines, and read the valleys, ridges and plateaus of a loss landscape from its contours."
estimated_minutes: 20
prerequisites: [functions-and-graphs, vectors]
labs: [gradient-descent-path]
notation: [scalar-field, level-set, function-signature]
---

A model with a million parameters has a loss that depends on a million numbers at once. Nobody can draw that, but almost everything we know about training comes from drawing the two-parameter version and trusting that the picture carries over. This lesson builds the vocabulary for those pictures: surfaces, slices and contours.

## Scalar fields

A function $f : \mathbb{R}^n \to \mathbb{R}$ takes a vector of $n$ real numbers and returns one real number. Because it attaches a number to every point of space, it is called a **scalar field**. Examples you already know: a loss $L(\boldsymbol{\theta})$ of the parameters, the squared distance $\|\mathbf{x}\|^2$ from the origin, and a linear score $\mathbf{w}^\top\mathbf{x} + b$.

For $n = 2$ we write the inputs as $(x, y)$ and the **graph** of $f$ is the surface of points $(x, y, f(x, y))$ in three dimensions. The height above the point $(x, y)$ is the value of the function there. For $n \ge 3$ the graph would need four or more dimensions, so we use the other tools below.

Throughout this lesson we use the bowl

$$f(x, y) = \tfrac{1}{2}\left(x^2 + 4y^2\right)$$

and evaluate it at a few points: $f(2, 0) = 2$, $f(0, 1) = 2$, $f(2, 1) = 4$ and $f(0, 0) = 0$. The origin is the lowest point, since both squares are never negative.

## Slices

The easiest way to understand a function of several variables is to freeze all inputs but one. What is left is an ordinary function of one variable, and its graph is a **slice** of the surface.

For the bowl, freezing $y = 0$ leaves $g(x) = \tfrac{1}{2}x^2$, and freezing $x = 0$ leaves $h(y) = 2y^2$. Both are parabolas, but $h$ is four times steeper. The bowl is a narrow trough in the $y$ direction and a wide one in the $x$ direction. A slice along a different line shows something between the two. Slices are exactly what partial derivatives measure, which is the next lesson.

## Level sets and contours

A different trick is to ask where the function takes a particular value $c$. The **level set** of $f$ at height $c$ is

$$\{\mathbf{x} : f(\mathbf{x}) = c\}$$

For $n = 2$ the level set is usually a curve, and drawing several level curves for evenly spaced values of $c$ gives a **contour plot**, the same device a map uses for altitude.

For the bowl, $f(x, y) = c$ means $x^2 + 4y^2 = 2c$. At $c = 8$ this is $\frac{x^2}{16} + \frac{y^2}{4} = 1$, an ellipse crossing the $x$ axis at $\pm 4$ and the $y$ axis at $\pm 2$. In general the level sets of this bowl are nested ellipses, twice as long as they are tall. Two facts about contour plots are worth memorising:

- **The function does not change along a contour**, by definition. Moving along a contour is moving with zero change in value.
- **Closely spaced contours mean a steep surface.** If the values are evenly spaced, contours packed together mean the value changes a lot over a short distance. Our ellipses are close together along the $y$ axis (steep) and far apart along $x$ (gentle).

Other shapes you will meet. A linear function $\mathbf{w}^\top\mathbf{x} = c$ has parallel straight lines as level sets. The function $x^2 + y^2$ has circles. The function $x^2 - y^2$ has hyperbolas for $c \ne 0$, and the level set $c = 0$ is the pair of lines $y = \pm x$, crossing at the origin, where the surface is a saddle: a minimum in one direction and a maximum in another.

```check
question: 'For the bowl $f(x, y) = \tfrac{1}{2}(x^2 + 4y^2)$, which point lies on the level set $f = 8$?'
choices:
  - '$(0, 2)$'
  - '$(2, 2)$'
  - '$(4, 4)$'
  - '$(1, 1)$'
answer: 0
explanation: 'Evaluate $f$: $f(0, 2) = \tfrac{1}{2}(0 + 16) = 8$. The others give $f(2, 2) = 10$, $f(4, 4) = 40$ and $f(1, 1) = 2.5$, which are different levels.'
```

## A loss landscape from data

Here is a real two-parameter landscape. Fit the line $\hat{y} = wx + b$ to three points $(x, y) = (0, 1), (1, 3), (2, 5)$ using mean squared error:

$$L(w, b) = \frac{1}{3}\sum_{i=1}^{3}\left(w x_i + b - y_i\right)^2$$

These points lie exactly on $y = 2x + 1$, so $L(2, 1) = 0$, and the loss is zero nowhere else. Some values:

| $(w, b)$ | $(0, 0)$ | $(1, 1)$ | $(2, 0)$ | $(2, 2)$ | $(2, 1)$ |
|---|---|---|---|---|---|
| $L$ | $11.67$ | $1.67$ | $1$ | $1$ | $0$ |

For $(0, 0)$ the residuals are $-1, -3, -5$, so $L = \frac{1 + 9 + 25}{3} = \frac{35}{3}$. Writing $\Delta w = w - 2$ and $\Delta b = b - 1$, every residual is $x_i\,\Delta w + \Delta b$, which gives the compact form

$$L = \tfrac{5}{3}\,\Delta w^2 + 2\,\Delta w\,\Delta b + \Delta b^2$$

The slice $w = 2$ is $L = \Delta b^2$, and the slice $b = 1$ is $L = \tfrac{5}{3}\Delta w^2$. The cross term $2\,\Delta w\,\Delta b$ tilts the contours: they are ellipses centred on $(2, 1)$ whose axes are not aligned with the coordinate axes. Changing $w$ and $b$ together in the right ratio changes the loss much less than changing either one alone, which is why the picture shows a long diagonal valley.

```check
question: 'Using the three data points above, what is $L(2, 2)$?'
answer: "1"
accept: ["1.0"]
explanation: 'With $w = 2$ and $b = 2$ every prediction is $2x_i + 2$, which is $1$ too high for all three points. All three squared residuals are $1$, so the mean is $1$. This agrees with the slice formula $L = \Delta b^2 = 1$.'
```

## Features of a landscape

Reading contours is how you recognise the shapes that decide how training behaves:

- **A bowl** (nested closed contours): one minimum. Least squares is of this type.
- **A valley or ridge** (very elongated contours): the function changes fast across the valley and slowly along it. Slow progress along the valley is the typical difficulty for gradient methods.
- **A plateau** (contours very far apart, or none at all): the function is almost flat, and a step based on its slope barely moves. A rectified unit that outputs zero for every input gives the loss exactly this kind of flat direction.
- **A saddle** (contours crossing in an X): the point is neither a minimum nor a maximum, since the function goes up in some directions and down in others. Saddles come back in the lesson on the Hessian.

The picture below is the bowl from this lesson, drawn as contours with a gradient descent path on top. Drag the learning rate and notice that each step leaves a contour at roughly a right angle; the next two lessons explain why.

```lab
key: gradient-descent-path
```

Real losses have many more parameters, but the same questions apply: how many valleys, how steep, how flat. Slices (changing one parameter, or one direction, at a time) are the standard way to look at a high-dimensional loss in practice.

```check
question: 'On a contour plot with evenly spaced levels, what do contour lines packed closely together tell you?'
choices:
  - 'The function is steep there: its value changes quickly over a short distance.'
  - 'The function is flat there.'
  - 'The point is a minimum.'
  - 'The function equals zero there.'
answer: 0
explanation: 'Neighbouring contours differ by a fixed amount of height, so a small gap between them means that height changes quickly with distance. Flat regions have widely spaced contours. A minimum is at the centre of closed contours, but nothing about spacing alone makes a point a minimum.'
```
