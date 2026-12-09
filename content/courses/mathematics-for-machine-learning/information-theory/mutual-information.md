---
slug: mutual-information
title: "Mutual information"
summary: "Define mutual information as the uncertainty about one variable removed by knowing another, compute it from a joint table, and see how it is used for feature selection and in contrastive learning."
estimated_minutes: 20
prerequisites: [kl-divergence, joint-and-conditional-entropy]
problems: []
labs: []
notation: [mutual-information, kl-divergence, entropy, conditional-entropy, joint-entropy]
---

If you learn the value of $X$, how much do you learn about $Y$? Correlation, a number that measures how closely two variables follow a straight-line pattern, answers only for straight-line relationships. **Mutual information** answers for any relationship, linear or not, in the same units as entropy. In this lesson, entropies are in bits unless a value says nats.

## Definition

Mutual information is the average reduction in uncertainty about one variable from observing the other:

$$I(X; Y) = H(X) - H(X \mid Y) = H(Y) - H(Y \mid X)$$

Using the chain rule $H(X, Y) = H(X) + H(Y \mid X)$ from the earlier lesson, this is equivalent to

$$I(X; Y) = H(X) + H(Y) - H(X, Y)$$

and the formula is symmetric in $X$ and $Y$: what $X$ tells you about $Y$ is exactly what $Y$ tells you about $X$. Read the last form as an overlap: add the two uncertainties, subtract the uncertainty of the pair, and what is left is the part they share.

### As a KL divergence

Write $p(x, y)$ for the joint distribution and $p(x)p(y)$ for the distribution the pair would have if they were independent, built from the marginals. Substituting the definitions gives

$$I(X; Y) = D_{\mathrm{KL}}\big(p(x, y) \,\big\|\, p(x)\,p(y)\big) = \sum_{x, y} p(x, y)\log\frac{p(x, y)}{p(x)\,p(y)}$$

So mutual information measures how far the true joint distribution is from independence. Because KL is non-negative and zero only when its two arguments are equal, three facts follow immediately:

- $I(X; Y) \ge 0$;
- $I(X; Y) = 0$ if and only if $p(x, y) = p(x)p(y)$ everywhere, that is, if $X$ and $Y$ are independent;
- $H(Y \mid X) \le H(Y)$, which is the "conditioning reduces entropy" fact promised in the earlier lesson.

Also $I(X; Y) \le \min\big(H(X), H(Y)\big)$, and $I(X; X) = H(X)$: a variable tells you everything about itself.

## Worked example: blurry images again

The joint table from the lesson on joint entropy, with $X$ for blurry or sharp and $Y$ for the classifier being wrong or right, was

| | wrong | right | $p(x)$ |
|---|---|---|---|
| blurry | $0.20$ | $0.15$ | $0.35$ |
| sharp | $0.05$ | $0.60$ | $0.65$ |
| $p(y)$ | $0.25$ | $0.75$ | |

We found $H(X) = 0.9341$, $H(Y) = 0.8113$ and $H(X, Y) = 1.5332$ bits, so

$$I(X; Y) = 0.9341 + 0.8113 - 1.5332 \approx 0.2121 \text{ bits}$$

The KL form gives the same answer cell by cell. The independent table would have $p(x)p(y) = 0.0875,\ 0.2625,\ 0.1625,\ 0.4875$ in the four cells, and

$$0.20\log_2\tfrac{0.20}{0.0875} + 0.15\log_2\tfrac{0.15}{0.2625} + 0.05\log_2\tfrac{0.05}{0.1625} + 0.60\log_2\tfrac{0.60}{0.4875} \approx 0.2385 - 0.1211 - 0.0850 + 0.1797 = 0.2121$$

In nats this is $0.2121 \times 0.6931 \approx 0.1470$. About a fifth of a bit is what image blur tells you about whether the classifier errs, out of the $0.8113$ bits of uncertainty about the outcome you started with.

```check
question: 'Two variables have $H(X) = 1$, $H(Y) = 1$ and $H(X, Y) = 1.5$ bits. What is $I(X; Y)$ in bits?'
answer: "0.5"
accept: ["1/2", ".5", "0.50", "0.5 bits"]
explanation: 'Use $I(X; Y) = H(X) + H(Y) - H(X, Y) = 1 + 1 - 1.5 = 0.5$ bits.'
```

## Two extremes

- **Independent variables.** A fair coin and a fair die share nothing: $H(X, Y) = H(X) + H(Y)$, so $I = 0$. A table with the same conditional distribution in every row, such as spam rate $30\%$ both for messages with and without some word, also gives exactly $0$.
- **Determined variables.** If $Y = X$ for a fair bit, $I(X; Y) = H(X) = 1$ bit. If $Y$ is a deterministic function of $X$, then $H(Y \mid X) = 0$ and $I(X; Y) = H(Y)$.

