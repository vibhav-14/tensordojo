---
slug: momentum
title: "Momentum and acceleration"
summary: "Add a velocity to gradient descent, read it as an exponential moving average of past gradients and as a heavy ball, and compare classical momentum with Nesterov's look-ahead variant on an ill-conditioned bowl."
estimated_minutes: 20
prerequisites: [stochastic-gradient-descent, sequences-series-and-averages]
notation: [momentum-update, momentum-coefficient, ema-update, learning-rate]
readings:
  - kind: paper
    title: "Why Momentum Really Works"
    authors: ["Gabriel Goh"]
    year: 2017
    where: "Distill"
    url: "https://distill.pub/2017/momentum/"
    level: core
    why: "An interactive analysis of momentum on quadratics that makes the speed-up and its limits visible."
---

On an ill-conditioned problem, plain gradient descent zig-zags across a steep valley while barely moving along its floor. The steps across the valley cancel each other; the steps along it are tiny but all point the same way. **Momentum** exploits exactly that difference: keep a running memory of past gradients, so components that agree add up and components that flip sign cancel.

## The update

Keep a **velocity** vector $\mathbf{v}$ the same size as the parameters. At each step, decay the old velocity by a factor $\mu \in [0, 1)$ and add the new gradient, then move along the velocity:

$$\mathbf{v}_{t+1} = \mu\,\mathbf{v}_t + \nabla L(\boldsymbol{\theta}_t), \qquad \boldsymbol{\theta}_{t+1} = \boldsymbol{\theta}_t - \eta\,\mathbf{v}_{t+1}.$$

With $\mu = 0$ this is plain gradient descent. Typical values are $\mu = 0.9$ or $0.99$. Frameworks differ in small conventions, for example whether the new gradient is multiplied by $1 - \mu$ or whether $\eta$ multiplies the gradient inside the velocity. This lesson uses the form above.

### Worked example: two steps

Use the bowl $f = \tfrac12(x^2 + 4y^2)$ with gradient $(x, 4y)$, start at $(-4, 2)$, and take $\eta = 0.2$, $\mu = 0.5$, $\mathbf{v}_0 = \mathbf{0}$.

- **Step 1.** The gradient is $(-4, 8)$, so $\mathbf{v}_1 = (-4, 8)$ and the new point is $(-4, 2) - 0.2(-4, 8) = (-3.2,\ 0.4)$.
- **Step 2.** The gradient at $(-3.2, 0.4)$ is $(-3.2, 1.6)$, so $\mathbf{v}_2 = 0.5(-4, 8) + (-3.2, 1.6) = (-5.2,\ 5.6)$ and the new point is $(-3.2, 0.4) - 0.2(-5.2, 5.6) = (-2.16,\ -0.72)$.

Plain gradient descent with the same $\eta$ reaches $(-2.56, 0.08)$ after two steps. Momentum has moved much further along $x$, the flat direction, where successive gradients agree: $-2.16$ against $-2.56$. In $y$ it has overshot to $-0.72$, because the velocity carried it past the minimum; the opposing gradient will pull it back. Momentum speeds up the consistent direction and keeps an oscillating direction in motion until the gradients correct it.

```check
question: 'The velocity is $v = 2$, the momentum coefficient is $\mu = 0.9$ and the new gradient is $-1$. What is the updated velocity $\mu v + g$?'
answer: "0.8"
accept: [".8", "0.80", "4/5"]
explanation: 'The updated velocity is $0.9 \cdot 2 + (-1) = 1.8 - 1 = 0.8$.'
```

## An exponential moving average of gradients

Unrolling the recursion with $\mathbf{v}_0 = \mathbf{0}$ gives

$$\mathbf{v}_{t+1} = \nabla L(\boldsymbol{\theta}_t) + \mu\,\nabla L(\boldsymbol{\theta}_{t-1}) + \mu^2\,\nabla L(\boldsymbol{\theta}_{t-2}) + \cdots$$

The velocity is a sum of all past gradients with geometrically fading weights $1, \mu, \mu^2, \ldots$, the same structure as the exponential moving average from the sequences lesson, except that the weights add up to $1/(1 - \mu)$ rather than to $1$. So $(1 - \mu)\mathbf{v}$ is a true moving average of the gradients with an effective window of about $1/(1 - \mu)$ steps: about $10$ for $\mu = 0.9$ and $100$ for $\mu = 0.99$.

Two effects follow:

- **Smoothing.** In SGD, successive gradients carry independent noise; averaging over a window of $10$ steps cuts the noise in the step direction.
- **Larger effective step.** If the gradient stays constant at $\mathbf{g}$, the velocity climbs to $\mathbf{g}/(1 - \mu)$, so each parameter step is $\eta\mathbf{g}/(1 - \mu)$. With $\eta = 0.01$ and $\mu = 0.9$ the **effective learning rate** in a steady direction is $0.1$, ten times larger. This is why raising $\mu$ usually calls for lowering $\eta$.

