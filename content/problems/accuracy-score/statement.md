Accuracy is the simplest classification metric: the share of samples whose predicted label is exactly the true label. It works for any number of classes and for any kind of label, as long as labels can be compared for equality.

Implement `accuracy_score(y_true, y_pred)`.

## Formula

For $N$ samples:

$$\text{accuracy} = \frac{1}{N} \sum_{k=1}^{N} \mathbb{1}\left[y_k = \hat{y}_k\right]$$

where $\mathbb{1}[\cdot]$ is $1$ when the condition holds and $0$ otherwise.

## Input

- `y_true`: the true labels, a 1-D list of integers or of strings.
- `y_pred`: the predicted labels, a 1-D list of the same length and label type.

## Output

- A float in $[0, 1]$: the fraction of positions $k$ where `y_pred[k] == y_true[k]`.

## Examples

**Example 1**

```
Input:  y_true = [0, 1, 2, 1], y_pred = [0, 2, 2, 1]
Output: 0.75
```

Positions 0, 2 and 3 match; position 1 does not. That is $3$ out of $4$.

**Example 2**

```
Input:  y_true = ["cat", "dog", "bird"], y_pred = ["cat", "cat", "bird"]
Output: 0.6666666667
```

## Constraints

- $N \ge 1$, and both lists have the same length.
- Labels are compared position by position. Having the same set of labels in a different order does not count as correct.
- Return a float, not a count. Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.
