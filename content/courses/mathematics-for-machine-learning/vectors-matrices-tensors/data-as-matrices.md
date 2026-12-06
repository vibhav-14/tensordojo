---
slug: data-as-matrices
title: "Datasets, batches and images as arrays"
summary: "Represent tabular data, labels, mini-batches, images and token sequences as matrices and tensors with one axis convention, then compute per-feature statistics and simple feature scaling."
estimated_minutes: 20
prerequisites: [broadcasting]
problems: [min-max-normalize]
notation: [design-matrix, label-vector, sample-superscript, sample-feature-entry]
---

Every model starts from the same step: turning the world into arrays. Get the axis convention right once and the shapes in the rest of your code stop being a puzzle. This lesson fixes the convention used throughout the course and applies the earlier tools to it.

## The design matrix

Suppose you measured $d$ features for each of $n$ examples. Collect them in the **design matrix**

$$\mathbf{X} \in \mathbb{R}^{n \times d}$$

with **one sample per row** and **one feature per column**. Row $i$ is the feature vector of example $i$, that is, $(\mathbf{x}^{(i)})^\top$; column $j$ holds feature $j$ across all examples. Because the superscript is used for the example and the subscript for the feature, we write $\mathbf{x}^{(i)} \in \mathbb{R}^d$ for the $i$-th sample (as a column vector) and $x_j^{(i)}$ for its $j$-th feature, which is the entry $X_{ij}$. The brackets keep the sample number from looking like a power. Elsewhere a plain subscript such as $x_i$ names the components of one vector; here the bold letter with a bracketed superscript always names a whole sample.

The targets form a **label vector** $\mathbf{y} \in \mathbb{R}^n$ with $y_i$ the label of sample $i$. The pair $(\mathbf{X}, \mathbf{y})$ is the whole supervised data set, and a linear model predicts all $n$ examples at once with one matrix-vector product, $\hat{\mathbf{y}} = \mathbf{X}\mathbf{w} + b$: the matrix has shape $(n, d)$, the weights $(d)$, and the result $(n)$.

### Worked example

Four houses, with area in square metres, number of rooms and age in years:

$$\mathbf{X} = \begin{bmatrix} 50 & 2 & 30 \\ 80 & 3 & 10 \\ 120 & 4 & 5 \\ 70 & 2 & 20 \end{bmatrix}, \quad n = 4,\ d = 3$$

Here $\mathbf{x}^{(2)} = (80, 3, 10)$ and $x_3^{(4)} = 20$. A reduction along axis $0$ summarises each feature over all samples. The column means are

$$\bar{x}_1 = \tfrac{50 + 80 + 120 + 70}{4} = 80, \quad \bar{x}_2 = \tfrac{2 + 3 + 4 + 2}{4} = 2.75, \quad \bar{x}_3 = \tfrac{30 + 10 + 5 + 20}{4} = 16.25$$

so the feature means form the vector $(80, 2.75, 16.25)$ of shape $(3)$, which broadcasts back over the matrix.

```check
question: 'A table has $500$ houses and $4$ features per house. What is the shape of the design matrix $\mathbf{X}$ in this course''s convention?'
choices:
  - '$(4, 500)$'
  - '$(500, 4)$'
  - '$(500)$'
  - '$(500, 4, 1)$'
answer: 1
explanation: 'Rows are samples and columns are features, so the shape is $(n, d) = (500, 4)$. The shape $(4, 500)$ is the transposed convention used by some texts, but not here.'
```

## Scaling features

Features on different scales cause trouble. Area in the example runs from $50$ to $120$ while rooms run from $2$ to $4$, and a distance or a gradient step is dominated by the larger numbers. The cure uses per-column statistics and broadcasting.

**Min-max scaling** maps each column linearly onto $[0, 1]$:

$$X'_{ij} = \frac{X_{ij} - \min_j}{\max_j - \min_j}$$

For the rooms column the minimum is $2$ and the maximum is $4$, so the values $(2, 3, 4, 2)$ become $(0, 0.5, 1, 0)$. For area the range is $70$, so $50 \mapsto 0$, $80 \mapsto 30/70 \approx 0.43$, $120 \mapsto 1$ and $70 \mapsto 20/70 \approx 0.29$. A constant column has range $0$, and dividing by it fails, so implementations map it to $0$, as the practice problem does.

**Standardisation**, previewed here and developed in the statistics module, subtracts the column mean and divides by the column standard deviation $s_j$:

