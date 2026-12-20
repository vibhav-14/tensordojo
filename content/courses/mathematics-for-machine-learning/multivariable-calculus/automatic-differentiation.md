---
slug: automatic-differentiation
title: "Forward and reverse mode autodiff"
summary: "See how automatic differentiation computes exact derivatives by applying the chain rule to elementary operations, compare forward mode (Jacobian-vector products) with reverse mode (vector-Jacobian products), and check any gradient against finite differences."
estimated_minutes: 28
prerequisites: [gradients-of-ml-functions]
notation: [jvp, vjp, adjoint, stop-gradient, jacobian, chain-rule-jacobian]
readings:
  - kind: book
    title: "Dive into Deep Learning"
    authors: ["Aston Zhang", "Zachary C. Lipton", "Mu Li", "Alexander J. Smola"]
    year: 2023
    where: "Preliminaries chapter, Automatic Differentiation"
    url: "https://d2l.ai/chapter_preliminaries/autograd.html"
    level: intro
    why: "Shows reverse-mode autodiff in practice with a framework's backward pass, in runnable code."
  - kind: paper
    title: "Automatic Differentiation in Machine Learning: a Survey"
    authors: ["Atilim Gunes Baydin", "Barak A. Pearlmutter", "Alexey Andreyevich Radul", "Jeffrey Mark Siskind"]
    year: 2018
    where: "Journal of Machine Learning Research 18(153)"
    url: "https://arxiv.org/abs/1502.05767"
    level: advanced
    why: "Forward and reverse mode in depth, how they are implemented, and how autodiff differs from symbolic and numerical differentiation."
---

Nobody derives the gradient of a modern network by hand, and nobody has to. A framework records the operations a computation performs and applies the chain rule to each, mechanically, to deliver exact derivatives for any program built from differentiable pieces. That technique is **automatic differentiation**, usually shortened to autodiff. It comes in two orders, and the difference between them explains why training is done the way it is.

## Three ways to get a derivative

- **Symbolic differentiation** manipulates the formula, as a computer algebra system does. The result is exact but can grow enormously for deeply composed functions (expression swell), and it needs a closed-form formula, not a program with loops and branches.
- **Numerical differentiation** uses finite differences. It needs only the ability to evaluate $f$, but it is approximate (truncation and rounding error trade off, as in the lesson on partial derivatives) and it needs about one extra evaluation per input, which is hopeless for millions of parameters.
- **Automatic differentiation** differentiates the *program*: every elementary operation (add, multiply, $\tanh$, $\exp$, ...) has a known local derivative, and the chain rule combines them. The answer is exact up to floating-point rounding, and the cost is a small multiple of the cost of evaluating $f$ once.

## The evaluation trace

Write the computation as a sequence of elementary steps, with one intermediate value per step. For

$$f(x_1, x_2) = \tanh(x_1 x_2) + x_1$$

at $(x_1, x_2) = (0.5, -1.5)$, the **trace** is

| Step | Operation | Value |
|---|---|---|
| $v_1$ | $x_1 \cdot x_2$ | $-0.75$ |
| $v_2$ | $\tanh(v_1)$ | $-0.6351$ |
| $v_3$ | $v_2 + x_1$ | $-0.1351$ |

The output is $f = v_3$. Each step's local derivatives are simple: $\partial v_1/\partial x_1 = x_2$, $\partial v_1/\partial x_2 = x_1$, $\partial v_2/\partial v_1 = 1 - v_2^2 = 0.5966$, and $\partial v_3/\partial v_2 = \partial v_3/\partial x_1 = 1$. Autodiff comes down to combining these in one of two orders.

## Forward mode: Jacobian-vector products

Carry a **tangent** $\dot{v}$ alongside each value, saying how that value changes when the input moves in a chosen direction. Seed the inputs with a direction $\mathbf{v}$, so $\dot{x}_i = v_i$, and propagate tangents through each step with the local derivatives.

Seed $\dot{x}_1 = 1$, $\dot{x}_2 = 0$ (the direction along $x_1$):

$$\dot{v}_1 = \dot{x}_1 x_2 + x_1\dot{x}_2 = -1.5, \qquad \dot{v}_2 = (1 - v_2^2)\,\dot{v}_1 = -0.8949, \qquad \dot{v}_3 = \dot{v}_2 + \dot{x}_1 = 0.1051$$

So $\partial f/\partial x_1 = 0.1051$. One forward pass with seed $\mathbf{v}$ computes the product $\mathbf{J}\mathbf{v}$ of the Jacobian with that vector, a **Jacobian-vector product** (JVP), without ever forming $\mathbf{J}$. To get the whole gradient of an $n$-input function you need $n$ passes, one per coordinate seed, to read off each column of $\mathbf{J}$. For the example, a second pass with seed $(0, 1)$ gives $\partial f/\partial x_2$.

