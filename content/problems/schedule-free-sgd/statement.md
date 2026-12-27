Training usually needs a learning-rate schedule, and many schedules, such as cosine decay, need to know in advance when training will stop. Researchers at Meta showed that averaging the weights in the right way gives the benefit of a schedule without choosing a stopping time. Their optimiser works with two sets of weights: one for computing gradients and one for evaluating the model.

Given the gradient of every step, run the optimiser and return both sets.

## Formula

There are three sets of numbers, each as long as `weights`:

- $\mathbf{y}$ holds the weights used for computing gradients.
- $\mathbf{z}$ is where plain gradient descent would be after the same gradients.
- $\mathbf{x}$, the weights for evaluation, is a weighted average of the values $\mathbf{z}$ takes. Step $t$ has the share $c_t$ in the average so far.

Only $\mathbf{y}$ and $\mathbf{z}$ are stored, because $\mathbf{x}$ can be worked out from them.

Start with $\mathbf{y} = \mathbf{z} = $ `weights`. Let $\eta$ be `lr`, $\beta$ be `momentum` and $T$ be `warmup_steps`. For step $t = 1, 2, \dots$ with gradient $\mathbf{g}_t$:

$$\eta_t = \eta \cdot \min(1, t / T) \quad (\eta_t = \eta \text{ when } T = 0)$$

$$c_t = \frac{\eta_t^2}{\eta_1^2 + \eta_2^2 + \dots + \eta_t^2}$$

$$\mathbf{y} \leftarrow (1 - c_t)\,\mathbf{y} + c_t\,\mathbf{z} + \eta_t\,\bigl(\beta(1 - c_t) - 1\bigr)\,\mathbf{g}_t$$

$$\mathbf{z} \leftarrow \mathbf{z} - \eta_t\,\mathbf{g}_t$$

Update $\mathbf{y}$ first, because it uses the old $\mathbf{z}$. After the last step, the weights for evaluation are

$$\mathbf{x} = \mathbf{y} + \left(1 - \frac{1}{\beta}\right)(\mathbf{z} - \mathbf{y})$$

## Input

- `weights`: the starting weights.
- `gradients`: one gradient per step, in order.
- `lr`: the learning rate $\eta$.
- `momentum`: the momentum $\beta$.
- `warmup_steps`: the number of warm-up steps $T$.

## Output

A dictionary with `train`, the final $\mathbf{y}$, and `eval`, the matching $\mathbf{x}$. Both have the same length as `weights`.

## Examples

```text
weights = [1.0, 2.0]
gradients = [[1.0, 0.0]]
lr = 0.1
momentum = 0.5
warmup_steps = 0
Output: {"train": [0.9, 2.0], "eval": [0.9, 2.0]}
```

On the first step $c_1 = 1$, so both sets take a plain gradient step of $0.1$.

```text
weights = [1.0, 2.0]
gradients = [[1.0, 0.0], [1.0, 2.0]]
lr = 0.1
momentum = 0.5
warmup_steps = 0
Output: {"train": [0.825, 1.85], "eval": [0.85, 1.9]}
```

On the second step $c_2 = 1/2$. The evaluation weights are the average of $\mathbf{z}$ after each step: $(0.9 + 0.8)/2 = 0.85$ and $(2.0 + 1.8)/2 = 1.9$.

## Constraints

- There are 1 to 100 weights and 0 to 1,000 steps. With no steps, return the starting weights twice.
- $0 <$ `lr` $\le 10$, $0.05 \le$ `momentum` $\le 0.99$ and $0 \le$ `warmup_steps` $\le 1000$. Warm-up may be longer than the run.
- Results are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Meta · [`sgd_schedulefree.py` in schedule_free](https://github.com/facebookresearch/schedule_free/blob/70785b53e778d0e872c0bbb75ff4ee54ee10c291/schedulefree/sgd_schedulefree.py) · [Apache License 2.0](https://github.com/facebookresearch/schedule_free/blob/70785b53e778d0e872c0bbb75ff4ee54ee10c291/LICENSE)

Copyright (c) Meta Platforms, Inc. and affiliates. TensorDojo rewrites the PyTorch optimiser as one function over a list of gradients, with its default averaging weights and no weight decay. The statement, examples and tests are new.
