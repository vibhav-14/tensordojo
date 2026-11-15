Mean squared error (MSE) is the standard loss for regression. It averages the squared gap between each prediction and its target, so large mistakes cost far more than small ones and errors of opposite sign cannot cancel out.

Implement `mean_squared_error(y_true, y_pred)`.

## Formula

For $N$ paired values (all elements, whatever the array shape):

$$\text{MSE} = \frac{1}{N} \sum_{k=1}^{N} \left(y_k - \hat{y}_k\right)^2$$

## Input

- `y_true`: the targets, a 1-D or 2-D list of numbers.
- `y_pred`: the predictions, a list with exactly the same shape as `y_true`.

## Output

- A single float: the mean of the squared differences over every element.

## Examples

**Example 1**

```
Input:  y_true = [1.0, 2.0, 3.0], y_pred = [1.5, 2.0, 2.0]
Output: 0.4166666667
```

The squared errors are $0.25$, $0$ and $1$; their mean is $1.25 / 3$.

**Example 2**

```
Input:  y_true = [[1.0, 2.0], [3.0, 4.0]], y_pred = [[2.0, 2.0], [3.0, 0.0]]
Output: 4.25
```

The squared errors are $1, 0, 0, 16$. For 2-D inputs the mean is taken over all $N = 4$ elements.

## Constraints

- `y_true` and `y_pred` have the same shape and at least one element.
- Values can be large (around $10^6$); squaring them is still well within float range.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.