```check
question: 'A constant gradient $\mathbf{g}$ is applied for many steps with momentum $\mu = 0.99$. By what factor is each step larger than a plain gradient step with the same $\eta$?'
answer: "100"
accept: ["100x", "x100", "100.0"]
explanation: 'The velocity converges to $\mathbf{g}/(1 - \mu) = \mathbf{g}/0.01 = 100\,\mathbf{g}$, so each step is $100$ times the plain step $\eta\mathbf{g}$.'
```

## The heavy ball

The same update is the discretisation of a ball rolling on the loss surface with friction. The gradient is the force, the velocity accumulates, and $\mu$ plays the role of $1 - $ friction. A heavy ball does not stop the instant the slope flattens; it rolls through small bumps and shallow noise and settles when friction wins. That picture also warns of the failure mode: too little friction ($\mu$ close to $1$) and the ball overshoots and oscillates for a long time.

## Nesterov momentum

Classical momentum computes the gradient where you are, then adds the velocity. **Nesterov momentum** first looks ahead to where the velocity is about to carry you, and takes the gradient there:

$$\mathbf{v}_{t+1} = \mu\,\mathbf{v}_t + \nabla L(\boldsymbol{\theta}_t - \eta\mu\,\mathbf{v}_t), \qquad \boldsymbol{\theta}_{t+1} = \boldsymbol{\theta}_t - \eta\,\mathbf{v}_{t+1}.$$

If the ball is about to overshoot, the gradient at the look-ahead point already points back, so the correction starts one step earlier. For smooth convex problems Nesterov's method reaches loss within $O(1/T^2)$ of the optimum after $T$ steps, against $O(1/T)$ for plain gradient descent, and for quadratic bowls it cuts the number of steps from proportional to $\kappa$ to proportional to $\sqrt{\kappa}$ (the condition number $\kappa$ of the previous lesson). That $\sqrt{\kappa}$ improvement is called **acceleration**.

## What it buys: a numerical comparison

Take the bowl $f = \tfrac12(x^2 + 100y^2)$ with condition number $100$, start at $(-4, 2)$ and count the steps until the loss falls below $10^{-6}$:

| method | settings | steps |
|---|---|---|
| gradient descent | best fixed $\eta = 2/101 \approx 0.0198$ | 479 |
| momentum | $\mu = 0.9$, $\eta = 0.015$ | 151 |
| momentum (tuned) | $\eta = 4/(1 + \sqrt{100})^2 \approx 0.033$, $\mu = \left(\frac{\sqrt{100} - 1}{\sqrt{100} + 1}\right)^2 \approx 0.67$ | 72 |
| momentum | $\mu = 0.9$, $\eta = 0.01$ | 167 |
| Nesterov | $\mu = 0.9$, $\eta = 0.01$ | 98 |

The tuned values come from the classical analysis for quadratics, where the per-step error factor drops from $\frac{\kappa - 1}{\kappa + 1} = 0.980$ to $\frac{\sqrt{\kappa} - 1}{\sqrt{\kappa} + 1} = 0.818$. The last two rows use the same $\eta$ and $\mu$, and Nesterov needs fewer steps. But the margin depends on tuning: with $\mu = 0.9$ and $\eta = 0.015$, where classical momentum worked, the Nesterov version diverged in this test. The quadratic tuning rule also needs $\lambda_{\min}$ and $\lambda_{\max}$, which you do not know for a real network. In practice you tune $\eta$ for a fixed $\mu = 0.9$.

## Practical choices

- $\mu = 0.9$ is the usual start; $0.95$ to $0.99$ is common late in training or with very noisy gradients.
- Changing $\mu$ rescales the effective step by $1/(1 - \mu)$, so retune $\eta$ afterwards.
- Momentum costs one extra copy of the parameters in memory (the velocity).
- Some training schedules ramp $\mu$ up from a small value, since early gradients change quickly and a long memory is stale.
- On a non-convex loss there is no acceleration theorem, but momentum is a standard, cheap and effective default for SGD.

```check
question: 'Why does momentum help most in a narrow valley?'
choices:
  - 'Gradient components across the valley flip sign and cancel in the velocity, while components along the floor keep the same sign and add up.'
  - 'Momentum computes the exact Hessian and jumps to the minimum.'
  - 'Momentum makes the gradient smaller everywhere.'
  - 'Momentum removes the need to choose a learning rate.'
answer: 0
explanation: 'The velocity sums past gradients. Across the valley successive gradients alternate in sign and mostly cancel; along the valley they agree and accumulate. Momentum uses no second-order information, does not shrink gradients, and still needs a learning rate.'
```
