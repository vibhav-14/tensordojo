---
slug: adaptive-optimisers
title: "Adaptive methods: AdaGrad, RMSProp, Adam and AdamW"
summary: "Give each parameter its own step size by dividing by a running measure of its gradient scale, build up from AdaGrad and RMSProp to Adam with bias correction, and see why AdamW decouples weight decay from the gradient."
estimated_minutes: 25
prerequisites: [momentum]
notation: [adam-first-moment, adam-second-moment, adam-bias-correction, adam-decay-rates, adam-epsilon, weight-decay-coefficient, ema-update, bias-corrected-average]
readings:
  - kind: paper
    title: "Adam: A Method for Stochastic Optimization"
    authors: ["Diederik P. Kingma", "Jimmy Ba"]
    year: 2015
    where: "ICLR 2015"
    url: "https://arxiv.org/abs/1412.6980"
    level: core
    why: "The original Adam paper: the update rule and bias correction. Its convergence proof was later shown to be flawed."
  - kind: paper
    title: "Decoupled Weight Decay Regularization"
    authors: ["Ilya Loshchilov", "Frank Hutter"]
    year: 2019
    where: "ICLR 2019"
    url: "https://arxiv.org/abs/1711.05101"
    level: advanced
    why: "Shows why L2 regularisation and weight decay differ under Adam, and introduces AdamW."
---

Gradient descent and momentum use one learning rate for every parameter. That is a poor fit when parameters live on different scales: the weights that feed a rarely used word embedding get tiny, occasional gradients, while a bias in the last layer gets large, constant ones. A single $\eta$ is either too small for the first or unstable for the second. **Adaptive optimisers** fix this by giving each parameter its own step size, learned from the history of its gradients.

All the formulas below are applied element by element, so read $g_t$, $m_t$ and $v_t$ as one parameter's values, and the same rule runs independently for every parameter.

## AdaGrad: divide by the accumulated scale

AdaGrad keeps the running sum of squared gradients $G_t = \sum_{s \le t} g_s^2$ and divides each step by its square root:

$$\theta_{t+1} = \theta_t - \frac{\eta}{\sqrt{G_t} + \epsilon}\,g_t.$$

A parameter with large gradients accumulates a large $G_t$ and gets small steps; one with small gradients gets large steps. The constant $\epsilon$ (about $10^{-8}$) only prevents division by zero. Take two parameters with first gradients $(4,\ 0.02)$ and second gradients $(2,\ -0.01)$ and $\eta = 0.1$. The first step is $\eta g/\sqrt{g^2} = \eta\,\mathrm{sign}(g)$: $0.1$ for both, although the gradients differ by a factor of $200$. On the second step $G = (20,\ 5 \times 10^{-4})$, and the steps are $0.1 \cdot 2/\sqrt{20} = 0.0447$ in magnitude for both.

The drawback is that $G_t$ only grows, so steps only shrink. With a constant gradient the step at time $t$ is $\eta/\sqrt{t}$, which dies away and can stall training long before the minimum is reached. That suits convex problems and sparse features, but not long training runs.

## RMSProp: forget old gradients

RMSProp replaces the sum by an exponential moving average of the squared gradient, with decay $\rho$ (often $0.9$ or $0.99$):

$$s_t = \rho\,s_{t-1} + (1 - \rho)\,g_t^2, \qquad \theta_{t+1} = \theta_t - \frac{\eta}{\sqrt{s_t} + \epsilon}\,g_t.$$

Because the average forgets, the denominator tracks the *recent* gradient scale and the step size does not decay to zero. On the example, with $\rho = 0.9$, $s_1 = 0.1\,g_1^2$, so the first step is $\eta g/\sqrt{0.1\,g^2} = 3.16\,\eta\,\mathrm{sign}(g) = 0.316$ for both parameters. That oversized first step is a start-up artefact: the average began at $0$ and has not caught up. Adam repairs it.

## Adam: momentum plus scaling, with bias correction

**Adam** keeps two exponential moving averages per parameter. The first moment is the average gradient, as in momentum, and the second moment is the average squared gradient, as in RMSProp:

$$m_t = \beta_1 m_{t-1} + (1 - \beta_1)\,g_t, \qquad v_t = \beta_2 v_{t-1} + (1 - \beta_2)\,g_t^2.$$

