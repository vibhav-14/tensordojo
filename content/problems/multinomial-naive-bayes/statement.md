Train a multinomial naive Bayes classifier from document word counts and return its normalised log-posteriors for new documents. Additive smoothing gives every vocabulary word a positive probability in each observed class.

## Formula

For class $y$, let $p(y)$ be the fraction of training documents with label $y$. Let $N_{yj}$ be the pooled count of vocabulary word $j$ across documents with label $y$, let $V$ be the vocabulary size, and let $\alpha$ be the smoothing amount. The conditional token probability is

$$
\theta_{yj}
=\frac{N_{yj}+\alpha}{\sum_{r=1}^V N_{yr}+V\alpha}.
$$

For a query with word counts $x_j$, compute the score $s_y=\log p(y)+\sum_{j=1}^V x_j\log\theta_{yj}$ using natural logarithms. Return the log-posterior $s_y-\log\bigl(\sum_c e^{s_c}\bigr)$, where $c$ runs over all observed classes. Use a stable log-sum-exp calculation by subtracting the largest class score before exponentiating.

## Input

- `train_counts` contains a nonnegative integer count vector per training document.
- `train_labels` contains one integer class label per training row.
- `queries` contains the integer count vectors to score, with the same vocabulary columns as the training rows.
- `alpha` is positive and smooths the class token probabilities. The document-frequency priors use their observed values.

## Output

Return a matrix as a list of rows, in query order. Columns correspond to sorted distinct training labels in increasing order. Each row contains the natural logs of the posterior probabilities. An empty query list gives `[]`. An all-zero query has the class priors as its posterior. If training has one observed class, every query row contains a single zero.

## Examples

```text
train_counts = [[2, 1, 0], [1, 0, 0], [1, 0, 0], [0, 1, 1], [0, 1, 2]]
train_labels = [0, 0, 0, 1, 1]
queries = [[2, 0, 1]]
alpha = 1.0
output ≈ [[-0.1013524943, -2.3393990661]]
```

The priors are $3/5$ and $2/5$. The smoothed token distributions are $(5/8,2/8,1/8)$ and $(1/8,3/8,4/8)$. The query sees two occurrences of the first word and one of the third. After normalising, the probabilities are $75/83$ and $8/83$. Take their natural logs to obtain the output.

```text
train_counts = [[12, 0], [1, 4], [2, 3]]
train_labels = [5, 2, 2]
queries = [[0, 0]]
alpha = 2.0
output ≈ [[-0.4054651081, -1.0986122887]]
```

Class 2 comes before class 5 in the output. The query has no tokens, so its class probabilities are the document priors $2/3$ and $1/3$.

## Constraints

- There are 1 to 500 training rows, 0 to 100 queries, and 1 to 200 vocabulary columns.
- All documents use that same number of columns. Each count is an integer in `[0, 1000000]`. A class may have zero token counts across all of its documents.
- There is one label per training row. Each class label is an integer in `[-1000000, 1000000]`.
- `1e-6 <= alpha <= 1000`. The judge compares outputs with relative tolerance `1e-6` and absolute tolerance `1e-8`.
