---
slug: cross-entropy
title: "Cross-entropy as a loss"
summary: "Define cross-entropy between a true and a predicted distribution, see that minimising it is maximum likelihood, and compute binary and categorical cross-entropy stably from logits."
estimated_minutes: 20
prerequisites: [entropy, exp-log-and-sigmoid, maximum-likelihood]
problems: [binary-cross-entropy, stable-softmax]
labs: []
notation: [kl-divergence, cross-entropy, cross-entropy-loss, binary-cross-entropy-loss, entropy, log-sum-exp-function, softmax-function]
---

Almost every classifier in this curriculum is trained by minimising the same loss: the cross-entropy between what actually happened and what the model predicted. This lesson defines it, explains why it is the right loss, and shows how to compute it without overflow. Unless a value says "bits", logarithms are natural and the unit is nats, which is what ML libraries use.

## Definition

Let $p$ be the true distribution over $K$ outcomes and $q$ the model's distribution. The **cross-entropy** of $q$ relative to $p$ is

$$H(p, q) = -\sum_x p(x)\log q(x)$$

Read it as: outcomes arrive with frequencies $p$, but each is scored by the surprisal the model $q$ assigns to it. If $q = p$ this is just the entropy $H(p)$. Any other $q$ costs extra. The exact extra cost is the KL divergence, covered in the next lesson:

$$H(p, q) = H(p) + D_{\mathrm{KL}}(p \,\|\, q)$$

Since the divergence is never negative, $H(p, q) \ge H(p)$, with equality only when $q = p$. Cross-entropy is not symmetric: in general $H(p, q) \ne H(q, p)$.

### Worked example

Let $p = (0.7, 0.2, 0.1)$ and a model $q = (0.5, 0.3, 0.2)$. In nats:

$$H(p) = -(0.7\ln 0.7 + 0.2\ln 0.2 + 0.1\ln 0.1) \approx 0.8018$$

$$H(p, q) = -(0.7\ln 0.5 + 0.2\ln 0.3 + 0.1\ln 0.2) \approx 0.8869$$

The gap $0.8869 - 0.8018 \approx 0.0851$ nats is the price of using $q$ instead of $p$. Swapping the arguments gives $H(q, p) = -(0.5\ln 0.7 + 0.3\ln 0.2 + 0.2\ln 0.1) \approx 1.1217$, a different number, which is why the order matters.

```check
question: 'A model predicts $q = p$ exactly. How does $H(p, q)$ relate to the entropy $H(p)$?'
choices:
  - '$H(p, q) = H(p)$'
  - '$H(p, q) = 0$'
  - '$H(p, q) > H(p)$'
  - '$H(p, q) = 1$'
answer: 0
explanation: 'With $q = p$ the divergence term in $H(p, q) = H(p) + D_{\mathrm{KL}}(p \,\|\, q)$ is zero, so cross-entropy equals entropy. It is not zero in general (entropy is only zero for a deterministic outcome), and it is only larger when $q$ differs from $p$.'
```

## One-hot targets

In supervised classification the "true distribution" for one example is a **one-hot** vector: probability $1$ on the correct class $y$ and $0$ elsewhere. Then $H(p) = 0$, and every term in the sum vanishes except one:

$$\mathcal{L}_{\mathrm{CE}} = H(p, q) = -\log q_y$$

The loss is the negative log of the probability the model gave to the right answer. If the model gave $q_y = 0.8$ the loss is $-\ln 0.8 \approx 0.223$. If it gave $0.1$, the loss is $-\ln 0.1 \approx 2.303$. The loss over a batch is the average of these per-example values.

## Why this is maximum likelihood

Suppose a model assigns probability $q_\theta(y^{(i)} \mid \mathbf{x}^{(i)})$ to each observed label, where $\theta$ stands for its parameters. Assuming the examples are independent, the likelihood of the whole dataset is the product of these probabilities, and **maximum likelihood** picks the parameters that make this product as large as possible. Products are awkward, and the log is increasing, so we maximise the log of the product, a sum. Flipping the sign and averaging gives a quantity to minimise:

$$-\frac1N\sum_{i=1}^{N}\log q_\theta\big(y^{(i)} \mid \mathbf{x}^{(i)}\big)$$

That is exactly the average one-hot cross-entropy loss. So minimising cross-entropy loss and maximising likelihood are the same optimisation problem.

A small calculation shows the general version. Take ten labels from three classes: $0,0,1,0,2,0,1,0,0,2$. The empirical distribution is $\hat{p} = (0.6, 0.2, 0.2)$. For a model that always predicts $q = (0.5, 0.3, 0.2)$, the average negative log-likelihood over the ten labels is $\approx 0.9786$ nats, and the cross-entropy $H(\hat{p}, q)$ is the same number. The model $q = \hat{p}$ would score $0.9503$, the lowest possible, and a uniform model scores $\ln 3 \approx 1.0986$. Minimising cross-entropy pulls the model towards the data distribution.

```check
question: 'A classifier assigns probability $0.25$ to the correct class of one example. What is the cross-entropy loss for that example, in nats, rounded to two decimals?'
answer: "1.39"
accept: ["1.386", "1.3863", "ln 4", "ln(4)"]
explanation: 'With a one-hot target the loss is $-\ln q_y = -\ln 0.25 = \ln 4 \approx 1.386$ nats. In bits it would be exactly $2$.'
```

