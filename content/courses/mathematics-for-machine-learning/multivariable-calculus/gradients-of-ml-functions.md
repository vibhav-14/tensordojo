---
slug: gradients-of-ml-functions
title: "Gradients of losses and activations"
summary: "Derive the gradients of mean squared error, of the sigmoid with binary cross-entropy, and of the softmax with cross-entropy, including the softmax Jacobian, and see why those pairings produce the simple, well-behaved gradient prediction minus target."
estimated_minutes: 22
prerequisites: [matrix-calculus, exp-log-and-sigmoid]
problems: [binary-cross-entropy, stable-softmax, mean-squared-error]
labs: [softmax-temperature]
notation: [logit-gradient, sigmoid-function, softmax-function, gradient]
---

Every classifier and regressor you train ends in a loss, and the gradient of that loss with respect to the model's output is the first thing backpropagation needs. Three of these gradients appear so often that they are worth deriving once and remembering. Two of them end up astonishingly simple, and the reason is not an accident.

## Mean squared error

For predictions $\hat{y}_1, \dots, \hat{y}_n$ and targets $y_1, \dots, y_n$, the mean squared error is

$$L = \frac{1}{n}\sum_{i=1}^{n}(\hat{y}_i - y_i)^2$$

Only the $i$-th term involves $\hat{y}_i$, so by the chain rule

$$\frac{\partial L}{\partial\hat{y}_i} = \frac{2}{n}(\hat{y}_i - y_i), \qquad \nabla_{\hat{\mathbf{y}}}L = \frac{2}{n}(\hat{\mathbf{y}} - \mathbf{y})$$

The gradient is proportional to the error, with the sign saying which way to move each prediction. For $\hat{\mathbf{y}} = (2, 0.5, 1)$ and $\mathbf{y} = (1, 1, 3)$: $L = \frac{1 + 0.25 + 4}{3} = 1.75$ and the gradient is $\frac{2}{3}(1, -0.5, -2) \approx (0.667, -0.333, -1.333)$, as confirmed by a finite difference. Large errors push hardest, the third prediction here. If $\hat{\mathbf{y}} = \mathbf{X}\mathbf{w}$ is a linear model, multiplying by the Jacobian $\mathbf{X}$ gives the least-squares gradient of the previous lesson.

```check
question: 'Two predictions $\hat{\mathbf{y}} = (3, 1)$ have targets $\mathbf{y} = (1, 2)$, and the loss is the mean squared error over $n = 2$ values. What is $\partial L/\partial\hat{y}_1$?'
answer: "2"
accept: ["2.0"]
explanation: 'The formula is $\frac{2}{n}(\hat{y}_1 - y_1) = \frac{2}{2}(3 - 1) = 2$. The positive sign says that lowering $\hat{y}_1$ lowers the loss.'
```

## Sigmoid with binary cross-entropy

A binary classifier produces a real **logit** $z$ and turns it into a probability $a = \sigma(z) = \frac{1}{1 + e^{-z}}$. With label $y \in \{0, 1\}$, the binary cross-entropy is

$$L = -y\ln a - (1 - y)\ln(1 - a)$$

Two local derivatives, from the chain rule in a chain $z \to a \to L$:

$$\frac{\partial L}{\partial a} = -\frac{y}{a} + \frac{1 - y}{1 - a}, \qquad \frac{\partial a}{\partial z} = a(1 - a)$$

Multiply them. The factor $a(1-a)$ cancels both denominators:

$$\frac{\partial L}{\partial z} = \left(-\frac{y}{a} + \frac{1 - y}{1 - a}\right)a(1 - a) = -y(1 - a) + (1 - y)a = a - y$$

The gradient with respect to the logit is just **prediction minus target**. At $z = 0.5$ with $y = 1$: $a = 0.6225$, so $\partial L/\partial z = -0.3775$, matching a finite difference of $L$ in $z$.

### Why the pairing matters

Compare with squared error on the same sigmoid output, $L = (a - y)^2$. The chain rule gives $\frac{\partial L}{\partial z} = 2(a - y)\,a(1 - a)$, and the sigmoid slope stays in the product. Suppose the label is $y = 1$ but the logit is very wrong, $z = -6$, so $a = 0.00247$:

| Loss | Gradient w.r.t. the logit |
|---|---|
| binary cross-entropy | $a - y = -0.9975$ |
| squared error | $2(a - 1)\,a(1 - a) \approx -0.0049$ |

The squared-error gradient is two hundred times smaller exactly when the model is confidently wrong, because it is multiplied by the vanishing slope of the saturated sigmoid. Cross-entropy cancels that factor: the more wrong the prediction, the larger the push, which is at most $1$ in size. This is a key reason cross-entropy, not squared error, is the standard loss for classification; it is also the negative log-likelihood of the labels under the model's probabilities.

```check
question: 'A sigmoid output is $a = 0.8$ and the label is $y = 0$. With binary cross-entropy, what is $\partial L/\partial z$?'
answer: "0.8"
accept: [".8", "0.80"]
explanation: 'The gradient with respect to the logit is $a - y = 0.8 - 0 = 0.8$. It is positive, so decreasing the logit decreases the loss, as it should when the model leans towards the wrong class.'
```

## The softmax Jacobian

For $K$ classes, a model outputs a logit vector $\mathbf{z} \in \mathbb{R}^K$ and softmax turns it into probabilities,

$$p_i = \frac{e^{z_i}}{\sum_k e^{z_k}}$$

Unlike the sigmoid, each $p_i$ depends on every logit, so the Jacobian is a full matrix. Differentiating the quotient gives, for the entry in row $i$, column $j$,

