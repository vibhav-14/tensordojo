Linear regression predicts $\hat{y} = Xw + b$ and is trained by minimizing the mean squared error. Gradient descent does that by repeatedly moving the parameters a small step against the gradient of the loss.

Implement `linear_regression_gd_step(X, y, w, b, lr)`, which performs exactly one gradient descent step and returns the updated parameters.

## Formula

With $n$ samples, the loss is

$$L(w, b) = \frac{1}{n} \sum_{i=1}^{n} \left(x_i^\top w + b - y_i\right)^2$$

Let $r = Xw + b - y$ be the vector of residuals. The gradients are

$$\nabla_w L = \frac{2}{n} X^\top r, \qquad \frac{\partial L}{\partial b} = \frac{2}{n} \sum_{i=1}^{n} r_i$$

and the update, computed from the current $w$ and $b$ for both parameters, is

$$w_{\text{new}} = w - \eta\, \nabla_w L, \qquad b_{\text{new}} = b - \eta\, \frac{\partial L}{\partial b}$$

where $\eta$ is the learning rate `lr`.

## Input

- `X`: an $n \times d$ list of features.
- `y`: a list of $n$ targets.
- `w`: a list of $d$ current weights.
- `b`: the current bias, a float.
- `lr`: the learning rate $\eta \ge 0$.

## Output

- A two-item list `[new_w, new_b]`: `new_w` is a list of $d$ floats and `new_b` is a float.

## Examples

**Example 1**

```
Input:  X = [[1.0], [2.0], [3.0]], y = [2.0, 4.0, 6.0], w = [0.0], b = 0.0, lr = 0.1
Output: [[1.8666666667], 0.8]
```

The residuals are $r = [-2, -4, -6]$. Then $\nabla_w L = \frac{2}{3}(1 \cdot -2 + 2 \cdot -4 + 3 \cdot -6) = -\frac{56}{3}$ and $\partial L / \partial b = \frac{2}{3}(-12) = -8$. So $w_{\text{new}} = 0.1 \cdot \frac{56}{3} \approx 1.8667$ and $b_{\text{new}} = 0.8$.

**Example 2**

```
Input:  X = [[1.0, 2.0], [3.0, 4.0]], y = [5.0, 11.0], w = [0.5, -0.5], b = 1.0, lr = 0.01
Output: [[0.86, 0.01], 1.15]
```

The predictions are $[0.5, 0.5]$, so $r = [-4.5, -10.5]$, $\nabla_w L = [-36, -51]$ and $\partial L / \partial b = -15$.

## Constraints

- $n, d \ge 1$. A single sample or a single feature is valid.
- Use the $\frac{2}{n}$ scaling shown above (no $\frac{1}{2}$ factor in the loss), and include the bias in every prediction.
- Compute both gradients before updating either parameter.
- If the residuals are all zero, or `lr` is $0$, the parameters come back unchanged.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.