Both start at $m_0 = v_0 = 0$. After $t$ steps an average that began at zero holds total weight $1 - \beta^t$ instead of $1$. Dividing by it rescales the weights to sum to $1$ (exact when the gradients are constant). Adam divides it out:

$$\hat{m}_t = \frac{m_t}{1 - \beta_1^t}, \qquad \hat{v}_t = \frac{v_t}{1 - \beta_2^t}, \qquad \theta_{t+1} = \theta_t - \eta\,\frac{\hat{m}_t}{\sqrt{\hat{v}_t} + \epsilon}.$$

The defaults are $\beta_1 = 0.9$, $\beta_2 = 0.999$, $\epsilon = 10^{-8}$, and $\eta = 10^{-3}$ is a common starting point.

### Worked example: two Adam steps

Use the two parameters from above, $\eta = 0.1$, the default $\beta$'s, and gradients $g_1 = (4,\ 0.02)$ then $g_2 = (2,\ -0.01)$.

**Step 1.** $m_1 = 0.1\,g_1 = (0.4,\ 0.002)$ and $v_1 = 0.001\,g_1^2 = (0.016,\ 4 \times 10^{-7})$. The corrections divide by $1 - 0.9 = 0.1$ and $1 - 0.999 = 0.001$, so $\hat{m}_1 = g_1$ and $\hat{v}_1 = g_1^2$ exactly. The step is $\eta\,\hat{m}/\sqrt{\hat{v}} = \eta\,\mathrm{sign}(g_1)$, so both parameters move by $0.1$ (to many digits, $0.1$ and $0.09999995$). Without the correction the step would be $\eta \cdot 0.1\,g/\sqrt{0.001\,g^2} = 0.316$, three times too large.

**Step 2.** $m_2 = (0.56,\ 0.0008)$ and $v_2 = (0.019984,\ 5 \times 10^{-7})$. With $1 - \beta_1^2 = 0.19$ and $1 - \beta_2^2 = 0.001999$, the corrected values are $\hat{m}_2 = (2.947,\ 0.00421)$ and $\hat{v}_2 = (9.997,\ 2.50 \times 10^{-4})$. The steps are $0.1 \cdot 2.947/\sqrt{9.997} = 0.0932$ and $0.1 \cdot 0.00421/\sqrt{2.50 \times 10^{-4}} = 0.0266$.

Notice two things. The scale of the step is set by $\eta$, not by the raw gradient: parameters with gradients $200$ times apart move at similar speeds. And the second parameter's gradient switched sign ($0.02$ then $-0.01$), so its averaged direction is only partly kept, and its step shrank to $0.0266$: noisy directions get shorter steps. The ratio $\hat{m}/\sqrt{\hat{v}}$ is close to $\pm 1$ when gradients are consistent and closer to $0$ when they fluctuate.

```check
question: 'Adam with learning rate $\eta = 0.01$ and default settings takes its very first step on a parameter whose gradient is $250$. Ignoring $\epsilon$, what is the size of the step?'
answer: "0.01"
accept: ["1e-2", "0.010", ".01"]
explanation: 'After bias correction $\hat{m}_1 = g_1$ and $\hat{v}_1 = g_1^2$, so the step is $\eta\,g_1/|g_1| = \eta = 0.01$. It does not depend on the size of the gradient, only its sign.'
```

```check
question: 'Why does Adam divide $m_t$ by $1 - \beta_1^t$?'
choices:
  - 'Because $m_t$ starts at $0$, early values are too small by that factor, and the division removes the start-up bias.'
  - 'To guarantee the step never exceeds the learning rate.'
  - 'To make the gradient noise vanish.'
  - 'To keep $\epsilon$ from dominating the denominator.'
answer: 0
explanation: 'An exponential average initialised at $0$ puts weight $1 - \beta^t$ on the data seen so far and the remaining weight $\beta^t$ on the initial zero. Dividing by $1 - \beta^t$ makes the weights add to $1$. It does not bound the step or remove noise, and $\epsilon$ plays no part in the correction.'
```