## Binary cross-entropy

For two classes, the model outputs one number $\hat{y} \in (0, 1)$, the probability of the positive class, and the target is $y \in \{0, 1\}$. The two-outcome cross-entropy is

$$\mathcal{L}_{\mathrm{BCE}} = -\big[\,y\ln\hat{y} + (1 - y)\ln(1 - \hat{y})\,\big]$$

For $y = 1$ and $\hat{y} = 0.8$: $-\ln 0.8 \approx 0.223$. For $y = 0$ and $\hat{y} = 0.8$ the model is confidently wrong and the loss is $-\ln 0.2 \approx 1.609$. At $\hat{y} = 0.99$ with $y = 0$ it is $-\ln 0.01 \approx 4.605$. The loss grows without bound as a confident prediction becomes wrong, which is what drives learning.

If $\hat{y}$ is exactly $0$ or $1$ and the target disagrees, the loss is infinite. A common safeguard is to **clip** predictions to $[\varepsilon, 1 - \varepsilon]$ for a tiny $\varepsilon$ such as $10^{-7}$ before taking logs. Clipping avoids `inf` and `nan` but slightly changes the loss; computing from logits, below, is the better fix. The practice problem on binary cross-entropy asks for the clipped version.

## Computing from logits

Models produce **logits** $\mathbf{z}$, raw scores, and a softmax turns them into probabilities $q_k = e^{z_k} / \sum_j e^{z_j}$. Substituting into $-\ln q_y$ gives a form that never forms the probabilities:

$$\mathcal{L}_{\mathrm{CE}} = -\ln\frac{e^{z_y}}{\sum_j e^{z_j}} = \ln\sum_j e^{z_j} - z_y = \operatorname{LSE}(\mathbf{z}) - z_y$$

where $\operatorname{LSE}$ is log-sum-exp from the earlier lesson, computed stably by subtracting $m = \max_j z_j$ first. Example with logits $\mathbf{z} = (2.0, 0.5, -1.0)$:

$$\operatorname{LSE}(\mathbf{z}) = \ln(e^{2} + e^{0.5} + e^{-1}) \approx 2.2413$$

| True class | Loss $\operatorname{LSE} - z_y$ |
|---|---|
| $0$ | $2.2413 - 2.0 = 0.2413$ |
| $1$ | $2.2413 - 0.5 = 1.7413$ |
| $2$ | $2.2413 + 1.0 = 3.2413$ |

The softmax probabilities are $(0.786, 0.175, 0.039)$, and $-\ln 0.786 \approx 0.2413$, so the two routes agree. Now take logits $(1000, 0, 0)$. Directly, $e^{1000}$ overflows. With the max shift, $\operatorname{LSE} = 1000 + \ln(1 + 2e^{-1000}) \approx 1000$, giving a loss of $0$ for class $0$ and $1000$ for class $1$. No clipping is needed, and no probability ever rounds to zero before the log. This is why frameworks offer losses that take logits directly rather than probabilities, and why the practice problem on stable softmax is the same trick.

```check
question: 'For logits $\mathbf{z} = (0, 0, 0, 0)$ and any true class, what is the cross-entropy loss in nats, to two decimals?'
answer: "1.39"
accept: ["1.386", "1.3863", "ln 4", "ln4", "ln(4)", "log 4"]
explanation: 'With equal logits every class has probability $\frac14$, so the loss is $-\ln\frac14 = \ln 4 \approx 1.386$. Using the formula, $\operatorname{LSE}(\mathbf{z}) = \ln 4$ and $z_y = 0$.'
```

## Label smoothing

Hard one-hot targets push the model to make the correct logit arbitrarily larger than the rest. **Label smoothing** softens the target: with smoothing $\epsilon$ and $K$ classes, use

$$p_k = (1 - \epsilon)\,[k = y] + \frac{\epsilon}{K}$$

where $[k = y]$ is $1$ for the true class and $0$ otherwise. For $K = 3$ and $\epsilon = 0.15$ the target becomes $(0.9, 0.05, 0.05)$. Scored against the softmax output $(0.786, 0.175, 0.039)$ from the example above (true class $0$), the cross-entropy is

$$-(0.9\ln 0.786 + 0.05\ln 0.175 + 0.05\ln 0.039) \approx 0.4663$$

compared with $0.2413$ for the hard target. Now the loss is no longer minimised by pushing $q_y \to 1$, because the target itself puts $0.9$ on the true class. In general you can compute it as a weighted sum of per-class losses $-\ln q_k$ from the logits, using the same $\operatorname{LSE} - z_k$ values.

## Summary

- $H(p, q) = -\sum_x p(x)\log q(x) = H(p) + D_{\mathrm{KL}}(p \,\|\, q) \ge H(p)$.
- With a one-hot target the loss is $-\log q_y$; minimising its average is maximum likelihood.
- Binary cross-entropy is the two-class special case; confident wrong predictions cost the most.
- From logits, $\mathcal{L}_{\mathrm{CE}} = \operatorname{LSE}(\mathbf{z}) - z_y$ with the max-shift trick, which avoids overflow and the need to clip.
- Label smoothing replaces the one-hot target by $(1-\epsilon)\,[k=y] + \epsilon/K$.