Unlike correlation (which scores only straight-line patterns), mutual information is not limited to lines. If $X$ is uniform on $\{-1, 0, 1\}$ and $Y = X^2$, the two have correlation $0$ but $Y$ is fully determined by $X$, so $I(X; Y) = H(Y) > 0$.

```check
question: 'A variable $X$ is uniform on $\{-1, 0, 1\}$ and $Y = X^2$. The correlation between $X$ and $Y$ is $0$. What is true of $I(X; Y)$?'
choices:
  - '$I(X; Y) = 0$, because the correlation is $0$'
  - '$I(X; Y) > 0$, because $Y$ is a function of $X$ with some uncertainty to remove'
  - '$I(X; Y)$ is negative, because the relationship is not linear'
answer: 1
explanation: 'Zero correlation only rules out a linear relationship. Knowing $X$ fixes $Y$ completely, so $H(Y \mid X) = 0$ and $I(X; Y) = H(Y) = H\!\left(\tfrac13, \tfrac23\right) \approx 0.918$ bits, which is positive. Mutual information is never negative.'
```

## Use: feature selection

To rank how useful a categorical feature is for predicting a label, compute the mutual information between them from a table of counts. Suppose $200$ messages are tallied by whether they contain a certain word ($X$) and whether they are spam ($Y$):

| | spam | not spam |
|---|---|---|
| word present | $40$ | $10$ |
| word absent | $20$ | $130$ |

Dividing by $200$ gives the joint table $\begin{pmatrix}0.20 & 0.05 \\ 0.10 & 0.65\end{pmatrix}$ with marginals $p(x) = (0.25, 0.75)$ and $p(y) = (0.3, 0.7)$. Then $H(Y) = 0.8813$ bits, $H(Y \mid X) = 0.6054$ bits, and

$$I(X; Y) = 0.8813 - 0.6054 \approx 0.2759 \text{ bits}$$

A feature with the same spam rate whether present or absent would score $0$. Ranking features by this score is a quick, model-free filter. Know its limits: estimates from few samples are biased upwards, continuous features must be binned or estimated by other methods, and it scores features one at a time, so two near-copies of the same good feature both rank high.

## Data processing inequality

Suppose $X \to Y \to Z$ is a chain in which $Z$ depends on $X$ only through $Y$ (for example $Y$ is a feature vector computed from $X$, and $Z$ is the model's output computed from $Y$). Then

$$I(X; Z) \le I(X; Y)$$

Processing cannot create information about $X$. A transformation of the data can throw information away, such as a lossy compression step, a ReLU layer or a pooling layer, but it cannot add any. This is why a representation is only as informative about the input as its earlier stages let it be, and why information-theoretic views of deep networks talk about what each layer keeps.

```check
question: 'Image $X$ is blurred to give $Y$, and $Y$ is downsampled to give $Z$. Which relation must hold?'
choices:
  - '$I(X; Z) \le I(X; Y)$'
  - '$I(X; Z) \ge I(X; Y)$'
  - '$I(X; Z) = H(X)$'
answer: 0
explanation: 'This is the data processing inequality for the chain $X \to Y \to Z$. Downsampling the blurred image cannot recover detail the blur already removed, so $Z$ carries at most as much information about $X$ as $Y$ does.'
```

## Contrastive objectives, in outline

Many representation-learning methods train two encoders so that matching pairs, such as an image and its caption, score higher than mismatched ones. A standard loss of this kind (often called InfoNCE) picks, from a batch of $N$ candidates, the one that truly pairs with the query. It is a cross-entropy over $N$ classes. Under suitable assumptions, minimising it maximises a lower bound on the mutual information between the two views:

$$I(X; Y) \ge \log N - \mathcal{L}_{\text{InfoNCE}}$$

The bound can never exceed $\log N$, so a bigger batch allows a tighter estimate of large mutual information. Whether this bound is the real reason these methods work is still debated in research, so treat it as one useful lens.

## Summary

- $I(X; Y) = H(X) + H(Y) - H(X, Y) = D_{\mathrm{KL}}\big(p(x, y) \,\|\, p(x)p(y)\big)$.
- It is symmetric, non-negative, and zero exactly when $X$ and $Y$ are independent.
- It captures any dependence, not only linear correlation.
- Data processing: $I(X; Z) \le I(X; Y)$ when $Z$ is computed from $Y$ alone.
- Uses: feature scoring from count tables, and contrastive losses as lower bounds.