```check
question: 'AdaGrad is run on a parameter whose gradient is constant. The step at iteration $t$ is $\eta/\sqrt{t}$. What is the step at $t = 4$ compared with the step at $t = 1$?'
answer: "0.5"
accept: ["1/2", ".5", "half", "0.50"]
explanation: 'The step is $\eta/\sqrt{4} = \eta/2$ at $t = 4$ and $\eta$ at $t = 1$, so the ratio is $1/2$. This steady shrinkage is why AdaGrad can stall on long runs.'
```

## Weight decay and AdamW

A common regulariser shrinks the weights each step. Adding an $L_2$ penalty $\frac{\lambda}{2}\|\boldsymbol{\theta}\|^2$ to the loss adds $\lambda\boldsymbol{\theta}$ to the gradient. In plain SGD this is the same as multiplying the weights by $(1 - \eta\lambda)$ each step, so "weight decay" and "$L_2$ penalty" are two names for one thing.

In Adam they are not. If $\lambda\theta$ is folded into the gradient, it also goes into $m_t$ and $v_t$ and is divided by $\sqrt{\hat{v}_t}$ like everything else. The decay then depends on the gradient scale: for a parameter with large typical gradient, the decay is divided by a large number and nearly disappears; for one with tiny gradients, it is a large part of the step. Take $\theta = 3$, $\lambda = 0.1$ and $\eta = 0.1$. The pull from the penalty, $\lambda\theta = 0.3$, enters the step as $\eta \cdot 0.3/\sqrt{\hat{v}}$ in steady state. If the loss gradient is about $4$, the penalty barely changes $\sqrt{\hat{v}} \approx 4.3$ and the decay per step is $0.1 \cdot 0.3/4.3 \approx 0.007$. If the loss gradient is only about $0.02$, the penalty dominates the second moment, $\sqrt{\hat{v}} \approx 0.32$, and the decay is about $0.1 \cdot 0.3/0.32 \approx 0.094$ per step, more than $12$ times as much, and nearly the full Adam step. The effective decay strength depends on each parameter's gradient scale.

**AdamW** decouples the two: it runs Adam on the loss gradient alone, and then shrinks the weights separately,

$$\theta_{t+1} = \theta_t - \eta\,\frac{\hat{m}_t}{\sqrt{\hat{v}_t} + \epsilon} - \eta\lambda\,\theta_t.$$

The decay is $\eta\lambda\theta = 0.1 \cdot 0.1 \cdot 3 = 0.03$ for both parameters, whatever their gradient scale. It is the default way to use weight decay with Adam-style optimisers. It is applied to weight matrices and often not to biases or normalisation scales.

```check
question: 'AdamW is applied with $\eta = 0.1$ and $\lambda = 0.5$ to a weight $\theta = 4$. How much does the decoupled decay term $\eta\lambda\theta$ subtract from the weight in one step?'
answer: "0.2"
accept: ["0.20", ".2", "1/5"]
explanation: 'The decay is $\eta\lambda\theta = 0.1 \cdot 0.5 \cdot 4 = 0.2$, independent of the gradient history, in addition to the usual Adam step.'
```

## Hyperparameters and cost

- $\eta$ is the one that matters most; tune it first, usually on a log scale, with a warmup at the start and a decay later.
- $\beta_1 = 0.9$ is rarely changed. $\beta_2$ sets the memory of the scale estimate; $0.999$ is the standard, and lower values such as $0.95$ are common when gradients are very noisy or change quickly, as in some large-model training.
- $\epsilon$ rarely matters, but a larger value (such as $10^{-6}$) can stabilise low-precision training, since it caps the boost given to parameters with tiny gradients.
- **Memory.** Adam stores $m$ and $v$ for every parameter. For a model with $10^9$ parameters in 32-bit floats, one copy takes $4$ GB, so the weights, gradients and the two moments take $16$ GB before any activations. SGD with momentum stores one extra copy, plain SGD none.
- Adaptive methods are not always better. Well-tuned SGD with momentum matches or beats Adam on some vision tasks, while Adam-style methods are the default for transformers.

Newer optimisers continue to modify this recipe. Some use only the *sign* of a momentum average, saving memory; others treat a weight matrix as a matrix, replacing its raw update with a nearby one whose singular values are all equal (an orthogonalised update). They are active research, not replacements you should assume are better.
