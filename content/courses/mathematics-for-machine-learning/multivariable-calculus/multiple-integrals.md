---
slug: multiple-integrals
title: "Multiple integrals and change of variables"
summary: "Evaluate double integrals as iterated integrals over rectangles and general regions, change variables with the Jacobian determinant, and use the same tools for joint probability densities and for transforming densities."
estimated_minutes: 22
prerequisites: [integrals, jacobians, determinants]
notation: [double-integral, jacobian-determinant, gaussian-integral, determinant]
---

A single integral adds up a quantity along a line. When a quantity depends on two or more variables, as a joint probability density does, you add it up over an area or a volume. This lesson shows how to turn such integrals into repeated single integrals, and then how the Jacobian determinant from earlier in this module corrects an integral when you change coordinates.

## Double integrals over rectangles

For a function $f(x, y)$ on a rectangle $R = [a, b] \times [c, d]$, the **double integral** $\iint_R f(x, y)\,dA$ is the signed volume between the surface $z = f(x, y)$ and the plane $z = 0$ above $R$. It is defined as a limit of sums of $f$ times small areas $\Delta A = \Delta x\,\Delta y$, exactly as the one-variable integral is a limit of sums of $f \cdot \Delta x$.

To compute it, integrate one variable at a time. Hold $y$ fixed, integrate over $x$ to get a function of $y$, then integrate that over $y$:

$$\iint_R f\,dA = \int_c^d\left(\int_a^b f(x, y)\,dx\right)dy$$

**Fubini's theorem** says that for a continuous $f$ on a rectangle the order does not matter: integrating over $y$ first gives the same number. (The condition matters: for functions that blow up, the order can change the answer.)

### Worked example

Let $f(x, y) = xy + x^2$ on $[0, 1] \times [0, 2]$. The inner integral in $x$ is

$$\int_0^1(xy + x^2)\,dx = \frac{y}{2} + \frac{1}{3}$$

and then $\int_0^2\left(\frac{y}{2} + \frac{1}{3}\right)dy = \left[\frac{y^2}{4} + \frac{y}{3}\right]_0^2 = 1 + \frac{2}{3} = \frac{5}{3}$.

Swap the order to check: $\int_0^2(xy + x^2)\,dy = 2x + 2x^2$, and $\int_0^1(2x + 2x^2)\,dx = 1 + \frac{2}{3} = \frac{5}{3}$. A midpoint sum on a fine grid also gives $1.66667$.

```check
question: 'What is $\displaystyle\iint_R (2x + y)\,dA$ over the rectangle $R = [0, 2] \times [0, 3]$?'
answer: "21"
accept: ["21.0"]
explanation: 'Integrate $x$ first: $\int_0^2(2x + y)\,dx = 4 + 2y$. Then $\int_0^3(4 + 2y)\,dy = 12 + 9 = 21$. Integrating $y$ first gives $\int_0^3(2x + y)\,dy = 6x + 4.5$ and $\int_0^2(6x + 4.5)\,dx = 12 + 9 = 21$, the same by Fubini.'
```

## General regions

Most regions are not rectangles. When a region is described as "$x$ from $0$ to $1$, and for each $x$, $y$ from $g_1(x)$ to $g_2(x)$", the inner limits depend on the outer variable:

$$\iint_R f\,dA = \int_0^1\left(\int_{g_1(x)}^{g_2(x)}f(x, y)\,dy\right)dx$$

Take the triangle $0 \le y \le x \le 1$ and $f = xy$. For fixed $x$, $y$ runs from $0$ to $x$:

$$\int_0^x xy\,dy = x\cdot\frac{x^2}{2} = \frac{x^3}{2}, \qquad \int_0^1\frac{x^3}{2}\,dx = \frac{1}{8}$$

Describing the same triangle the other way, $y$ from $0$ to $1$ and for each $y$, $x$ from $y$ to $1$, gives $\int_0^1 y\,\frac{1 - y^2}{2}\,dy = \frac{1}{4} - \frac{1}{8} = \frac{1}{8}$, the same. Sketching the region and choosing the order that makes the limits easy is part of the skill. The inner limits are always expressed in terms of the outer variable, and the outermost limits are plain numbers.

## Polar coordinates

