---
slug: training-loop-anatomy
title: "The anatomy of a training loop"
summary: "Trace a batch from a dataset to a parameter update, then measure validation error across batches of unequal size."
estimated_minutes: 18
prerequisites: [autograd-in-practice, machine-learning-fundamentals/data-splits-and-cross-validation]
problems: [linear-regression-gd-step, mean-squared-error]
notation: [ml-prediction-loss, gradient-descent-update, learning-rate]
---

A temperature probe reads 1 degree in a bath that a reference thermometer puts at 4 degrees. In a warmer bath it reads 2 when the reference says 5. You want a calibration rule that turns the cheap probe's readings into estimates on the reference scale. You can check a training loop for this problem with a pencil before trusting it to fit a much larger model.

## Give each row a job

Reserve some pairs of readings for validation before fitting. A **dataset** supplies one example at a time. For data that already fits in tensors, `TensorDataset(x, y)` pairs the rows at the same index. One row gives a probe reading and its target. A **data loader** chooses the row order, groups rows into batches and stacks each field into a tensor.

For this task each row has one feature and one target. Store both as length-one vectors. A batch of two then has input shape `(2, 1)` and target shape `(2, 1)`. A linear layer with one input and one output produces the same shape. Require an exact match before taking differences.

To see the effect, subtract a target of shape `(2,)` from a prediction of shape `(2, 1)`. Broadcasting aligns the trailing axes, so the result has shape `(2, 2)`. Each prediction gets compared with **both** targets. The mean of those four squared differences is a perfectly differentiable number. The loop can make progress on the wrong task.

## Predict the first update

Let $x$ be a probe reading and $y$ its reference value. The model predicts $\hat y=wx+b$ with slope $w$ and intercept $b$. A PyTorch **module** such as `nn.Linear(1, 1)` keeps track of these trainable tensors, called parameters. Calling the module runs its forward computation. Its `parameters()` method gives the optimiser access to the same tensors.

Start both parameters at zero. For a single reading the loss is $\ell(\hat y,y)=(\hat y-y)^2$. Call the batch mean $L$. For the two baths in the introduction, the predictions are zero and the residuals, prediction minus target, are $-4$ and $-5$. The mean squared error is $(16+25)/2=20.5$.

```check
question: "The quality of prediction is measured by Loss function"
choices: ["True", "False"]
answer: 0
explanation: "The loss assigns a cost to the discrepancy between a prediction and its target. On the same two baths, a model with mean squared error below 20.5 improves on our starting point by that measure. Other measures may reward different predictions."
```

Each derivative of a squared residual brings down a factor of two. For the slope we also multiply by the input. For the intercept that factor is one.

$$
\frac{\partial L}{\partial w}=\frac{2}{2}(1\cdot(-4)+2\cdot(-5))=-14,
\qquad
\frac{\partial L}{\partial b}=\frac{2}{2}(-4-5)=-9.
$$

Write $\boldsymbol{\theta}$ for the pair of parameters and $\nabla_{\boldsymbol{\theta}}L$ for the vector of these derivatives. An optimiser implements the assignment $\boldsymbol{\theta}\leftarrow\operatorname{step}(\boldsymbol{\theta},\nabla_{\boldsymbol{\theta}} L)$. Plain stochastic gradient descent (SGD) takes the current batch gradient and subtracts it after scaling by the learning rate $\eta$.

$$
\boldsymbol{\theta}_{t+1}=\boldsymbol{\theta}_t-\eta\nabla L(\boldsymbol{\theta}_t).
$$

Here $t$ counts updates. With $\eta=0.05$ we get $w=0.7$ and $b=0.45$. The new prediction at a reading of 2 is $1.85$. Both derivatives used the **same** old pair of parameters.

## Identify what changes on each pass

An **epoch** here means one pass through all training rows. Start it with `model.train()`. For each batch, clear old gradients with `zero_grad`, run the forward computation, calculate the loss, call `backward` and let the optimiser take a step. Clearing gradients matters because PyTorch adds new derivatives to existing ones. Clearing them between backward and the update would throw away the work just done.

Focus on the optimiser step with the fixed learning rate used here.

```check
question: 'During gradient descent, each step updates the \_\_\_'
choices: ["learning rate", "weights", "gradient"]
answer: 1
explanation: "The step uses the gradient to change the weights, including the slope that moved from 0 to 0.7. The learning rate stayed at 0.05. The next backward pass will compute a fresh gradient."
```

