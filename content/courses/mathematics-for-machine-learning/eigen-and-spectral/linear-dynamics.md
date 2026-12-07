---
slug: linear-dynamics
title: "Linear dynamical systems and stability"
summary: "Predict from its eigenvalues whether repeatedly applying a matrix makes a state grow, decay or oscillate, and connect this to exploding and vanishing gradients and to continuous-time systems."
estimated_minutes: 20
prerequisites: [diagonalisation]
notation: [spectral-radius, matrix-exponential]
---

Apply the same matrix to a state over and over and ask: what happens in the long run? The state may blow up, fade to zero, or circle. The answer is in the eigenvalues, and it explains why very deep or very long networks are hard to train.

## Repeated application

A **linear dynamical system** updates a state vector by a fixed matrix:

$$\mathbf{x}_{t+1} = \mathbf{A}\mathbf{x}_t \qquad\Longrightarrow\qquad \mathbf{x}_t = \mathbf{A}^t\mathbf{x}_0$$

If $\mathbf{A} = \mathbf{S}\boldsymbol{\Lambda}\mathbf{S}^{-1}$ is diagonalisable, write $\mathbf{x}_0 = c_1\mathbf{s}_1 + \cdots + c_n\mathbf{s}_n$. Then

$$\mathbf{x}_t = c_1\lambda_1^t\mathbf{s}_1 + \cdots + c_n\lambda_n^t\mathbf{s}_n$$

Each eigenvector component evolves on its own: it is multiplied by $\lambda_i$ every step. So the behaviour of a component depends on the size $|\lambda_i|$:

- $|\lambda_i| < 1$: it shrinks to zero;
- $|\lambda_i| > 1$: it grows without bound;
- $|\lambda_i| = 1$: it neither grows nor shrinks.

### Worked example: growth from small entries

Take

$$\mathbf{A} = \begin{pmatrix} 0.7 & 0.6 \\ 0.2 & 0.8 \end{pmatrix}$$

Its trace is $1.5$ and determinant is $0.56 - 0.12 = 0.44$, so $\lambda^2 - 1.5\lambda + 0.44 = (\lambda - 1.1)(\lambda - 0.4)$. The eigenvalues are $1.1$ and $0.4$, with eigenvectors $(3, 2)$ and $(2, -1)$. Check: $\mathbf{A}(3, 2) = (3.3, 2.2) = 1.1\,(3, 2)$.

Start at $\mathbf{x}_0 = (1, 0) = \tfrac17(3, 2) + \tfrac27(2, -1)$. Then

$$\mathbf{x}_t = \tfrac17\,1.1^t\,(3, 2) + \tfrac27\,0.4^t\,(2, -1)$$

At $t = 1$ this gives $\tfrac17(3.3, 2.2) + \tfrac27(0.8, -0.4) = (0.7, 0.2)$, matching $\mathbf{A}\mathbf{x}_0$. The $0.4^t$ part vanishes quickly, and what remains grows by $10\%$ per step along $(3, 2)$: at $t = 10$ the state is about $(1.11, 0.74)$, and it keeps growing. No entry of $\mathbf{A}$ is larger than $1$, yet the system grows. The entries do not decide stability, the eigenvalues do.

## Spectral radius and stability

The **spectral radius** of $\mathbf{A}$ is the largest eigenvalue size:

$$\rho(\mathbf{A}) = \max_i|\lambda_i|$$

(Complex eigenvalues count by their modulus.) The system $\mathbf{x}_{t+1} = \mathbf{A}\mathbf{x}_t$ is **stable**, meaning $\mathbf{x}_t \to \mathbf{0}$ from every start, exactly when $\rho(\mathbf{A}) < 1$. If $\rho(\mathbf{A}) > 1$, almost every start grows. If $\rho = 1$ the outcome is borderline and depends on details.

In the example $\rho = 1.1$, so the system is unstable. The same matrix scaled by $0.8$ has $\rho = 0.88$ and decays.

```check
question: 'A $2 \times 2$ matrix has trace $1.3$ and determinant $0.3$. Is $\mathbf{x}_{t+1} = \mathbf{A}\mathbf{x}_t$ stable?'
choices:
  - 'Yes: the eigenvalues are $1$ and $0.3$, so all states decay'
  - 'No: the eigenvalues are $1$ and $0.3$, and the eigenvalue $1$ means the state does not decay to zero from every start'
  - 'Yes: the trace is larger than the determinant'
  - 'No: the eigenvalues are $1.3$ and $0.3$'
answer: 1
explanation: 'The polynomial is $\lambda^2 - 1.3\lambda + 0.3 = (\lambda - 1)(\lambda - 0.3)$, so $\rho = 1$. Stability in the sense of decaying to $\mathbf{0}$ from every start needs $\rho < 1$. Components along the eigenvalue-$1$ eigenvector stay constant. The eigenvalues are not the trace and the determinant themselves.'
```

## Oscillation from complex eigenvalues

A real matrix with a complex pair $a \pm bi$ rotates the state while scaling it. Take

$$\mathbf{C} = \begin{pmatrix} 0.9 & -0.3 \\ 0.3 & 0.9 \end{pmatrix}$$

Its eigenvalues are $0.9 \pm 0.3i$, with modulus $\sqrt{0.81 + 0.09} = \sqrt{0.9} \approx 0.949$ and angle $\arctan(0.3/0.9) \approx 18.4^\circ$. Each step turns the state by about $18^\circ$ and shrinks it by $5\%$. Starting from $(1, 0)$ the states are $(1, 0)$, $(0.9, 0.3)$, $(0.72, 0.54)$, $(0.486, 0.702)$, $(0.227, 0.778)$: a spiral that winds inwards. After $10$ steps the length is $0.9^{5} \approx 0.59$. The same recipe applies to every complex pair: modulus below $1$ spirals in, equal to $1$ orbits forever without growing or decaying, above $1$ spirals out.

