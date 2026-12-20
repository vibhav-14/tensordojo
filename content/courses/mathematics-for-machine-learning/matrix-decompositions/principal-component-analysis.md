---
slug: principal-component-analysis
title: "PCA: directions of greatest variance"
summary: "Derive PCA as the search for the directions along which data vary most, compute it from the covariance matrix or the SVD of centred data, choose the number of components, and know its limits."
estimated_minutes: 25
prerequisites: [low-rank-approximation, data-as-matrices, quadratic-forms]
notation: [pca-sample-mean-vector, pca-covariance-matrix, pca-scores, design-matrix, truncated-svd]
readings:
  - kind: paper
    title: "A Tutorial on Principal Component Analysis"
    authors: ["Jonathon Shlens"]
    year: 2014
    where: "arXiv:1404.1100"
    url: "https://arxiv.org/abs/1404.1100"
    level: intro
    why: "A gentle derivation of PCA from the covariance matrix and the SVD, with its assumptions spelled out."
  - kind: book
    title: "Mathematics for Machine Learning"
    authors: ["Marc Peter Deisenroth", "A. Aldo Faisal", "Cheng Soon Ong"]
    year: 2020
    where: "Chapter 10, Dimensionality Reduction with Principal Component Analysis"
    url: "https://mml-book.github.io/"
    level: core
    why: "Derives PCA both as maximum variance and as minimum reconstruction error, then links it to the SVD."
---

A dataset with $d = 1000$ features rarely varies freely in all $1000$ directions. Pixels next to each other move together, related measurements track each other, and word counts of similar words rise and fall in step. **Principal component analysis** (PCA) finds a new set of perpendicular axes ordered by how much the data spread along them, so that a handful of axes can stand in for the original thousand. It is the SVD applied to centred data, with a statistical story attached.

## Centring and the covariance matrix

Take the design matrix $\mathbf{X} \in \mathbb{R}^{n \times d}$, with one sample per row. The **mean vector** is the average of the rows, $\bar{\mathbf{x}} = \frac{1}{n}\sum_{i=1}^{n}\mathbf{x}^{(i)}$. Subtracting it from every row gives the **centred data matrix** $\mathbf{X}_c$, whose columns each have mean $0$.

The **sample covariance matrix** is

$$\mathbf{S} = \frac{1}{n-1}\mathbf{X}_c^\top\mathbf{X}_c \in \mathbb{R}^{d \times d}$$

Its entry $S_{jk} = \frac{1}{n-1}\sum_i (x^{(i)}_j - \bar{x}_j)(x^{(i)}_k - \bar{x}_k)$ measures how features $j$ and $k$ move together. The diagonal entries are the variances of the individual features. The matrix is symmetric. (This $\mathbf{S}$ is the covariance matrix, not the change-of-basis matrix $\mathbf{S}$ of the vector-spaces module; the course reuses the letter, and the context says which.) (Dividing by $n - 1$ rather than $n$ is the usual convention for samples. Which one you use rescales all variances by the same factor and changes none of the directions.)

## Variance along a direction

Pick a unit vector $\mathbf{v}$ and project every centred sample onto it. The projections are the numbers $s_i = (\mathbf{x}_c^{(i)})^\top\mathbf{v}$, stacked as $\mathbf{X}_c\mathbf{v}$. They have mean $0$, so their variance is

$$\frac{1}{n-1}\|\mathbf{X}_c\mathbf{v}\|^2 = \frac{1}{n-1}\mathbf{v}^\top\mathbf{X}_c^\top\mathbf{X}_c\mathbf{v} = \mathbf{v}^\top\mathbf{S}\mathbf{v}$$

The expression $\mathbf{v}^\top\mathbf{S}\mathbf{v}$, called a **quadratic form** in $\mathbf{v}$, multiplies $\mathbf{S}$ by $\mathbf{v}$ on both sides to give a single number. PCA asks: **for which unit $\mathbf{v}$ is it largest?**

Since $\mathbf{S}$ is symmetric it has an orthonormal eigenbasis, $\mathbf{S} = \mathbf{V}\boldsymbol{\Lambda}\mathbf{V}^\top$ with eigenvalues $\lambda_1 \ge \lambda_2 \ge \dots \ge 0$. Write any unit vector in that basis, $\mathbf{v} = c_1\mathbf{v}_1 + \dots + c_d\mathbf{v}_d$ with $\sum c_j^2 = 1$. Then

$$\mathbf{v}^\top\mathbf{S}\mathbf{v} = \sum_{j=1}^{d}\lambda_j c_j^2 \le \lambda_1\sum_{j}c_j^2 = \lambda_1$$

