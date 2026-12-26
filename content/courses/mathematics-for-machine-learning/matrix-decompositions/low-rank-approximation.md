---
slug: low-rank-approximation
title: "Low-rank approximation"
summary: "Truncate the SVD to get the best rank-k approximation of a matrix, measure the error from the discarded singular values, and see how low rank compresses data and weight updates."
estimated_minutes: 20
prerequisites: [computing-the-svd, special-matrices-and-trace]
labs: [svd-stretch]
notation: [truncated-svd, eckart-young-error, svd-outer-product-sum, frobenius-norm, outer-product, rank]
---

The SVD writes a matrix as a sum of rank-one pieces, $\mathbf{A} = \sum_i \sigma_i\mathbf{u}_i\mathbf{v}_i^\top$, ordered from the largest stretch to the smallest. If the later terms are tiny, dropping them changes the matrix very little and saves a great deal of storage. This lesson makes that precise: which approximation is best, how large its error is, and how it is used.

## Truncation

Keep only the first $k$ terms:

$$\mathbf{A}_k = \sum_{i=1}^{k}\sigma_i\mathbf{u}_i\mathbf{v}_i^\top = \mathbf{U}_k\boldsymbol{\Sigma}_k\mathbf{V}_k^\top$$

where $\mathbf{U}_k$ and $\mathbf{V}_k$ hold the first $k$ columns of $\mathbf{U}$ and $\mathbf{V}$, and $\boldsymbol{\Sigma}_k$ is the $k \times k$ block of the largest singular values. This **truncated SVD** has rank at most $k$, since it is a sum of $k$ rank-one matrices.

**Eckart-Young-Mirsky theorem.** Among all matrices of rank at most $k$, $\mathbf{A}_k$ is the closest to $\mathbf{A}$. It is closest in the Frobenius norm and also in the spectral norm (the largest stretch factor of the difference, treated properly later in this module). A full proof takes a page, so we use the result and compute its consequences.

Because $\mathbf{A} - \mathbf{A}_k = \sum_{i > k}\sigma_i\mathbf{u}_i\mathbf{v}_i^\top$ is itself written in SVD form, its singular values are $\sigma_{k+1}, \sigma_{k+2}, \dots$. Two facts follow:

- The Frobenius norm satisfies $\|\mathbf{M}\|_F^2 = \operatorname{tr}(\mathbf{M}^\top\mathbf{M})$, and for $\mathbf{M} = \mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top$ this equals $\operatorname{tr}(\mathbf{V}\boldsymbol{\Sigma}^\top\boldsymbol{\Sigma}\mathbf{V}^\top) = \sum_i\sigma_i^2$ (the trace is unchanged when you move $\mathbf{V}^\top$ to the front, and $\mathbf{V}^\top\mathbf{V} = \mathbf{I}$). Hence

$$\|\mathbf{A} - \mathbf{A}_k\|_F^2 = \sum_{i > k}\sigma_i^2$$

- The largest stretch of the remainder is its largest singular value: $\|\mathbf{A} - \mathbf{A}_k\|_2 = \sigma_{k+1}$.

So the error is read straight off the singular values you dropped. No other rank-$k$ matrix can do better in either measure.

### Worked example

Take again

$$\mathbf{A} = \begin{bmatrix} 5 & 0 \\ 3 & 4 \end{bmatrix}, \qquad \sigma_1 = 2\sqrt{10},\quad \sigma_2 = \sqrt{10}, \quad \mathbf{u}_1 = \tfrac{1}{\sqrt{2}}(1, 1), \quad \mathbf{v}_1 = \tfrac{1}{\sqrt{5}}(2, 1)$$

The best rank-one approximation is

$$\mathbf{A}_1 = \sigma_1\mathbf{u}_1\mathbf{v}_1^\top = \frac{2\sqrt{10}}{\sqrt{2}\sqrt{5}}\begin{bmatrix} 1 \\ 1 \end{bmatrix}\begin{bmatrix} 2 & 1 \end{bmatrix} = 2\begin{bmatrix} 2 & 1 \\ 2 & 1 \end{bmatrix} = \begin{bmatrix} 4 & 2 \\ 4 & 2 \end{bmatrix}$$

