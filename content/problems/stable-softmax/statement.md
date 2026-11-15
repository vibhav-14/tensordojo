Softmax turns a vector of arbitrary real scores (logits) into a probability distribution: every output is positive and the outputs sum to $1$. It is the last layer of almost every multi-class classifier.

The textbook formula exponentiates the logits directly, which overflows as soon as a logit is larger than about $709$. Implement `stable_softmax(logits)` so that it returns correct probabilities for any finite logits, applied along the last axis.

## Formula

For a vector $z$ of length $K$:

$$\operatorname{softmax}(z)_i = \frac{e^{z_i}}{\sum_{k=1}^{K} e^{z_k}}$$

Softmax does not change when the same constant $c$ is subtracted from every logit:

$$\frac{e^{z_i - c}}{\sum_k e^{z_k - c}} = \frac{e^{-c}\, e^{z_i}}{e^{-c} \sum_k e^{z_k}} = \operatorname{softmax}(z)_i$$

Choosing $c = \max_k z_k$ makes every exponent $\le 0$.

## Input

- `logits`: a 1-D list of $K$ numbers, or a 2-D list where each row is a separate vector of $K$ numbers.

## Output

- An array with the same shape as `logits`. For 1-D input, the softmax of the vector. For 2-D input, the softmax of each row independently (along the last axis).

## Examples

**Example 1**

```
Input:  logits = [1.0, 2.0, 3.0]
Output: [0.0900305732, 0.2447284711, 0.6652409558]
```

**Example 2**

```
Input:  logits = [[1.0, 0.0], [0.0, 3.0]]
Output: [[0.7310585786, 0.2689414214], [0.0474258732, 0.9525741268]]
```

Each row sums to $1$ on its own.

## Constraints

- Every vector has at least one element; a single logit always gets probability $1$.
- Logits can be as large as $\pm 1000$. Both `exp(1000)` (overflow) and a sum of values that all underflow to zero (giving $0/0$) must be avoided.
- Normalize along the last axis only, never over the whole matrix or down the columns.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.