with equality when $\mathbf{v} = \mathbf{v}_1$. The direction of greatest variance is the top eigenvector of $\mathbf{S}$, and the variance along it is $\lambda_1$. Restricting to directions perpendicular to $\mathbf{v}_1$ and repeating, the next best is $\mathbf{v}_2$ with variance $\lambda_2$, and so on. These $\mathbf{v}_j$ are the **principal directions** (or components), and $\lambda_j$ is the variance along component $j$.

## Via the SVD

Write the thin SVD of the centred data: $\mathbf{X}_c = \mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top$. Then

$$\mathbf{S} = \frac{1}{n-1}\mathbf{V}\boldsymbol{\Sigma}^2\mathbf{V}^\top, \qquad \lambda_j = \frac{\sigma_j^2}{n-1}$$

So the columns of $\mathbf{V}$ from the SVD of $\mathbf{X}_c$ are exactly the principal directions, with no need to form $\mathbf{X}_c^\top\mathbf{X}_c$, which is how numerical libraries compute PCA. The coordinates of the data along the first $k$ directions, the **scores**, are

$$\mathbf{Z} = \mathbf{X}_c\mathbf{V}_k = \mathbf{U}_k\boldsymbol{\Sigma}_k \in \mathbb{R}^{n \times k}$$

Row $i$ of $\mathbf{Z}$ is a $k$-number summary of sample $i$. Mapping back, $\hat{\mathbf{x}}^{(i)} = \bar{\mathbf{x}} + \mathbf{V}_k\mathbf{z}^{(i)}$ is the reconstruction, and the matrix of centred reconstructions is $\mathbf{Z}\mathbf{V}_k^\top = \mathbf{U}_k\boldsymbol{\Sigma}_k\mathbf{V}_k^\top$. That is the rank-$k$ truncated SVD of $\mathbf{X}_c$, so by Eckart-Young it is the best rank-$k$ reconstruction possible, and the total squared reconstruction error is $\sum_{j>k}\sigma_j^2$.

### Worked example

Four samples with two features:

$$\mathbf{X} = \begin{bmatrix} 7 & 5 \\ 3 & 1 \\ 6 & 2 \\ 4 & 4 \end{bmatrix}, \qquad \bar{\mathbf{x}} = (5, 3), \qquad \mathbf{X}_c = \begin{bmatrix} 2 & 2 \\ -2 & -2 \\ 1 & -1 \\ -1 & 1 \end{bmatrix}$$

Then $\mathbf{X}_c^\top\mathbf{X}_c = \begin{bmatrix} 10 & 6 \\ 6 & 10 \end{bmatrix}$, so $\mathbf{S} = \frac{1}{3}\begin{bmatrix} 10 & 6 \\ 6 & 10 \end{bmatrix}$. The matrix $\begin{bmatrix} 10 & 6 \\ 6 & 10 \end{bmatrix}$ has eigenvalues $16$ and $4$ with eigenvectors $\mathbf{v}_1 = (1, 1)/\sqrt{2}$ and $\mathbf{v}_2 = (1, -1)/\sqrt{2}$. Hence $\sigma_1 = 4$, $\sigma_2 = 2$ and the variances along the principal directions are $\lambda_1 = 16/3 \approx 5.33$ and $\lambda_2 = 4/3 \approx 1.33$.

- **Explained variance ratio.** The total variance is $\lambda_1 + \lambda_2 = 20/3$, and component one carries $16/20 = 80\%$ of it.
- **Scores on component one.** $\mathbf{X}_c\mathbf{v}_1 = (4, -4, 0, 0)/\sqrt{2} = (2\sqrt{2}, -2\sqrt{2}, 0, 0)$. The first two samples lie exactly on the line through $\bar{\mathbf{x}}$ along $(1, 1)$, and the last two sit off it, on either side.
- **Reconstruction from one component.** Sample $1$ becomes $(5, 3) + 2\sqrt{2}\cdot(1, 1)/\sqrt{2} = (7, 5)$, which is exact. Sample $3$ has score $0$, so it is reconstructed as $(5, 3)$ and its error is $(1, -1)$, of squared length $2$. Samples $3$ and $4$ each contribute $2$, so the total squared error is $4 = \sigma_2^2$, as the Eckart-Young formula predicts.

## Choosing the number of components

The **explained variance ratio** of component $j$ is $\lambda_j/\sum_i\lambda_i = \sigma_j^2/\sum_i\sigma_i^2$. Keeping $k$ components retains the sum of the first $k$ ratios. Typical choices are the smallest $k$ whose cumulative ratio passes a target such as $90\%$ or $95\%$, or the point where a plot of the ratios flattens out. For a two- or three-dimensional picture, take $k = 2$ or $3$ and accept whatever share that keeps.

```check
question: 'The covariance matrix of some data has eigenvalues $6$, $3$ and $1$. What fraction of the total variance do the first two principal components explain?'
answer: "90%"
accept: ["90", "0.9", "0.90", "90 %", "90 percent", "9/10", "90.0%"]
explanation: 'The total variance is $6 + 3 + 1 = 10$, and the first two components carry $6 + 3 = 9$ of it, so the ratio is $9/10 = 90\%$.'
```