since $\sqrt{10}/(\sqrt{2}\sqrt{5}) = 1$. The error matrix is

$$\mathbf{A} - \mathbf{A}_1 = \begin{bmatrix} 1 & -2 \\ -1 & 2 \end{bmatrix}$$

Its squared Frobenius norm is $1 + 4 + 1 + 4 = 10 = \sigma_2^2$, as the formula says. The error matrix is the rank-one matrix $(1, -1)^\top(1, -2)$, whose only stretch factor is $\sqrt{2}\sqrt{5} = \sqrt{10} = \sigma_2$, matching the spectral-norm formula.

The total squared size of $\mathbf{A}$ is $\|\mathbf{A}\|_F^2 = 25 + 9 + 16 = 50 = \sigma_1^2 + \sigma_2^2$. So the single term captured $40/50 = 80\%$ of the squared size and the error holds the other $20\%$.

## Energy and choosing $k$

The quantity $\sigma_i^2$ is the share of the squared Frobenius size carried by component $i$, often called its **energy**. The fraction kept by the first $k$ terms is

$$\frac{\sum_{i \le k}\sigma_i^2}{\sum_i \sigma_i^2}$$

For singular values $(10, 5, 2, 1)$ the squares are $100, 25, 4, 1$, with total $130$. One term keeps $100/130 \approx 77\%$, two terms keep $125/130 \approx 96\%$, three keep $129/130 \approx 99\%$. A common recipe is to plot the singular values (a *scree plot*) and pick the smallest $k$ that keeps a chosen share of the energy, or to stop where the values have visibly flattened out. What counts as "enough" depends on the task, not on the mathematics.

```check
question: 'A matrix has singular values $5, 3, 2, 1$. What is $\|\mathbf{A} - \mathbf{A}_2\|_F^2$, the squared Frobenius error of its best rank-$2$ approximation?'
answer: "5"
accept: ["5.0"]
explanation: 'The discarded singular values are $\sigma_3 = 2$ and $\sigma_4 = 1$, so the squared error is $2^2 + 1^2 = 5$. The spectral-norm error would be just $\sigma_3 = 2$.'
```

## Compression: counting numbers

An $m \times n$ matrix stores $mn$ numbers. The rank-$k$ factors $\mathbf{U}_k$ ($m \times k$), $\boldsymbol{\Sigma}_k$ ($k$ numbers) and $\mathbf{V}_k$ ($n \times k$) store $k(m + n + 1)$. Often $\boldsymbol{\Sigma}_k$ is folded into one of the other factors, giving about $k(m + n)$.

A grayscale image of $200 \times 300$ pixels is a matrix with $60{,}000$ entries. At $k = 20$ the factors hold $20 \cdot 501 = 10{,}020$ numbers, about $17\%$ of the original. Compression pays off only while $k(m + n + 1) < mn$, which here means $k \le 119$. Natural images tend to have singular values that fall quickly, so a modest $k$ often gives a recognisable picture, although sharp edges and fine texture need larger $k$.

Pick **Compress a picture** in the lab and raise $k$. One term already holds about $84\%$ of the energy of this $16 \times 16$ picture, yet the face only becomes readable once the smaller terms arrive: energy is not the same as what you can see. The factors hold $33k$ numbers against $256$ pixels, so they save space only up to $k = 7$. Under **Turn, stretch, turn**, choose **Only σ₁ (rank 1)** to see half of the worked example above: the closest rank-one matrix flattens the ellipse onto its longer axis, at a distance of $\sigma_2$.

```lab
key: svd-stretch
```

The same count explains why low rank makes models cheaper. A dense layer from $\mathbb{R}^{512}$ to $\mathbb{R}^{512}$ has $262{,}144$ weights. Factoring it through a width of $32$ uses $2 \cdot 512 \cdot 32 = 32{,}768$, one eighth as many, at the price of restricting the layer to rank at most $32$.

```check
question: 'A $1000 \times 500$ matrix is approximated by $\mathbf{U}_k\mathbf{V}_k^\top$ with $k = 10$, where $\mathbf{U}_k$ is $1000 \times 10$ and $\mathbf{V}_k$ is $500 \times 10$ (the singular values are folded in). How many numbers are stored?'
choices:
  - '$15{,}000$'
  - '$10{,}000$'
  - '$500{,}000$'
  - '$1{,}500$'
answer: 0
explanation: 'The two factors hold $1000 \cdot 10 + 500 \cdot 10 = 10{,}000 + 5{,}000 = 15{,}000$ numbers, against $500{,}000$ for the full matrix. The value $10{,}000$ forgets $\mathbf{V}_k$.'
```