Circles are awkward in $(x, y)$ and easy in polar coordinates $x = r\cos\theta$, $y = r\sin\theta$. A small patch of the plane at radius $r$ with width $dr$ and angle $d\theta$ is nearly a rectangle with sides $dr$ and $r\,d\theta$, so the area element is

$$dA = r\,dr\,d\theta$$

The extra factor $r$ is not optional. For the unit disc, $\iint(x^2 + y^2)\,dA = \int_0^{2\pi}\int_0^1 r^2\cdot r\,dr\,d\theta = 2\pi\cdot\frac{1}{4} = \frac{\pi}{2}$.

The most important polar computation in probability is the Gaussian integral. Let $I = \int_{-\infty}^{\infty}e^{-x^2}dx$. Then

$$I^2 = \iint_{\mathbb{R}^2}e^{-(x^2 + y^2)}\,dA = \int_0^{2\pi}\int_0^\infty e^{-r^2}\,r\,dr\,d\theta = 2\pi\cdot\frac{1}{2} = \pi$$

so $I = \sqrt{\pi}$. This is where the normalising constant $\frac{1}{\sqrt{2\pi}}$ of the normal density comes from: no formula for an antiderivative of $e^{-x^2}$ exists, but its integral over the whole line is found by squaring it and going to two dimensions. A numerical sum confirms $I^2 \approx 3.14159$.

```check
question: 'When converting $\iint f\,dx\,dy$ to polar coordinates $(r, \theta)$, which area element replaces $dx\,dy$?'
choices:
  - '$r\,dr\,d\theta$'
  - '$dr\,d\theta$'
  - '$r^2\,dr\,d\theta$'
  - '$\dfrac{1}{r}\,dr\,d\theta$'
answer: 0
explanation: 'A patch of width $dr$ and angular width $d\theta$ at radius $r$ has sides $dr$ and $r\,d\theta$, so its area is $r\,dr\,d\theta$. Equivalently, the Jacobian determinant of $(r, \theta) \mapsto (r\cos\theta, r\sin\theta)$ is $r$. Leaving the $r$ out would, for example, make the area of a disc come out wrong.'
```

## Change of variables

Polar coordinates are a special case of a general rule. Suppose $\mathbf{T}$ maps a region $S$ in the $(u, v)$ plane one-to-one onto a region $R$ in the $(x, y)$ plane, with $(x, y) = \mathbf{T}(u, v)$. Then

$$\iint_R f(x, y)\,dA = \iint_S f\big(\mathbf{T}(u, v)\big)\,\big|\det\mathbf{J}_{\mathbf{T}}(u, v)\big|\,du\,dv$$

Here $\mathbf{J}_{\mathbf{T}}$ is the Jacobian matrix of $\mathbf{T}$. As the previous lessons showed, near a point $\mathbf{T}$ acts like its Jacobian, which scales areas by $|\det\mathbf{J}|$. A tiny $du\,dv$ rectangle becomes a parallelogram of area $|\det\mathbf{J}|\,du\,dv$. For polar coordinates $\mathbf{J} = \begin{pmatrix}\cos\theta & -r\sin\theta \\ \sin\theta & r\cos\theta\end{pmatrix}$ with $\det = r(\cos^2\theta + \sin^2\theta) = r$.

### Worked example: a linear map

Let $\mathbf{T}(u, v) = (2u + v,\; u + 3v)$, with Jacobian $\begin{pmatrix}2 & 1 \\ 1 & 3\end{pmatrix}$ and $\det = 5$. The unit square $S = [0, 1]^2$ is mapped to a parallelogram $R$ of area $\iint_R 1\,dA = 5$. Now integrate $f(x, y) = x + y$ over $R$. Substituting $x + y = 3u + 4v$,

$$\iint_R(x + y)\,dA = \iint_S(3u + 4v)\cdot 5\,du\,dv = 5\left(\frac{3}{2} + \frac{4}{2}\right) = 17.5$$

and a direct numerical sum over the parallelogram agrees. Without the factor $5$ the answer would be five times too small.

```check
question: 'A linear map has matrix $\begin{pmatrix}3 & 1 \\ 0 & 2\end{pmatrix}$. A region of area $4$ is mapped by it. What is the area of the image?'
answer: "24"
accept: ["24.0"]
explanation: 'A linear map scales every area by $|\det|$. The determinant is $3\cdot 2 - 1\cdot 0 = 6$, so the image has area $4 \cdot 6 = 24$.'
```

