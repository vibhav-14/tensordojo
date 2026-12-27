An **autoencoder** is composed of an encoder, a network that computes a short code $\mathbf z$ for an input $\mathbf x$, and a decoder, which attempts to reconstruct the input from the code. Here both are a single layer of neurons.

Backprop is nothing else but application of the chain rule for differentiation. Use it to compute the gradient of the loss for every parameter, for one sample.

## Formula

The forward pass, with the sigmoid $\sigma(a) = 1 / (1 + e^{-a})$ applied to every element:

$$\mathbf z^{lin} = w^e \mathbf x + \mathbf b^e, \quad \mathbf z = \sigma(\mathbf z^{lin}), \qquad \mathbf y^{lin} = w^d \mathbf z + \mathbf b^d, \quad \mathbf y = \sigma(\mathbf y^{lin})$$

The loss measures the distance between the sample and its reconstruction:

$$C = \frac 1 2 \sum_{i=1}^D (y_i - x_i)^2$$

Starting with the decoder:

$$\frac{\partial C}{\partial b_j^d} = (y_j - x_j)\, \sigma'(y_j^{lin}) \qquad \frac{\partial C}{\partial w^d_{jl}} = \frac{\partial C}{\partial b_j^d}\, z_l$$

The gradients of the encoder re-use computations from the layer above:

$$\frac{\partial C}{\partial b_j^e} = \sigma'(z_j^{lin}) \sum_k \frac{\partial C}{\partial b_k^d}\, w^d_{kj} \qquad \frac{\partial C}{\partial w^e_{jl}} = \frac{\partial C}{\partial b_j^e}\, x_l$$

Deriving $\sigma'$ is part of the task.

## Input

- `x`: the sample, $D$ numbers.
- `w_e`, `b_e`: the weights ($K \times D$) and biases ($K$) of the encoder.
- `w_d`, `b_d`: the weights ($D \times K$) and biases ($D$) of the decoder.

## Output

A dictionary with `loss`, the number $C$, and one gradient per parameter under the names `w_e`, `b_e`, `w_d` and `b_d`. Each gradient has the shape of its parameter.

## Rules

1. $\sigma'$ is evaluated at the linear activity ($\mathbf y^{lin}$ or $\mathbf z^{lin}$), before the sigmoid.
2. Activities can be large, such as 1,000 or $-1{,}000$. Avoid overflow in the sigmoid.

## Examples

```text
x = [1, 0]
w_e = [[0, 0]]
b_e = [0]
w_d = [[2], [0]]
b_d = [0, 0]
Output: {"loss": 0.16116474406425663, "w_e": [[-0.026438546392133357, -0.0]], "b_e": [-0.026438546392133357], "w_d": [[-0.026438546392133357], [0.0625]], "b_d": [-0.052877092784266715, 0.125]}
```

The code is $z = \sigma(0) = 0.5$, so $\mathbf y^{lin} = (1, 0)$ and $\mathbf y \approx (0.731, 0.5)$. The second output is 0.5 too high, and $\sigma'(0) = 0.25$, which gives its bias a gradient of 0.125.

```text
x = [1, 0.5]
w_e = [[1, -1], [0, 2]]
b_e = [0.5, 0]
w_d = [[1, 0], [-1, 1]]
b_d = [0, 0.5]
Output: {"loss": 0.06029844820588704, "w_e": [[-0.019673534882091157, -0.009836767441045578], [0.005658176353549077, 0.0028290881767745386]], "b_e": [-0.019673534882091157, 0.005658176353549077], "w_d": [[-0.05211305293601651, -0.05211305293601651], [0.021038694317618196, 0.021038694317618196]], "b_d": [-0.07128437372785605, 0.028778397426160375]}
```

Two code neurons, and biases that are not 0.

## Constraints

- $D$ is between 1 and 200, $K$ between 1 and 50.
- Answers are compared with a relative tolerance of $10^{-6}$ and an absolute tolerance of $10^{-8}$.

## Source

Google DeepMind · [Introduction to Unsupervised Learning](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/colabs/summer_schools/intro_to_unsupervised_learning.ipynb) · [Apache License 2.0](https://github.com/google-deepmind/educational/blob/04e4e644ea46ab50cca33406ac803d206d547391/LICENSE)

Copyright 2021 DeepMind Technologies Limited. The explanation, network and gradients come from the notebook. Its training code evaluates σ' at the activity after the sigmoid; this problem follows the notebook's formulas, which are right. Rule 2, the examples and the tests are new.
