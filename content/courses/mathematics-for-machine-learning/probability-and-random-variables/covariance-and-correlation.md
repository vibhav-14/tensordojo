---
slug: covariance-and-correlation
title: "Measuring linear association"
summary: "Compute covariance, correlation and covariance matrices and read them as measures of linear association, and see why zero correlation does not imply independence and why correlation does not imply causation."
estimated_minutes: 15
prerequisites: [joint-distributions]
problems: [cosine-similarity-matrix]
notation: [covariance, correlation-coefficient, covariance-matrix, population-mean]
---

Variance measures how one variable spreads. **Covariance** measures how two variables spread *together*: when one is above its mean, does the other tend to be above, below, or neither?

## Covariance

For random variables $X$ and $Y$ with means $\mu_X$ and $\mu_Y$,

$$\operatorname{Cov}(X, Y) = \mathbb{E}\big[(X - \mu_X)(Y - \mu_Y)\big] = \mathbb{E}[XY] - \mathbb{E}[X]\,\mathbb{E}[Y]$$

The product is positive when the two deviations have the same sign and negative when they differ, so positive covariance means the variables tend to move together, negative means opposite directions, and zero means no *linear* tendency. Setting $Y = X$ gives $\operatorname{Cov}(X, X) = \operatorname{Var}(X)$.

**Example.** Take the email table of the previous lesson and code length as $X \in \{0, 1, 2\}$ (short, medium, long) and the label as $Y \in \{0, 1\}$ (spam $= 1$). From the marginals, $\mathbb{E}[X] = 0.35 + 2(0.30) = 0.95$ and $\mathbb{E}[Y] = 0.35$. The product $XY$ is non-zero only for spam rows: $1 \cdot 0.10 + 2 \cdot 0.20 = 0.50$. So

$$\operatorname{Cov}(X, Y) = 0.50 - 0.95 \cdot 0.35 = 0.1675$$

Longer emails are more often spam, so the covariance is positive. Its size, though, depends on the units of $X$ and $Y$, so it is hard to read on its own.

```check
question: '$\mathbb{E}[X] = 2$, $\mathbb{E}[Y] = 5$ and $\mathbb{E}[XY] = 9$. What is $\operatorname{Cov}(X, Y)$?'
answer: "-1"
accept: ["−1", "-1.0"]
explanation: '$\operatorname{Cov}(X, Y) = \mathbb{E}[XY] - \mathbb{E}[X]\mathbb{E}[Y] = 9 - 2 \cdot 5 = -1$. The negative sign means that, on average, one variable is above its mean when the other is below.'
```

## Correlation

Dividing by both standard deviations removes the units:

$$\rho_{XY} = \frac{\operatorname{Cov}(X, Y)}{\sigma_X\,\sigma_Y}, \qquad -1 \le \rho_{XY} \le 1$$

In the example $\operatorname{Var}(X) = 1.55 - 0.95^2 = 0.6475$ and $\operatorname{Var}(Y) = 0.35 \cdot 0.65 = 0.2275$, so

$$\rho_{XY} = \frac{0.1675}{\sqrt{0.6475 \cdot 0.2275}} \approx 0.44$$

A moderate positive association. The bounds come from the Cauchy-Schwarz inequality: covariance is an inner product between the centred variables $X - \mu_X$ and $Y - \mu_Y$, and the correlation is the **cosine of the angle between them**. That is why $\rho = \pm 1$ exactly when one variable is an exact linear function of the other (with positive or negative slope), and why the practice problem on cosine similarity is the same calculation as correlation once each row is centred first (mean subtracted), so that the entries are correlations. Correlation is unchanged by shifting or positively scaling either variable, since $\rho_{aX+b,\,Y} = \rho_{XY}$ for $a > 0$ (and flips sign for $a < 0$).

## Sample covariance and the covariance matrix

From data points $(x_i, y_i)$, $i = 1, \dots, n$, the **sample covariance** replaces expectations with averages over the data (conventionally dividing by $n - 1$, for the same reason as for the sample variance):

$$s_{xy} = \frac{1}{n-1}\sum_{i=1}^{n}(x_i - \bar{x})(y_i - \bar{y})$$

For the four points $(1,2), (2,3), (3,7), (4,8)$: $\bar x = 2.5$, $\bar y = 5$, the deviation products are $4.5, 1, 1, 4.5$, which sum to $11$, so $s_{xy} = 11/3 \approx 3.67$. The sums of squares are $5$ for $x$ and $26$ for $y$, so $s_{xx} = 5/3$ and $s_{yy} = 26/3$, and the sample correlation is $11/\sqrt{5 \cdot 26} \approx 0.965$.