## Joint densities and changing density

A joint probability density $p(x, y)$ assigns the probability of any region $R$ as $P(R) = \iint_R p\,dA$, and the total over the plane is $1$. Integrating out one variable gives a marginal: $p_X(x) = \int p(x, y)\,dy$. The standard normal density in two dimensions, $p(x, y) = \frac{1}{2\pi}e^{-(x^2 + y^2)/2}$, integrates to $1$ in polar coordinates: $\int_0^{2\pi}\int_0^\infty\frac{1}{2\pi}e^{-r^2/2}\,r\,dr\,d\theta = 1$.

Now transform a random vector. If $\mathbf{X}$ has density $p_X$ and $\mathbf{Y} = \mathbf{T}(\mathbf{X})$ for an invertible, differentiable map $\mathbf{T}$, probabilities must be preserved, so the density gets rescaled by how much the map stretches space:

$$p_Y(\mathbf{y}) = p_X\big(\mathbf{T}^{-1}(\mathbf{y})\big)\,\big|\det\mathbf{J}_{\mathbf{T}^{-1}}(\mathbf{y})\big|$$

Stretch space and the same probability is spread over a larger area, so the density falls. Example: let $\mathbf{X}$ be a standard 2-D normal and $\mathbf{Y} = \mathbf{A}\mathbf{X}$ with $\mathbf{A} = \begin{pmatrix}2 & 0 \\ 1 & 1\end{pmatrix}$, $\det\mathbf{A} = 2$. Then $\mathbf{T}^{-1}$ has Jacobian $\mathbf{A}^{-1}$ with determinant $\frac{1}{2}$, so at $\mathbf{y} = \mathbf{0}$

$$p_Y(\mathbf{0}) = p_X(\mathbf{0})\cdot\frac{1}{2} = \frac{1}{2\pi}\cdot\frac{1}{2} \approx 0.0796$$

In log form, $\ln p_Y(\mathbf{y}) = \ln p_X(\mathbf{x}) - \ln|\det\mathbf{A}|$ with $\mathbf{x} = \mathbf{T}^{-1}(\mathbf{y})$, here $-2.531$ at the origin.

**Normalising flows** use exactly this formula. They build a complicated density by pushing a simple one (a Gaussian) through a stack of invertible maps, and the log-density of a point is the Gaussian log-density of its pre-image minus the sum of the log-determinants of the maps. This is practical only when the determinant is cheap, which is why flow layers are designed to have triangular Jacobians, like the lower-triangular $\mathbf{A}$ above, whose determinant is the product of its diagonal entries.

```check
question: 'Let $\mathbf{X}$ be uniformly distributed on the unit square $[0, 1]^2$, so its density is $1$ there. What is the density of $\mathbf{Y} = 3\mathbf{X}$ at a point inside the square $[0, 3]^2$?'
choices:
  - '$\tfrac{1}{9}$'
  - '$9$'
  - '$\tfrac{1}{3}$'
  - '$1$'
answer: 0
explanation: 'The map $\mathbf{y} = 3\mathbf{x}$ multiplies area by $\det(3\mathbf{I}) = 9$, so the same total probability $1$ is spread over a square of area $9$, giving density $\frac{1}{9}$. By the formula, $p_Y(\mathbf{y}) = p_X(\mathbf{y}/3)\cdot\left|\det\tfrac{1}{3}\mathbf{I}\right| = 1\cdot\frac{1}{9}$. A density of $9$ would integrate to $81$ over the larger square.'
```

## Triple integrals in outline

Everything extends to three variables: $\iiint_V f\,dV$ is computed as three nested single integrals, with limits that may depend on the outer variables, and Fubini's theorem still lets you reorder them on nice regions. The volume element in cylindrical coordinates is $r\,dr\,d\theta\,dz$ and in spherical coordinates it is $\rho^2\sin\varphi\,d\rho\,d\varphi\,d\theta$, each being the absolute value of the Jacobian determinant of the coordinate change. For $n$ variables, the factor is always $|\det\mathbf{J}|$ of the map between coordinate systems.
