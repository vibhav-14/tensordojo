---
slug: autograd-in-practice
title: "Automatic differentiation in a framework"
summary: "Trace a PyTorch computation from a loss back to its parameters, control which paths contribute and verify a gradient three ways."
estimated_minutes: 18
prerequisites: [vectorisation-and-einsum, mathematics-for-machine-learning/automatic-differentiation]
problems: [linear-regression-gd-step]
notation: [parameter-gradient, stop-gradient]
---

A print shop estimates how long a job will take from the number of posters in the order. There is a setup cost even for a single poster. The shop wants to learn both the minutes per poster and the setup time from completed jobs. A short PyTorch program can calculate the effect of each estimate on the prediction error. We will also make one small change that leaves every prediction and the loss identical while cutting off one derivative.

## Work out the answer by hand

Let $x$ count posters and $y$ measure elapsed minutes. Our model predicts $wx+b$ minutes with printing rate parameter $w$ in minutes per poster and setup time $b$ in minutes. Put these two numbers in a parameter vector $\boldsymbol{\theta}=(w,b)$, in that order. Start at $(2,3)$. Use prediction minus observation as the residual $r$.

| Posters | Observed minutes | Predicted minutes | Residual |
|---|---|---|---|
| 2 | 9 | 7 | -2 |
| 4 | 10 | 11 | 1 |
| 7 | 20 | 17 | -3 |

Our loss $L$ is the mean of the squared residuals. The three jobs give $L=(4+1+9)/3=14/3$. The parameter gradient $\nabla_{\boldsymbol{\theta}} L$ lists the two partial derivatives of this loss. Differentiating the mean square with respect to the residual of job $i$ gives $2r_i/3$. Multiply that by the derivative of the residual with respect to the parameter. An extra minute per poster adds $x_i$ minutes to the prediction. An extra minute of setup adds just one minute regardless of order size.

$$
\frac{\partial L}{\partial w}
=\frac{2}{3}\big(2(-2)+4(1)+7(-3)\big)=-14.
$$

$$
\frac{\partial L}{\partial b}
=\frac{2}{3}(-2+1-3)=-\frac{8}{3}.
$$

The seven-poster job accounts for most of the pressure to increase $w$. The four-poster job pulls the other way. A step that helps the batch as a whole can make the prediction for one order worse.

## Follow one call to backward

Create `theta` directly as a floating-point tensor with `requires_grad=True`. It is a **leaf** in this computation. PyTorch has no earlier operation to trace to produce it. Leave the order sizes and observed times at their default `requires_grad=False`. Autograd still needs the order sizes to calculate the derivative with respect to $w$.

In normal gradient mode, PyTorch records differentiable operations on tracked inputs as they run. Indexing `theta`, multiplying by the poster counts, adding the setup time, subtracting the observations, squaring and averaging all become part of the **computation graph**. If a Python branch skips setup on a different run, that run builds a different graph. The graph describes the operations the program actually took.

The prediction tensor is a **non-leaf**. Its `grad_fn` points to the operation that will send derivatives back through the addition. When we call `loss.backward()` on the scalar loss, PyTorch starts with a derivative of one and follows the graph backwards. At the addition the single setup time had been broadcast across three jobs. On the way back, the three contributions to its derivative get summed. This is where the sum in the bias calculation comes from.

By default PyTorch accumulates the result in `theta.grad`. It can discard the derivatives of intermediate tensors once they have done their work. To inspect the derivative with respect to each prediction, call `pred.retain_grad()` before the backward pass. Then `pred.grad` will contain $(-4/3,2/3,-2)$, one entry per order.

It matters where we reduce the errors to a scalar. Calling `backward()` with no argument on the three squared errors would leave PyTorch without a choice of weights for combining the derivatives. Taking their mean supplies equal weights of one third. Alternatively, call `errors.backward(torch.full_like(errors, 1 / 3))` on the vector of squared errors. Replacing those weights with ones gives the gradient of the sum, three times as large.

## Separate the graph from the stored gradient

A backward pass normally frees saved values that its operations needed. For another pass, evaluate the loss again. Repeating that forward computation builds a fresh graph but leaves the existing `theta.grad` in place. A second backward pass at the same parameters doubles the stored gradient to $(-28,-16/3)$.