$$\frac{\partial p_i}{\partial z_j} = p_i(\delta_{ij} - p_j), \qquad \text{that is}\qquad \frac{\partial\mathbf{p}}{\partial\mathbf{z}} = \operatorname{diag}(\mathbf{p}) - \mathbf{p}\mathbf{p}^\top$$

where $\delta_{ij}$ is $1$ if $i = j$ and $0$ otherwise. Take $\mathbf{z} = (2, 1, 0.1)$, whose softmax is $\mathbf{p} \approx (0.659, 0.242, 0.0986)$. Then

$$\frac{\partial\mathbf{p}}{\partial\mathbf{z}} \approx \begin{pmatrix} 0.2247 & -0.1598 & -0.0650 \\ -0.1598 & 0.1837 & -0.0239 \\ -0.0650 & -0.0239 & 0.0889 \end{pmatrix}$$

It is symmetric, its diagonal is positive (raising a logit raises its own probability) and its off-diagonals are negative (it lowers the others). Each row sums to zero: adding a constant to all logits does not change the probabilities, so no direction along $(1, 1, 1)$ changes $\mathbf{p}$. As a result the matrix is singular, with rank at most $K - 1$.

```check
question: 'Why does every row of the softmax Jacobian $\operatorname{diag}(\mathbf{p}) - \mathbf{p}\mathbf{p}^\top$ sum to zero?'
choices:
  - 'Softmax is unchanged when the same constant is added to every logit, so the derivative along $(1, \dots, 1)$ is zero.'
  - 'Because the probabilities are non-negative.'
  - 'Because softmax is a linear function.'
  - 'Because each $p_i$ depends only on $z_i$.'
answer: 0
explanation: 'Shifting all logits by $c$ multiplies numerator and denominator by $e^c$, which cancels, so $\mathbf{p}$ does not move along $(1, \dots, 1)$. In terms of the Jacobian, $(\operatorname{diag}(\mathbf{p}) - \mathbf{p}\mathbf{p}^\top)\mathbf{1} = \mathbf{p} - \mathbf{p}(\mathbf{p}^\top\mathbf{1}) = \mathbf{p} - \mathbf{p} = \mathbf{0}$ because the probabilities sum to $1$. Softmax is not linear, and each $p_i$ does depend on all logits.'
```

## Softmax with cross-entropy

For a one-hot label $\mathbf{y}$ (a $1$ for the true class, zeros elsewhere) the cross-entropy loss is

$$L = -\sum_{i}y_i\ln p_i$$

so $\partial L/\partial p_i = -y_i/p_i$. Pass this through the softmax Jacobian, $\frac{\partial L}{\partial z_j} = \sum_i\frac{\partial L}{\partial p_i}\frac{\partial p_i}{\partial z_j}$:

$$\frac{\partial L}{\partial z_j} = \sum_i\left(-\frac{y_i}{p_i}\right)p_i(\delta_{ij} - p_j) = -y_j + p_j\sum_i y_i = p_j - y_j$$

since the entries of $\mathbf{y}$ sum to $1$. The result has the same shape as in the binary case:

$$\frac{\partial L}{\partial\mathbf{z}} = \mathbf{p} - \mathbf{y}$$

With $\mathbf{z} = (2, 1, 0.1)$ and the true class second, $\mathbf{y} = (0, 1, 0)$: the loss is $-\ln 0.2424 = 1.417$ and the gradient is $(0.659, -0.758, 0.0986)$. A finite difference reproduces it. The gradient says: push the true class's logit up by $0.758$ and push the others down in proportion to the probability they were given. Each entry lies between $-1$ and $1$, and the entries sum to zero.

The lab shows how the probabilities respond when logits are edited and when the temperature changes. When one logit dominates and is correct, $\mathbf{p} \approx \mathbf{y}$ and the gradient is almost zero, so there is nothing left to learn from that example. When one logit dominates and is wrong, the gradient is close to $\pm 1$ for those two classes.

```lab
key: softmax-temperature
```

```check
question: 'A model outputs probabilities $\mathbf{p} = (0.7, 0.2, 0.1)$ and the true class is the first. With softmax and cross-entropy, what is the gradient with respect to the logits?'
choices:
  - '$(-0.3, 0.2, 0.1)$'
  - '$(0.7, 0.2, 0.1)$'
  - '$(0.3, -0.2, -0.1)$'
  - '$(-0.7, 0, 0)$'
answer: 0
explanation: 'The gradient is $\mathbf{p} - \mathbf{y}$ with $\mathbf{y} = (1, 0, 0)$, which is $(0.7 - 1, 0.2, 0.1) = (-0.3, 0.2, 0.1)$. Following the negative of this gradient raises the true class logit and lowers the others. The option with the opposite signs would move the wrong way.'
```

## Numerical issues and fused implementations

The formulas above are exact but not always safe in floating point. Evaluating $e^{z_i}$ for a large logit overflows, and taking $\ln p_i$ when $p_i$ has underflowed to $0$ returns $-\infty$. Two standard remedies:

- Compute the softmax with the shift $\mathbf{z} - \max_k z_k$. This is legal because adding a constant to every logit does not change the result, which is the same shift-invariance as above.
- Never form $\ln(\operatorname{softmax}(\mathbf{z}))$ in two steps. Use the identity $\ln p_y = z_y - \ln\sum_k e^{z_k}$, evaluated with the log-sum-exp trick. The loss for the true class $y$ is then $\ln\sum_k e^{z_k} - z_y$.

Libraries ship these as **fused** operations, a "cross-entropy from logits" that computes the loss and its stable gradient $\mathbf{p} - \mathbf{y}$ in one go. It avoids probabilities too close to zero and one, and it keeps the gradient clean. The same goes for the binary case: a "binary cross-entropy from logits" is safer than applying a sigmoid and then a log. The practice problems implement the stable softmax, the binary cross-entropy and the mean squared error that these gradients belong to.
