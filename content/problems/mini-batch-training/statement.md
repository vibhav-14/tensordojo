The system recalculates the model's loss value and adjusts the model's weights and bias after each **iteration**. Each iteration is the span in which the system processes one batch. For example, if the **batch size** is 6, then the system adjusts the weights and bias after processing every 6 examples.

One **epoch** spans sufficient iterations to process every example in the dataset. With 12 examples, a batch size of 12 means one iteration per epoch, and a batch size of 6 means two.

It is tempting to simply set the batch size to the number of examples in the dataset. However, the model might actually train faster on smaller batches. Write the training loop and see for yourself.

## Formula

The model is a line, $\hat y = w x + b$. The loss of a batch $B$ is its mean squared error

$$L = \frac{1}{|B|} \sum_{i \in B} (w x_i + b - y_i)^2$$

and one iteration changes both parameters at the same time:

$$w \gets w - \eta\, \frac{2}{|B|} \sum_{i \in B} (w x_i + b - y_i)\, x_i \qquad b \gets b - \eta\, \frac{2}{|B|} \sum_{i \in B} (w x_i + b - y_i)$$

where $\eta$ is the learning rate.

## Input

- `feature`, `label`: the dataset.
- `learning_rate`: $\eta$.
- `epochs`: how many times to go through the whole dataset.
- `batch_size`: the number of examples per iteration.

## Output

A dictionary with

- `weight`, `bias`: the trained parameters.
- `rmse`: for each epoch, the root mean squared error over the **whole** dataset with the parameters at the end of that epoch.

## Rules

1. Start with a weight and bias of 0.
2. Take the examples in the given order in every epoch, without shuffling.
3. If the dataset does not divide evenly, the last batch is smaller. Use it, and divide by its own size.

## Examples

```text
feature = [1, 2, 3]
label = [2, 4, 6]
learning_rate = 0.1
epochs = 1
batch_size = 2
Output: {"weight": 2.44, "bias": 1.08, "rmse": [1.9926531726988184]}
```

The first batch holds two examples. Its gradients are $-10$ and $-6$, so $w = 1$ and $b = 0.6$. The second batch holds only the last example, with an error of $3.6 - 6 = -2.4$. Its gradients are $-14.4$ and $-4.8$.

```text
feature = [1, 2, 3]
label = [2, 4, 6]
learning_rate = 0.1
epochs = 2
batch_size = 3
Output: {"weight": 1.6711111111111112, "bias": 0.6933333333333332, "rmse": [0.5443310539518178, 0.27088029032626715]}
```

A batch size of 3 covers the same dataset in one iteration per epoch.

## Constraints

- 1 to 1,000 examples, and `batch_size` is between 1 and the number of examples.
- The learning rate is at least 0.
- Up to 1,000 epochs and at most 20,000 iterations in total.
- With 0 epochs, `rmse` is empty.
- No loss overflows.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google Machine Learning Education · [Simple Linear Regression with Synthetic Data](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/ml/cc/exercises/linear_regression_with_synthetic_data.ipynb) · [Apache License 2.0](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/LICENSE)

Copyright 2020 Google LLC. The explanation of batches and epochs is Google's, from task 5 of the notebook. Google uses the RMSprop optimizer, random starting values and shuffled examples; TensorDojo asks for plain gradient descent with fixed starting values and a fixed order, so that everybody gets the same result. Three hidden tests use Google's dataset of 12 examples. The examples and the other tests are new.
