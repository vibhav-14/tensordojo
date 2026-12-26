A reader has room for just the first few results of a document search. Each candidate has a known usefulness grade. Measure how well the ranking puts high grades near the top, compared with the best ordering of the same candidates.

## Formula

1. Use one-based ranks. Let $g_j$ be the grade at rank $j$ and let $m$ be the smaller of `k` and the number of candidates. The discounted cumulative gain of the displayed results is

$$
\operatorname{DCG}@k=\sum_{j=1}^{m}\frac{2^{g_j}-1}{\log_2(j+1)}.
$$

2. Compute the ideal gain by sorting **all** grades in descending order and applying the same formula at the same cutoff. Equal grades belong to separate candidates. Keep zero grades in their original positions when computing the actual gain.
3. The normalised score $\operatorname{NDCG}@k$ is actual gain divided by ideal gain. Return `0.0` when the ideal gain is zero, including an empty ranking or a zero cutoff.

## Input

- `grades` — Relevance grades for every candidate in predicted order, first rank first.
- `k` — Maximum number of positions scored.

## Output

The normalised discounted cumulative gain at the cutoff, or zero if the ideal gain is zero.

## Examples

```text
grades = [2, 0, 1, 3]
k = 3
Output: 0.3726262671130988
```

The visible grades give $3+0+1/2=3.5$. The ideal prefix is `[3, 2, 1]`, giving $7+3/\log_2(3)+1/2$. The last candidate in the input affects the denominator.

```text
grades = [0, 0]
k = 2
Output: 0.0
```

No ordering earns any gain.

## Constraints

- From 0 to 10,000 grades, each an integer from 0 to 5.
- `k` is an integer from 0 to 10,000 and may exceed the ranking length.
- Numeric answers use relative tolerance `1e-6` and absolute tolerance `1e-8`.
