---
slug: stochastic-gradient-descent
title: "Stochastic and mini-batch gradient descent"
summary: "Replace the full gradient with an unbiased mini-batch estimate, see how batch size controls the noise, and reason about epochs, shuffling, step-size decay and the way learning rate and batch size interact."
estimated_minutes: 20
prerequisites: [gradient-descent]
problems: [linear-regression-gd-step]
notation: [minibatch-gradient, unbiased-gradient-estimate, empirical-risk-objective, learning-rate]
---

Full-batch gradient descent needs the gradient of the loss over every training example, for every single step. With millions of examples that is far too slow, and most of the work is wasted: early in training, a few hundred examples point in nearly the same direction as all of them. **Stochastic gradient descent** (SGD) takes the hint. It estimates the gradient from a small random subset, accepts a noisy direction, and takes many more steps.

## The gradient is an average

The training loss is an average of per-example losses, $L(\boldsymbol{\theta}) = \frac{1}{n}\sum_{i=1}^{n}\ell_i(\boldsymbol{\theta})$, and the gradient of an average is the average of the gradients:

$$\nabla L(\boldsymbol{\theta}) = \frac{1}{n}\sum_{i=1}^{n}\nabla\ell_i(\boldsymbol{\theta}).$$

A **mini-batch** $B$ is a set of example indices drawn at random. Its gradient estimate is

$$\hat{\mathbf{g}} = \frac{1}{|B|}\sum_{i \in B}\nabla\ell_i(\boldsymbol{\theta}),$$

and the SGD update is the gradient descent update with $\hat{\mathbf{g}}$ in place of $\nabla L$:

$$\boldsymbol{\theta}_{t+1} = \boldsymbol{\theta}_t - \eta\,\hat{\mathbf{g}}_t.$$

A batch of size $1$ is "pure" SGD; a batch of all $n$ examples is full-batch gradient descent. Everything in practice lies between. If you have a function that takes one gradient step on a set of rows, such as the practice problem's linear-regression step, passing it a subset of the rows gives a mini-batch step.

### Worked example: four examples, one parameter

Model $\hat{y} = wx$ with squared error on $x = (1, 2, 3, 4)$, $y = (2, 3, 7, 8)$, currently at $w = 1$. The per-example gradient is $2(wx_i - y_i)x_i$:

$$\mathbf{g} = (-2,\ -4,\ -24,\ -32), \qquad \text{full gradient} = \frac{-62}{4} = -15.5.$$

There are six batches of size $2$, and each gives its own estimate:

| batch | $\{1,2\}$ | $\{1,3\}$ | $\{1,4\}$ | $\{2,3\}$ | $\{2,4\}$ | $\{3,4\}$ |
|---|---|---|---|---|---|---|
| $\hat{g}$ | $-3$ | $-13$ | $-17$ | $-14$ | $-18$ | $-28$ |

The estimates range from $-3$ to $-28$, but they all point downhill (negative gradient, so $w$ increases), and their average over the six equally likely batches is $-15.5$, exactly the full gradient.

```check
question: 'In the example above, the batch consisting of examples $2$ and $4$ has per-example gradients $-4$ and $-32$. What is the mini-batch gradient $\hat{g}$ for that batch?'
answer: "-18"
accept: ["−18"]
explanation: 'The mini-batch gradient is the average of the per-example gradients: $\frac{-4 + (-32)}{2} = -18$.'
```

## Unbiased, but noisy

The fact just observed holds in general. If examples are chosen uniformly at random, then each example is equally likely to be in the batch, so

$$\mathbb{E}[\hat{\mathbf{g}}] = \nabla L(\boldsymbol{\theta}).$$

Here $\mathbb{E}$ means the average over the random choice of batch. An estimator with this property is **unbiased**: it is not pushed in a wrong direction on average. It still has **variance**. If the per-example gradients have variance $\sigma^2$ around their mean (a single coordinate), a batch drawn independently has variance about $\sigma^2/|B|$. In the example, the per-example gradients have variance $164.75$; batches of two (drawn without replacement from four) have variance $54.92$, which matches $\frac{164.75}{2}\cdot\frac{4 - 2}{4 - 1}$. The extra factor $\frac{n - |B|}{n - 1}$ comes from sampling without replacement and is negligible when $n \gg |B|$.