Accumulation is useful when one large batch must fit into memory in pieces. To reproduce the mean over all three jobs, divide each piece's **sum** of squared errors by three before calling backward on it. Adding two separate batch means for groups of two jobs and one job would give the lone job twice the weight of either other job.

For an independent computation, set `theta.grad = None` first. A subsequent backward pass that reaches the leaf will create a new gradient. A leaf that receives no contribution stays at `None`, which is useful for distinguishing a disconnected parameter from a connected parameter with derivative zero.

## Stop one path or a whole block

A stop-gradient operation $\operatorname{sg}(b)$ returns the current setup time and treats it as constant during differentiation. In PyTorch, replace `theta[1]` with `theta[1].detach()` in the prediction. The slope still depends on the same parameter vector, so backward reaches `theta` through its first entry. The resulting gradient is $(-14,0)$. If setup time came from a separate measurement that we wanted to keep fixed, this would implement that choice for this loss.

A detached tensor shares storage with the original. Use `detach().clone()` if you need a snapshot that survives later updates. To perform several operations without recording a backward graph, use `with torch.no_grad():`. We will use this around the parameter update. The leaf retains its ability to track gradients for the next batch.

## Verify a derivative independently

Vary one parameter at a time by a small amount $h$, holding the other fixed. For example, the central difference for the printing time is

$$
\frac{L(w+h,b)-L(w-h,b)}{2h}.
$$

Use double precision because the two losses are close. A very small step can lose useful digits in the subtraction. For more general smooth losses, a large step can sample points where the slope has changed appreciably. This particular loss is quadratic, so the central difference is exact in real arithmetic.

PyTorch's `torch.autograd.gradcheck` automates a numerical comparison. It is particularly useful for a custom `torch.autograd.Function`. Its forward method computes the output and can save inputs for later. Its backward method receives derivatives with respect to the output and returns contributions for the inputs. For a custom square of a scalar $z$, an incoming derivative $g$ must become $2zg$. Returning $2z$ alone would silently assume that the square is the final loss. Test custom operations at smooth points with double-precision inputs.

The derivative tells us how the loss responds to a small change in a parameter. An optimiser can use that derivative to choose the next parameter value.

Self-check from [Microsoft AI for Beginners, lesson 3](https://github.com/microsoft/AI-For-Beginners/blob/46ee499a1a394a39e0dede586361d477fa982d25/etc/quiz-app/src/assets/translations/en/lesson-3.json) (MIT).

```check
question: "To minimize the function of weights, you can use gradient descent"
choices: ["true", "false"]
answer: 0
explanation: "For a differentiable loss with a nonzero gradient, a sufficiently small step against that gradient reduces the loss locally. The method need not reach a global minimum, and a large step can increase the loss."
```

## Experiment with one update

Run this on the CPU. The first pass keeps the prediction derivatives. The second pass deliberately disconnects setup. The last pass restores both paths for the gradient descent step.

```python
import torch

x = torch.tensor([2, 4, 7], dtype=torch.float64)
y = torch.tensor([9, 10, 20], dtype=x.dtype)
theta = torch.tensor([2, 3], dtype=x.dtype, requires_grad=True)

def loss(t):
    return (x * t[0] + t[1] - y).square().mean()

pred = x * theta[0] + theta[1]
pred.retain_grad()
(pred - y).square().mean().backward()
print(pred.grad, theta.grad)

theta.grad = None
(x * theta[0] + theta[1].detach() - y).square().mean().backward()
print(theta.grad)

theta.grad = None
loss(theta).backward()
with torch.no_grad():
    h = 1e-5
    for direction in torch.eye(2, dtype=x.dtype):
        plus = loss(theta + h * direction)
        minus = loss(theta - h * direction)
        print(((plus - minus) / (2 * h)).item())

print(torch.autograd.gradcheck(loss, (theta,)))
with torch.no_grad():
    theta.sub_(0.03 * theta.grad)
    print(theta.tolist(), loss(theta).item())
```

The two numerical slopes agree with $-14$ and $-8/3$ to rounding precision. The automated comparison prints `True`. Subtracting 0.03 times the gradient gives $(2.42,3.08)$ and reduces the loss to about 2.928. The four-poster prediction rises to 12.76 minutes, farther from 10 than before.

Keep the numerical comparison on the ordinary loss. Perturbing the setup time still changes the forward value of a detached expression. A numerical derivative would see that change even though we deliberately told backward to ignore it.