## Denoising

Suppose the data are a low-rank signal plus noise that is spread out in all directions. The signal produces a few large singular values; the noise adds many small ones. Truncating at $k$ keeps the signal's directions and discards most of the noise, and Eckart-Young guarantees that among rank-$k$ matrices the truncation stays closest to the noisy data. Whether this *helps* depends on the assumption: if the signal itself is not close to low rank, truncation removes real content too. In practice $k$ is chosen where the singular values drop off.

## Low rank in machine learning

- **Parameter-efficient fine-tuning.** Instead of changing every weight of a large matrix $\mathbf{W} \in \mathbb{R}^{d \times d}$, methods in the LoRA family train an update $\Delta\mathbf{W} = \mathbf{B}\mathbf{A}$ with $\mathbf{B} \in \mathbb{R}^{d \times r}$ and $\mathbf{A} \in \mathbb{R}^{r \times d}$ for a small $r$. For $d = 4096$ and $r = 8$ that is $2 \cdot 4096 \cdot 8 = 65{,}536$ trainable numbers instead of $4096^2 = 16{,}777{,}216$, about $0.4\%$. Note what is and is not being claimed: training directly constrains the update to rank at most $r$, with no SVD computed. That such constrained updates often suffice is an empirical finding, not a theorem.
- **Matrix factorisation for recommendation.** A ratings matrix of users by items is approximated by the product of a users-by-$k$ matrix and a $k$-by-items matrix, so each user and item gets a short vector of $k$ numbers.
- **Embedding compression.** A large embedding table can be replaced by a thin table followed by a small projection, the same count as above.
- **Spotting redundancy.** A weight matrix or a matrix of features whose singular values fall off fast is carrying fewer independent directions than its size suggests.

```python
import numpy as np

def rank_k_approx(A, k):
    U, s, Vt = np.linalg.svd(A, full_matrices=False)
    return (U[:, :k] * s[:k]) @ Vt[:k]

A = np.array([[5.0, 0.0], [3.0, 4.0]])
A1 = rank_k_approx(A, 1)                  # [[4. 2.] [4. 2.]]
print(np.linalg.norm(A - A1) ** 2)        # 10.0 (up to rounding), the squared sigma_2
```

```check
question: 'Which statement describes the Eckart-Young-Mirsky theorem?'
choices:
  - 'Deleting any $k$ columns of $\mathbf{A}$ leaves the best rank-$(n - k)$ matrix'
  - 'Among all matrices of rank at most $k$, the truncated SVD $\mathbf{A}_k$ is closest to $\mathbf{A}$ in the Frobenius and spectral norms'
  - 'The truncated SVD $\mathbf{A}_k$ always has exactly rank $k$ and zero error'
  - 'The best rank-$k$ approximation is found by keeping the $k$ largest entries of $\mathbf{A}$'
answer: 1
explanation: 'The theorem says the truncated SVD is optimal among rank-at-most-$k$ matrices, in both norms. Dropping columns or keeping the largest entries does not preserve the matrix well in general, and the error is zero only when $k$ reaches the rank of $\mathbf{A}$.'
```

## Summary

- $\mathbf{A}_k = \sum_{i \le k}\sigma_i\mathbf{u}_i\mathbf{v}_i^\top$ is the best rank-$k$ approximation of $\mathbf{A}$, in the Frobenius norm and in the spectral norm.
- The errors are $\|\mathbf{A} - \mathbf{A}_k\|_F^2 = \sum_{i > k}\sigma_i^2$ and $\|\mathbf{A} - \mathbf{A}_k\|_2 = \sigma_{k+1}$.
- The share $\sum_{i \le k}\sigma_i^2 / \sum_i\sigma_i^2$ measures the energy kept, and guides the choice of $k$.
- Storing the factors takes about $k(m + n)$ numbers instead of $mn$. Low rank underlies compression, denoising and parameter-efficient fine-tuning.