With four rows, computing a full gradient before each step would be cheap. With four million, classical full-batch gradient descent needs to process all four million before the first update. A mini-batch of 100 gives SGD an estimate after only 100 examples. The price is a noisier direction, since other batches can give different gradients at the same weights.

```check
question: 'We choose Stochastic Gradient Descent(SGD) in deep learning because classical gradient descent can be \_\_\_\_'
choices: ["fast", "slow"]
answer: 1
explanation: "Processing the entire dataset for every update can make each step slow. A fast full-batch step would give little reason to switch on these grounds. Taking cheaper steps still leaves the question of how many steps are needed."
```

Self-checks from Microsoft’s AI for Beginners (MIT), in order from [lesson 4](https://github.com/microsoft/AI-For-Beginners/blob/46ee499a1a394a39e0dede586361d477fa982d25/etc/quiz-app/src/assets/translations/en/lesson-4.json), [lesson 3](https://github.com/microsoft/AI-For-Beginners/blob/46ee499a1a394a39e0dede586361d477fa982d25/etc/quiz-app/src/assets/translations/en/lesson-3.json) and [lesson 8](https://github.com/microsoft/AI-For-Beginners/blob/46ee499a1a394a39e0dede586361d477fa982d25/etc/quiz-app/src/assets/translations/en/lesson-8.json).

For validation, call `model.eval()`. This changes modules that behave differently at evaluation time. For example, dropout randomly masks activations during training and passes them through at evaluation. Our linear layer behaves identically in both modes. Keep the switch in place so a later change to the network works as intended.

Use `torch.no_grad()` around the validation computation to stop recording the backward graph. The mode switch alone leaves gradient recording enabled in normal execution. Skip the optimiser step entirely. At the next epoch, switch back to training mode.

## Report one score per example

Suppose five validation examples arrive in batches of two, two and one, with mean losses of 1, 4 and 16. Averaging those batch scores gives 7. The final example then gets a third of the influence. Count the squared errors instead. Their sum is $2\cdot1+2\cdot4+16=26$, so the per-example mean is $26/5=5.2$. Here every example contributes exactly one scalar.

When logging training loss, keep track of which version of the model made each prediction. The first batch saw the initial parameters and the second saw the result of one update. Their combined score describes the experience of the optimiser during the epoch. The validation score describes a single model at the end. For a direct comparison, make one more pass through the training rows in evaluation mode with the final parameters fixed. Use the same calculation on both splits.

A high-level trainer may expose only `fit` and `evaluate`. An estimator with `fit` and `predict` may leave scoring to you. In either API, identify the training rows, the update frequency and the metric used to decide when to stop. A **callback** runs at a chosen event, such as validation ending. A logging callback can record an epoch number and its validation score. An early stopping callback can use the same score to decide whether to continue. Keep the test set separate from these decisions.

## Experiment with a short final batch

Run this CPU script. The training order stays fixed so the first step matches the arithmetic. The five held-out readings include one small measurement error.

```python
import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

def loader(readings, targets, batch_size=2):
    x = torch.tensor(readings, dtype=torch.float32).reshape(-1, 1)
    y = torch.tensor(targets, dtype=torch.float32).reshape(-1, 1)
    return DataLoader(TensorDataset(x, y), batch_size=batch_size)

train = loader([1, 2, -2, -1], [4, 5, 1, 2])
valid = loader([-1.5, -0.5, 0, 0.5, 1.5], [1.5, 2.5, 3, 3.5, 4.7], batch_size=2)
model = nn.Linear(1, 1)
nn.init.zeros_(model.weight)
nn.init.zeros_(model.bias)
optimiser = torch.optim.SGD(model.parameters(), lr=0.05)

for epoch in range(20):
    model.train()
    for batch, (x, y) in enumerate(train):
        optimiser.zero_grad(set_to_none=True)
        pred = model(x)
        assert pred.shape == y.shape
        loss = (pred - y).square().mean()
        loss.backward()
        optimiser.step()
        if epoch == batch == 0:
            print(loss.item(), model.weight.item(), model.bias.item())

    model.eval()
    total, count = 0.0, 0
    with torch.no_grad():
        for x, y in valid:
            errors = (model(x) - y).square()
            total += errors.sum().item()
            count += errors.numel()
    print(epoch + 1, total / count)
```

The first line should show approximately `20.5, 0.7, 0.45`. The loss belongs to the forward pass before the step. The two parameter values come from after it. Set `batch_size=5` in the `valid` call alone. The script divides the sum of the errors by the number of examples, so both runs should agree up to rounding. An unweighted average of batch means would give the final reading one third of the weight with batches of two, two and one, compared with one fifth in a single batch of five.