```check
question: 'The centred data matrix of $4$ samples has largest singular value $\sigma_1 = 4$. What is the variance of the data along the first principal direction, using the divisor $n - 1$?'
choices:
  - '$16/3$'
  - '$16$'
  - '$4$'
answer: 0
explanation: 'The variance along component $j$ is $\sigma_j^2/(n-1) = 16/3$. The value $16$ forgets to divide by $n - 1$ and $4$ is the singular value itself, not a variance.'
```

## Whitening

The scores have variance $\lambda_j$ along component $j$, so they are uncorrelated but on different scales. Dividing each score column by $\sqrt{\lambda_j}$ produces **whitened** data with variance $1$ in every direction and zero correlation between them:

$$\mathbf{Z}_{\text{white}} = \mathbf{X}_c\mathbf{V}\boldsymbol{\Lambda}^{-1/2}$$

In the worked example the score columns have variances $16/3$ and $4/3$, and dividing by $\sqrt{16/3}$ and $\sqrt{4/3}$ makes both equal to $1$. Whitening is used as preprocessing for methods that expect uncorrelated inputs. Like the pseudoinverse, it divides by small numbers: a component with tiny variance is mostly noise, and rescaling it up inflates that noise, so small components are usually dropped or $\lambda_j$ is regularised.

## Limits

- **Centre first.** Without subtracting the mean, when the mean is large relative to the spread the first component mostly points at the mean itself and not at the spread.
- **Scale matters.** Variance depends on units. A feature measured in millimetres has a variance a million times that of the same quantity in metres, and it will dominate the first component. Standardise features to unit variance first when their units differ.
- **Linear only.** PCA finds flat subspaces. Data on a curve, such as a spiral, may need many components to describe a one-dimensional structure.
- **Variance is not relevance.** The high-variance directions need not be the ones that predict your target, and a low-variance direction can matter a lot.
- **Signs and ties.** Each $\mathbf{v}_j$ is defined only up to sign, and equal eigenvalues leave the directions undetermined, so compare components by span, not by sign.

```check
question: 'A dataset has one feature measured in grams, whose values vary by about $10^5$ from sample to sample, and another measured in kilograms, whose values vary by about $10^2$. Both describe equally important quantities. If PCA is run on the raw data, what is likely to happen?'
choices:
  - 'The first component points almost entirely along the gram feature, because its variance is far larger'
  - 'The two features contribute equally, since PCA is unit-free'
  - 'PCA fails with an error'
  - 'The first component points along the kilogram feature, because its numbers are smaller'
answer: 0
explanation: 'PCA ranks directions by variance, and variance depends on the spread, not on the size of the numbers: a feature that varies by about $10^5$ has a variance around $10^{10}$, against about $10^4$ for one that varies by about $10^2$. Standardising both features first removes the effect of the units.'
```

```check
question: 'What must you do to the data matrix before running PCA through the SVD?'
choices:
  - 'Subtract the mean of each feature (column) from that column'
  - 'Sort the rows by their length'
  - 'Square every entry'
  - 'Divide every row by its sum'
answer: 0
explanation: 'PCA measures spread around the mean, which needs columns with mean zero. Without centring, the SVD would also capture the offset of the data from the origin.'
```

```python
import numpy as np

def pca(X, k):
    Xc = X - X.mean(axis=0)
    U, s, Vt = np.linalg.svd(Xc, full_matrices=False)
    Z = Xc @ Vt[:k].T                  # scores, shape (n, k)
    ratio = s**2 / np.sum(s**2)        # explained variance ratios
    return Z, Vt[:k], ratio

X = np.array([[7, 5], [3, 1], [6, 2], [4, 4]], dtype=float)
Z, components, ratio = pca(X, 1)
print(ratio)                           # [0.8 0.2]
```

## Summary

- Centre the data, form $\mathbf{S} = \frac{1}{n-1}\mathbf{X}_c^\top\mathbf{X}_c$. The variance along a unit direction $\mathbf{v}$ is $\mathbf{v}^\top\mathbf{S}\mathbf{v}$, maximised by the top eigenvector of $\mathbf{S}$.
- With the SVD $\mathbf{X}_c = \mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top$, the principal directions are the columns of $\mathbf{V}$, the variances are $\sigma_j^2/(n-1)$ and the scores are $\mathbf{Z} = \mathbf{X}_c\mathbf{V}_k$.
- The explained variance ratio $\sigma_j^2/\sum_i\sigma_i^2$ guides the choice of $k$. The reconstruction error is $\sum_{j>k}\sigma_j^2$.
- Whitening rescales scores to unit variance. PCA assumes centring and comparable scales, finds only linear structure, and ranks directions by variance, not usefulness.