## Reverse mode: vector-Jacobian products

Reverse mode first runs the program forward and stores every intermediate value. Then it sweeps backwards, carrying an **adjoint** $\bar{v} = \partial L/\partial v$ for each value, the derivative of the final output $L$ with respect to it. Seed the output with $\bar{L} = 1$, and each node passes its adjoint to its inputs, multiplied by the local derivative, *adding* to whatever the input already has.

For the example, with $L = v_3$:

| Step | Adjoint update | Result |
|---|---|---|
| $\bar{v}_3 = 1$ | seed | $1$ |
| $v_3 = v_2 + x_1$ | $\bar{v}_2 \mathrel{+}= \bar{v}_3$, $\bar{x}_1 \mathrel{+}= \bar{v}_3$ | $\bar{v}_2 = 1$, $\bar{x}_1 = 1$ |
| $v_2 = \tanh(v_1)$ | $\bar{v}_1 \mathrel{+}= \bar{v}_2(1 - v_2^2)$ | $\bar{v}_1 = 0.5966$ |
| $v_1 = x_1 x_2$ | $\bar{x}_1 \mathrel{+}= \bar{v}_1 x_2$, $\bar{x}_2 \mathrel{+}= \bar{v}_1 x_1$ | $\bar{x}_1 = 1 - 0.8949 = 0.1051$, $\bar{x}_2 = 0.2983$ |

A single backward sweep produced the whole gradient $(0.1051, 0.2983)$. The central finite difference with $h = 10^{-5}$ gives $(0.105121, 0.298293)$, the same to nine digits. The variable $x_1$ is used twice in the program, in $v_1$ and in $v_3$, and its two contributions are added: forgetting to accumulate (assigning instead of adding) is the classic bug in a hand-written backward pass. This accumulation is the "sum over paths" of the chain rule lesson.

In matrix terms, a backward sweep computes $\mathbf{v}^\top\mathbf{J}$, a **vector-Jacobian product** (VJP), where $\mathbf{v}$ is the adjoint of the outputs. For a scalar output, seeding with $\bar{L} = 1$ gives $\mathbf{v}^\top\mathbf{J} = \nabla f^\top$, the entire gradient, in one pass.

```check
question: 'The step $v = a \cdot b$ has values $a = 3$, $b = 5$, and its adjoint $\bar{v} = 2$ has already been computed. By how much does the backward pass add to $\bar{a}$?'
answer: "10"
accept: ["10.0"]
explanation: 'The local derivative $\partial v/\partial a = b = 5$, so $\bar{a}$ receives $\bar{v}\cdot b = 2 \cdot 5 = 10$. Similarly $\bar{b}$ receives $\bar{v}\cdot a = 6$. Reverse mode needs the stored values $a$ and $b$ for this, which is why the forward pass keeps them.'
```

## Choosing a mode

For a function with $n$ inputs and $m$ outputs the Jacobian is $m \times n$. A forward pass gives one column (a JVP), so the full Jacobian costs $n$ passes. A reverse pass gives one row (a VJP), so the full Jacobian costs $m$ passes. A training loss has $m = 1$ and $n$ in the millions or billions, so reverse mode gets the whole gradient in the time of one sweep, roughly a small constant multiple of one forward evaluation, instead of $n$ sweeps. This asymmetry is why backpropagation, which is reverse-mode autodiff applied to a network, is the workhorse of deep learning. Forward mode is the better tool when there are few inputs and many outputs, and it computes Hessian-vector products cheaply when combined with reverse mode.

```check
question: 'A loss function has $10^6$ parameters and one scalar output. How many reverse-mode sweeps are needed to get the gradient with respect to all parameters?'
choices:
  - 'One.'
  - 'About $10^6$, one per parameter.'
  - 'Two, one for the sign and one for the magnitude.'
  - 'It depends on the depth of the network.'
answer: 0
explanation: 'A reverse sweep seeded with $\bar{L} = 1$ yields the vector-Jacobian product $\mathbf{1}^\top\mathbf{J}$, which for a single output is the whole gradient. Forward mode would need about $10^6$ passes. The depth changes the cost of that one sweep, not the number of sweeps.'
```

## The price: memory

Reverse mode needs the intermediate values of the forward pass (in a network, the **activations**), because local derivatives such as $1 - v_2^2$ and $x_2$ are evaluated there. Their storage grows with depth and batch size, and for large models it is often a major share of the memory used in training. **Checkpointing** reduces memory by storing only some activations and recomputing the rest during the backward pass, at the cost of extra computation. Forward mode needs no such storage, since tangents are used immediately.

## A tiny implementation

The evaluation trace is already a program: a reverse-mode engine can store it as a list. In the sketch below every operation, when it runs, appends a node to a global **tape**, recording its value, its inputs and the local derivative to each. The backward pass needs no graph search, since the tape is already in an order where every node comes after its inputs: it simply walks the tape in reverse.