With a random vector $\mathbf{X} = (X_1, \dots, X_d)^\top$ we gather all pairwise covariances in the **covariance matrix**

$$\boldsymbol{\Sigma} = \mathbb{E}\big[(\mathbf{X} - \boldsymbol{\mu})(\mathbf{X} - \boldsymbol{\mu})^\top\big], \qquad \Sigma_{ij} = \operatorname{Cov}(X_i, X_j)$$

Variances sit on the diagonal. $\boldsymbol{\Sigma}$ is symmetric and positive semidefinite (from the quadratic-forms lesson, because $\mathbf{a}^\top\boldsymbol{\Sigma}\mathbf{a}$ is the variance of $\mathbf{a}^\top\mathbf{X}$, shown in the lesson on sums). For the four points above,

$$\mathbf{S} = \begin{pmatrix} 5/3 & 11/3 \\ 11/3 & 26/3 \end{pmatrix} \approx \begin{pmatrix} 1.67 & 3.67 \\ 3.67 & 8.67 \end{pmatrix}$$

With a centred data matrix $\mathbf{X}_c$ (rows are examples, columns are features, column means subtracted), $\mathbf{S} = \frac{1}{n-1}\mathbf{X}_c^\top\mathbf{X}_c$. This matrix is the starting point of principal component analysis, covered earlier.

```check
question: 'Which of these cannot be a covariance matrix?'
choices:
  - '$\begin{pmatrix} 4 & 1 \\ 1 & 3 \end{pmatrix}$'
  - '$\begin{pmatrix} 2 & 0 \\ 0 & 5 \end{pmatrix}$'
  - '$\begin{pmatrix} 1 & 2 \\ 2 & 1 \end{pmatrix}$'
  - '$\begin{pmatrix} 3 & -1 \\ -1 & 2 \end{pmatrix}$'
answer: 2
explanation: 'A covariance matrix must be symmetric positive semidefinite. The third matrix has determinant $1 - 4 = -3 < 0$ (equivalently, an eigenvalue of $-1$), and it would imply a correlation of $2/\sqrt{1 \cdot 1} = 2$, outside $[-1, 1]$. The others are symmetric with positive diagonal and positive determinant.'
```

## Uncorrelated is not independent

If $X$ and $Y$ are independent then $\mathbb{E}[XY] = \mathbb{E}[X]\mathbb{E}[Y]$, so the covariance is $0$. The converse is false. Let $X$ take the values $-1, 0, 1$ with probability $\tfrac13$ each, and let $Y = X^2$. Then $\mathbb{E}[X] = 0$ and $\mathbb{E}[XY] = \mathbb{E}[X^3] = 0$, so $\operatorname{Cov}(X, Y) = 0$, yet $Y$ is completely determined by $X$. Correlation detects only *linear* association; a symmetric U-shaped relationship has a correlation of zero. Plotting the data, not only computing $\rho$, is essential. (For jointly Gaussian variables, a later lesson shows that zero correlation does imply independence, but that is a special property of the Gaussian.)

## Correlation is not causation

Two variables can be strongly correlated because one causes the other, because the second causes the first, or because a third variable drives both. Model size and benchmark score might correlate across published papers partly because both grow with budget and time. A model that learns the correlation will predict well *while the correlation holds* and fail when it breaks, for example when the background of an image correlates with the label in training data but not in deployment. Correlation is evidence worth using for prediction; it is not, alone, evidence for what would happen if you intervened.

```check
question: '$X$ is uniform on $\{-2, -1, 1, 2\}$ and $Y = X^2$. Which statement is correct?'
choices:
  - '$X$ and $Y$ are independent, because their correlation is $0$.'
  - '$X$ and $Y$ are uncorrelated but dependent, because $Y$ is a function of $X$.'
  - '$X$ and $Y$ are positively correlated, because $Y$ grows with $|X|$.'
  - '$X$ and $Y$ have correlation $-1$.'
answer: 1
explanation: '$\mathbb{E}[X] = 0$ and $\mathbb{E}[XY] = \mathbb{E}[X^3] = 0$ by symmetry, so the covariance and correlation are $0$. But knowing $X$ fixes $Y$ exactly, so they are dependent. Correlation sees only the linear part of the relationship.'
```