```check
question: 'A real matrix has eigenvalues $0.6 \pm 0.8i$. What does $\mathbf{x}_{t+1} = \mathbf{A}\mathbf{x}_t$ do to a typical state?'
choices:
  - 'It spirals inwards to $\mathbf{0}$'
  - 'It spirals outwards without bound'
  - 'It neither grows nor decays: it cycles round a closed elliptical orbit, since the modulus is $1$'
  - 'It converges to a fixed non-zero point'
answer: 2
explanation: 'The modulus is $\sqrt{0.36 + 0.64} = 1$, so the state neither grows nor decays, while a turn of $\arctan(0.8/0.6) \approx 53^\circ$ (in a suitable basis) is added each step. For a general real matrix the orbit is an ellipse, not necessarily a circle, so lengths can vary along the orbit without growing. Neither $0.6$ nor $0.8$ alone decides the size.'
```

## Caveat: transient growth

The spectral radius governs the long run, not the first few steps. For $\mathbf{N} = \begin{pmatrix} 0.5 & 100 \\ 0 & 0.9 \end{pmatrix}$ the eigenvalues are $0.5$ and $0.9$, so $\rho = 0.9$ and the system is stable. But starting at $(0, 1)$ the first state is $(100, 0.9)$, and the first coordinate stays above $85$ for ten steps before the decay wins; after $60$ steps the largest entry has fallen below $0.5$. Such matrices, with eigenvectors that are far from perpendicular, can amplify a lot before they settle. For symmetric matrices there is no such effect.

## Gradients through many layers

Backpropagation through a deep network, or through many time steps of a recurrent network, multiplies the gradient by one Jacobian matrix per layer or step. In a simplified linear model with the same matrix $\mathbf{W}$ each step, the gradient after $T$ steps is multiplied by $\mathbf{W}^\top$ applied $T$ times, so its long-run size is governed by $\rho(\mathbf{W})^T$:

- $\rho(\mathbf{W}) = 0.9$: after $50$ steps the factor is $0.9^{50} \approx 0.005$, a **vanishing gradient**;
- $\rho(\mathbf{W}) = 1.1$: after $50$ steps the factor is $1.1^{50} \approx 117$, an **exploding gradient**.

Moving the eigenvalue from $0.9$ to $1.1$ changes the outcome by a factor of more than $20{,}000$. Real networks have non-linear activations, so this is a model, not an exact law, but it explains why initialisation schemes aim to keep the typical scale of the update near $1$, and why gradient clipping and gated recurrent units exist. Forward activations behave the same way: a signal passed repeatedly through a layer with $\rho > 1$ grows.

```check
question: 'In a linear recurrent model with $\rho(\mathbf{W}) = 0.95$, roughly how large is $0.95^{50}$ compared with $1$?'
choices:
  - 'About $0.08$, so the gradient signal has nearly vanished'
  - 'About $0.95$, hardly changed'
  - 'About $12$, so it explodes'
  - 'Exactly $0$'
answer: 0
explanation: '$0.95^{50} \approx 0.077$. It is small but not zero. The factor grows smaller with every extra step, which is why long-range dependencies are hard to learn.'
```

## Continuous time in outline

When the state changes smoothly, the update rule becomes a differential equation $\dot{\mathbf{x}} = \mathbf{A}\mathbf{x}$ (the rate of change of $\mathbf{x}$ is $\mathbf{A}\mathbf{x}$). Its solution is $\mathbf{x}(t) = e^{\mathbf{A}t}\mathbf{x}_0$, where the **matrix exponential** is defined, for a diagonalisable matrix, by

$$e^{\mathbf{A}t} = \mathbf{S}\,\operatorname{diag}\left(e^{\lambda_1 t}, \dots, e^{\lambda_n t}\right)\mathbf{S}^{-1}$$

Each component now evolves as $e^{\lambda_i t}$. This decays when the **real part** of $\lambda_i$ is negative, grows when positive, and oscillates when $\lambda_i$ has an imaginary part. So the stability condition becomes $\operatorname{Re}(\lambda_i) < 0$ for every $i$, in place of $|\lambda_i| < 1$. It is the same story with the unit circle replaced by the imaginary axis. Gradient flow on a quadratic loss $\tfrac12\mathbf{x}^\top\mathbf{H}\mathbf{x}$ is the case $\mathbf{A} = -\mathbf{H}$, which, when $\mathbf{H} \succ 0$, decays along each eigenvector at rate $\lambda_i(\mathbf{H})$; and control engineering is built on the same condition.

## Summary

- For $\mathbf{x}_{t+1} = \mathbf{A}\mathbf{x}_t$, each eigencomponent is multiplied by $\lambda_i$ per step: $\mathbf{x}_t = \sum c_i\lambda_i^t\mathbf{s}_i$.
- The spectral radius $\rho(\mathbf{A}) = \max|\lambda_i|$ decides: $\rho < 1$ decays, $\rho > 1$ grows, $\rho = 1$ is borderline. Entries alone do not decide.
- Complex eigenvalue pairs mean spiralling: modulus gives growth or decay, angle gives the turning per step.
- Non-symmetric matrices can grow temporarily before they decay.
- Products of many Jacobians behave like $\rho^T$, explaining vanishing and exploding gradients in simplified models.
- In continuous time the solution is $e^{\mathbf{A}t}\mathbf{x}_0$ and stability needs negative real parts.
