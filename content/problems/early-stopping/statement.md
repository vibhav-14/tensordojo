We split our data into two sets, a **training set** and a **validation set**. While training, the loss initially decreases on both. However, after some number of training steps, the loss may start increasing on the validation set while continuing to decrease on the training set. It is an indication that our model's performance on unseen data will also get worse, even though our training curves look great.

Stopping training when the validation loss is minimised can be automated in your training script by monitoring the validation loss and stopping as soon as it starts increasing. This technique is known as **early stopping** and is a form of model regularization.

Fit a linear model with gradient descent and early stopping.

## Formula

The model predicts $\hat{\mathbf y} = \mathbf\Phi \mathbf w$, and the loss on a set of $N$ samples is

$$\mathrm{loss}(\mathbf w) = \frac{1}{N} \sum_{n=1}^N (\hat y_n - y_n)^2$$

One step of gradient descent with learning rate $\eta$ is

$$\mathbf w \gets \mathbf w - \eta\, \nabla\, \mathrm{loss}_{\text{train}}(\mathbf w), \qquad \nabla\, \mathrm{loss}_{\text{train}}(\mathbf w) = \frac{2}{N} \mathbf\Phi^\mathsf{T} (\mathbf\Phi \mathbf w - \mathbf y)$$

## Input

- `phi_train`, `y_train`: the features and targets of the training set.
- `phi_val`, `y_val`: the features and targets of the validation set.
- `learning_rate`: $\eta$.
- `num_steps`: the most steps to take.

## Output

A dictionary with

- `weights`: the weights $\mathbf w$ you keep.
- `val_loss`: their loss on the validation set.
- `steps`: the number of steps that led to them.

## Rules

1. Start with all weights at 0. They count as step 0 and have a validation loss too.
2. After each step, compute the validation loss of the new weights. If it is higher than the loss before the step, stop and keep the weights **from before the step**.
3. Otherwise go on, until `num_steps` steps are done.

## Examples

```text
phi_train = [[1], [2]]
y_train = [2, 4]
phi_val = [[1]]
y_val = [1.5]
learning_rate = 0.05
num_steps = 10
Output: {"weights": [1.525390625], "val_loss": 0.000644683837890625, "steps": 5}
```

The training data say $w = 2$, the validation sample says $w = 1.5$. The weight goes 0, 0.5, 0.875, 1.156, 1.367, 1.525, 1.644. At 1.525 it is closest to 1.5, so the sixth step raises the validation loss and is undone.

```text
phi_train = [[1, 0], [0, 1], [1, 1]]
y_train = [1, 2, 3]
phi_val = [[2, 1]]
y_val = [4]
learning_rate = 0.1
num_steps = 3
Output: {"weights": [0.6385185185185185, 0.8254814814814815], "val_loss": 3.6004359725651573, "steps": 3}
```

Only three steps are allowed, and the validation loss is still falling after the third.

## Constraints

- Up to 200 samples in each set (at least 1), 1 to 20 features and up to 5,000 steps. `num_steps` can be 0.
- No loss overflows. In every test, the validation losses before and after a step differ by more than rounding errors.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google DeepMind · [Introduction to Regression](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/colabs/summer_schools/intro_to_regression.ipynb) · [Apache License 2.0](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/LICENSE)

Copyright 2022 DeepMind Technologies Limited. The explanation comes from the notebook, and the loop from its `gradient_descent_with_validation`. The notebook picks the stopping step by eye; TensorDojo asks for the automatic version it describes. The weights start at 0 instead of at random. The examples and tests are new.
