A common problem in model training is a loss that "explodes" or becomes `nan`. A common cause is a high learning rate. If you train a linear model on one feature with the values 0 to 49, a learning rate of 0.01 makes the loss `inf`. With 0.001 it converges.

You do not have to find this out by trying. Compute the limit from the features.

## Formula

The model is $\hat y = \mathbf w \cdot \mathbf x + b$, trained with gradient descent on the mean squared error of all $N$ examples. Treat the bias as the weight of an extra feature that is always 1. Let $X$ be the matrix of features with this column added, and $\mathbf v$ all the weights including the bias. One step with learning rate $\eta$ is

$$\mathbf v \gets \mathbf v - \eta\, \frac{2}{N} X^\mathsf{T} (X \mathbf v - \mathbf y)$$

If $\mathbf v^*$ is a best solution, the distance to it changes by the same matrix in every step:

$$\mathbf v - \mathbf v^* \gets (I - \eta H)(\mathbf v - \mathbf v^*), \qquad H = \frac{2}{N} X^\mathsf{T} X$$

Along an eigenvector of $H$ with eigenvalue $h$, each step multiplies the distance by $1 - \eta h$. If the size of this factor is greater than 1 for any eigenvalue, the loss explodes from almost every starting point. All eigenvalues of $H$ are at least 0.

The **limit** is the largest learning rate for which no factor is greater than 1 in size.

## Input

- `features`: one row of features per example, without the extra column.
- `learning_rates`: the learning rates to judge.

## Output

A dictionary with

- `limit`: the largest learning rate that does not make the loss explode.
- `explodes`: for each learning rate, whether it is greater than the limit.

## Examples

```text
features = [[1], [3]]
learning_rates = [0.1, 0.2]
Output: {"limit": 0.1715728752538099, "explodes": [False, True]}
```

With the extra column, $H = \begin{pmatrix} 10 & 4 \\ 4 & 2 \end{pmatrix}$. Its eigenvalues are $6 \pm \sqrt{32}$, so the larger one is about 11.66 and the limit is $2/11.66 \approx 0.172$.

```text
features = [[0], [0], [0]]
learning_rates = [0.99, 1.5]
Output: {"limit": 1.0, "explodes": [False, True]}
```

All features are 0, so only the bias learns. The learning rate 0.99 swings from side to side, but gets closer with each step.

## Constraints

- 1 to 1,000 examples with 1 to 20 features. Features are at most $10^4$ in size.
- 1 to 100 learning rates, all positive. In every test, they are clearly above or below the limit.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google Machine Learning Education · [Counterintuitive Challenges in ML Debugging](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/ml/testing-debugging/testing-debugging-ml-debugging.ipynb) · [Apache License 2.0](https://github.com/google/eng-edu/blob/b2e60904ada0e8c238c519d53567a8c8667d189f/LICENSE)

Copyright 2018 Google LLC. The introduction, the features from 0 to 49 and the two learning rates are Google's, from the section "Exploding Gradients". Google shows the effect by training, in batches of 10. TensorDojo asks for the limit and uses the whole dataset in each step. The formulas, examples and other tests are new.