$$z_{ij} = \frac{x_{ij} - \bar{x}_j}{s_j}$$

For the area column the deviations from the mean $80$ are $-30, 0, 40, -10$. Their squares sum to $900 + 0 + 1600 + 100 = 2600$, so the standard deviation (dividing by $n = 4$) is $\sqrt{650} \approx 25.5$, and the $120$ m$^2$ house gets $z \approx 40 / 25.5 \approx 1.57$. After standardising, each column has mean $0$ and spread $1$.

A practical rule: compute the minima, means and so on from the **training** rows only, then apply the same numbers to validation and test data. Computing them on the whole table leaks information about the test set into training.

```check
question: 'What is the mean of the rooms column $(2, 3, 4, 2)$?'
answer: "2.75"
accept: ["2.750", "11/4"]
explanation: 'Add the values, $2 + 3 + 4 + 2 = 11$, and divide by the number of samples, $4$: $11/4 = 2.75$. In NumPy this is `X.mean(axis=0)[1]`.'
```

## Categorical labels and one-hot encoding

A class label such as "cat", "dog" or "bird" is stored as an integer index, say $2, 0, 1$. To give a model a vector instead of a number, use a **one-hot** encoding: a vector of zeros with a single $1$ at the class index. With three classes and labels $(2, 0, 1)$ the one-hot matrix, one row per sample, is

$$\begin{bmatrix} 0 & 0 & 1 \\ 1 & 0 & 0 \\ 0 & 1 & 0 \end{bmatrix}$$

Row $i$ has its $1$ in column $y_i$ (counting columns from $0$). The outputs of a classifier after softmax have the same shape, one probability per class, so the matrix and the predictions can be compared row by row, which is what cross-entropy does.

## Mini-batches

Training rarely uses all $n$ rows at once. A **mini-batch** is a subset of $B$ rows, so a batch of the design matrix has shape $(B, d)$ and a model sees the same layout whatever $B$ is. With $n = 1000$ examples and $B = 32$ there are $31$ full batches and a last batch of $1000 - 31 \cdot 32 = 8$ rows. The first axis is always the batch axis, and everything the model does acts on the axes after it.

## Images

A greyscale image is a matrix of intensities, height by width. A colour image adds a **channel** axis (red, green, blue), giving $(H, W, C)$, so a $224 \times 224$ colour image has $224 \cdot 224 \cdot 3 = 150{,}528$ numbers. A batch of $32$ of them has shape $(32, 224, 224, 3)$ in channels-last layout or $(32, 3, 224, 224)$ in channels-first. Flattening one image into a feature vector, as in the first layers of a simple classifier, is a reshape to $(H \cdot W \cdot C)$, and it throws away which pixels were neighbours.

## Sequences of tokens

Text is first cut into tokens, and each token is replaced by an integer id from a vocabulary of size $V$. A batch of $B$ sequences of length $T$ is then an **index array** of shape $(B, T)$ holding integers, not real numbers:

$$\begin{bmatrix} 5 & 2 & 9 \\ 7 & 7 & 1 \end{bmatrix}, \quad B = 2,\ T = 3$$

An **embedding table** $\mathbf{E} \in \mathbb{R}^{V \times D}$ has one row per token. Looking up the rows for the ids replaces every integer with its $D$-dimensional vector and turns the $(B, T)$ array into a real tensor of shape $(B, T, D)$, the shape the earlier lesson used for sequence models. Sequences in a batch must have the same length, so shorter ones are padded with a reserved id and the padding is masked out later.

```check
question: 'A batch of token ids has shape $(2, 3)$ and an embedding table has shape $(V, 4)$. What is the shape after looking up each id''s row?'
choices:
  - '$(2, 3)$'
  - '$(2, 4)$'
  - '$(2, 3, 4)$'
  - '$(V, 2, 3)$'
answer: 2
explanation: 'Every one of the $2 \cdot 3$ ids is replaced by a row of length $4$, so a new axis of that length is added at the end: $(2, 3, 4)$.'
```

```python
import numpy as np

X = np.array([[50, 2, 30], [80, 3, 10], [120, 4, 5], [70, 2, 20]], dtype=float)
print(X.mean(axis=0))                                          # [80.   2.75 16.25]
print((X[:, 1] - X[:, 1].min()) / np.ptp(X[:, 1]))             # [0.  0.5 1.  0. ]

labels = np.array([2, 0, 1])
print(np.eye(3)[labels])                                       # one-hot rows
```