Two consequences follow.

- **Quadrupling the batch halves the noise** (the standard deviation, which is the square root of the variance). Returns diminish: going from $32$ to $128$ examples gives the same noise reduction as $128$ to $512$, but costs more compute each time.
- **The noise does not vanish at the solution.** The full-batch minimiser here is $w^* = \frac{61}{30} \approx 2.033$. At that point the per-example gradients are $0.067,\ 4.27,\ -5.4,\ 1.07$, which sum to zero but are far from zero individually, so every mini-batch step still moves the parameter. With a constant learning rate, SGD does not settle at the minimiser; it keeps jittering in a neighbourhood whose size grows with $\eta$ and shrinks with the batch size.

```check
question: 'A mini-batch gradient estimator has noise (standard deviation) $s$ at batch size $32$. Assuming independent examples, what is its noise at batch size $128$?'
choices:
  - '$s/2$'
  - '$s/4$'
  - '$s/8$'
  - '$s$, the same'
answer: 0
explanation: 'The variance is proportional to $1/|B|$, so quadrupling the batch cuts the variance to a quarter. The standard deviation is the square root of the variance, so it halves: $s/2$. A factor of $4$ would apply to the variance, not the standard deviation.'
```

## Epochs, shuffling and batch size

An **epoch** is one pass over the whole training set. With $n$ examples and batch size $|B|$ one epoch is $n / |B|$ steps. For $n = 1024$ and $|B| = 32$ that is $32$ steps per epoch.

Real implementations do not sample a fresh random batch each step. They **shuffle** the data at the start of each epoch and then walk through it in consecutive batches, so every example is used exactly once per epoch. The batches are still random, and the estimates are unbiased over the epoch.

Batch size trades three things:

- **Compute efficiency.** A larger batch uses the hardware better, up to the point where the device is full. A batch of $1$ wastes parallel hardware.
- **Noise.** Smaller batches are noisier, per step.
- **Number of updates.** For a fixed number of epochs, smaller batches make more parameter updates.

## Learning rate and batch size

Noisier gradients need smaller steps to stay stable, and larger batches tolerate larger steps. A widely used heuristic is the **linear scaling rule**: when you multiply the batch size by $k$, multiply the learning rate by $k$ too, so that after $k$ small-batch steps and one large-batch step the parameters have moved about the same distance. It holds approximately and only up to a point, and large learning rates are usually ramped up gradually at the start ("warmup"). Treat it as a starting guess to be tuned, not a law.

To make SGD converge to a point rather than a neighbourhood, shrink the step as training proceeds. The classical condition is that the steps satisfy $\sum_t \eta_t = \infty$ (the steps can reach any distance) and $\sum_t \eta_t^2 < \infty$ (the noise averages out); a schedule like $\eta_t = \eta_0/(1 + t/\tau)$ fits. In practice most training uses a schedule that decays the learning rate by cosine or step-wise decay rather than this exact form.

## The noise can help

Noise is not only a cost. Three effects are commonly cited, with different levels of evidence:

- **Cheaper steps.** The practical win: many noisy updates make more progress per unit of compute than few exact ones, especially early in training.
- **Escaping flat starts.** Noise can kick the parameters out of saddle regions where the true gradient is almost zero.
- **Implicit regularisation.** Experiments suggest SGD with small batches tends to find flatter minima that generalise better than those of full-batch training. This is an empirical tendency with partial theory, not a guarantee.

```check
question: 'A dataset has $n = 1024$ examples and training uses mini-batches of size $64$ with shuffling. How many parameter updates does one epoch take?'
answer: "16"
accept: ["16.0"]
explanation: 'One epoch visits every example once, in batches of $64$, so it takes $1024 / 64 = 16$ updates.'
```