```python
import math

tape = []  # every value, in the order it was computed


class Node:
    def __init__(self, data, parents=(), local_grads=()):
        self.data, self.grad = data, 0.0
        self.parents, self.local_grads = parents, local_grads
        tape.append(self)


def add(a, b):
    return Node(a.data + b.data, (a, b), (1.0, 1.0))


def mul(a, b):
    return Node(a.data * b.data, (a, b), (b.data, a.data))


def tanh(a):
    t = math.tanh(a.data)
    return Node(t, (a,), (1.0 - t * t,))


def backward(out):
    for node in tape:
        node.grad = 0.0
    out.grad = 1.0
    for node in reversed(tape):
        for parent, local in zip(node.parents, node.local_grads):
            parent.grad += node.grad * local
```

Running it on the example, `x1, x2 = Node(0.5), Node(-1.5)`, then `f = add(tanh(mul(x1, x2)), x1)` and `backward(f)`, gives `f.data = -0.13515` and the gradients `x1.grad = 0.105121` and `x2.grad = 0.298293`, the same numbers as the table; the tape holds five nodes (the two inputs and $v_1$, $v_2$, $v_3$). By the time a node is visited in the reverse walk, every node that uses it has already added its contribution, so its adjoint is complete. With `x = Node(3.0)` and `y = mul(x, x)`, `backward(y)` gives `x.grad = 6.0`: both uses of `x` add their contribution, $3 + 3$. (Clear the tape between unrelated computations.)

## Stop-gradient

Sometimes you want a value to take part in the forward computation but not to receive a gradient. The **stop-gradient** operator $\operatorname{sg}(\cdot)$ returns its input unchanged in the forward pass and acts as a constant in the backward pass. Take $f(x) = x\cdot\operatorname{sg}(x)$ at $x = 3$. Forward: $f = 9$. Backward: only the first factor carries a derivative, so $\nabla f = \operatorname{sg}(x) = 3$, not the $6$ that $x\cdot x$ would give. Stop-gradient is used when a quantity serves as a fixed target, such as a bootstrapped value in a training loss that should not be pushed towards the prediction it is compared with. Operations whose derivative is zero almost everywhere (rounding, an argmax) also stop gradients naturally, and some methods deliberately replace their backward step with a different rule.

```check
question: 'With $f(x) = x\cdot\operatorname{sg}(x)$, where $\operatorname{sg}$ is the stop-gradient operator, what is the gradient that autodiff returns at $x = 3$?'
answer: "3"
accept: ["3.0"]
explanation: 'In the backward pass $\operatorname{sg}(x)$ is a constant equal to $3$, so $f$ behaves like $3x$ and its derivative is $3$. The forward value is still $9$. Without the stop-gradient, $x\cdot x$ would give $2x = 6$.'
```

## Gradient checking

Whatever tool computes your gradient, a hand-written backward pass or a new custom operation can still be wrong, and the cure is a finite-difference check. Compute the autodiff gradient $g$ and a central difference $g_{\text{fd}}$ for a few coordinates, and compare with a relative error

$$\frac{|g - g_{\text{fd}}|}{\max(|g|, |g_{\text{fd}}|, \varepsilon)}$$

with a tiny $\varepsilon$ to avoid dividing by zero. For the example above, with $h = 10^{-5}$ in double precision, the relative errors are about $10^{-10}$ and $10^{-11}$. As a rule of thumb, in double precision with a smooth function, an error near $10^{-6}$ or below passes and one near $10^{-2}$ signals a bug. Use float64 for the check, since float32 rounding hides small mistakes, test at a few random points away from kinks (such as the $0$ of a ReLU), and check a handful of coordinates rather than all of them: each one costs two extra forward evaluations.

```check
question: 'A backward pass returns the vector-Jacobian product $\mathbf{v}^\top\mathbf{J}$ for the Jacobian $\mathbf{J} = \begin{pmatrix} 3 & 2 \\ 4 & 1 \end{pmatrix}$ and the seed $\mathbf{v} = (1, 0)$. What does it return?'
choices:
  - '$(3, 2)$, the first row of $\mathbf{J}$'
  - '$(3, 4)$, the first column of $\mathbf{J}$'
  - '$(1, 3)$'
  - '$(4, 1)$, the second row of $\mathbf{J}$'
answer: 0
explanation: 'A row vector times a matrix takes the combination of rows with the weights in $\mathbf{v}$: $1\cdot(3, 2) + 0\cdot(4, 1) = (3, 2)$. Reverse mode therefore returns rows of $\mathbf{J}$, while forward mode (a Jacobian-vector product with seed $(1, 0)^\top$) would return the first column $(3, 4)^\top$.'
```
