---
slug: functions-and-mappings
title: "Functions and mappings"
summary: "Read a function's signature, tell its codomain from its image, combine inputs with the Cartesian product, compose functions in the right order and recognise when a function can be inverted."
estimated_minutes: 25
prerequisites: [reading-set-notation]
problems: [sigmoid, leaky-relu]
labs: [activation-explorer]
notation: [element-of, set-builder, cartesian-product, real-numbers]
---

A function is a rule that sends each member of one set to exactly one member of another. Models, losses, activations and metrics are all functions, and a paper usually announces one with a single line such as $f: \mathbb{R}^d \to \mathbb{R}$. This lesson shows how to read that line and the vocabulary around it.

## Domain, codomain and the arrow

$$f: A \to B$$

reads "$f$ is a function from $A$ to $B$". $A$ is the **domain**, the set of allowed inputs. $B$ is the **codomain**, the set the outputs are promised to lie in. The rule must give exactly one output for every input in $A$: no input may be left out, and no input may produce two different outputs.

To say what the rule is, authors either write a formula, $f(x) = 2x + 1$, or use the "maps to" arrow:

$$f: \mathbb{R} \to \mathbb{R}, \qquad x \mapsto 2x + 1$$

The plain arrow $\to$ connects sets; the barred arrow $\mapsto$ connects an input to its output. Read the second part as "$x$ maps to $2x + 1$".

### Worked example: the sigmoid

The logistic sigmoid is usually introduced as

$$\sigma: \mathbb{R} \to (0, 1), \qquad \sigma(x) = \frac{1}{1 + e^{-x}}$$

The domain is every real number. Since $e^{-x}$ is positive for every $x$, the denominator is always greater than $1$ and the formula never breaks. The codomain $(0, 1)$, the open interval of numbers strictly between $0$ and $1$, is a promise about the outputs: because the denominator exceeds $1$ the fraction stays below $1$, and because everything is positive it stays above $0$. That promise is what lets you read a sigmoid output as a probability.

## Image and range

The codomain is what the author promises; the **image**, also called the range, is what the function actually produces:

$$f(A) = \{f(x) \mid x \in A\}$$

This is set-builder notation from the earlier lesson on reading sets, with a transformation applied to each candidate. For $g: \mathbb{R} \to \mathbb{R}$ with $g(x) = x^2$, the codomain is $\mathbb{R}$ but the image is $[0, \infty)$, because a square is never negative. You can also take the image of a smaller set: $g(\{-2, 1, 2\}) = \{1, 4\}$, since $-2$ and $2$ land on the same output.

```check
question: 'For $\operatorname{ReLU}: \mathbb{R} \to \mathbb{R}$, $x \mapsto \max(0, x)$, which set is the image?'
choices:
  - '$\mathbb{R}$'
  - '$(0, \infty)$'
  - '$[0, \infty)$'
  - '$\{0, 1\}$'
answer: 2
explanation: 'Negative inputs map to $0$ and every non-negative $x$ maps to itself, so the outputs are exactly the non-negative reals. The interval is closed at $0$ because $\operatorname{ReLU}(0) = 0$ is one of the outputs.'
```

## Functions of several inputs

A loss takes a prediction and a target; a layer takes an input vector and a weight matrix. The **Cartesian product** packages several inputs into one domain: $A \times B$ is the set of all ordered pairs $(a, b)$ with $a \in A$ and $b \in B$. So

$$L: \mathbb{R} \times \mathbb{R} \to [0, \infty), \qquad (\hat{y}, y) \mapsto (\hat{y} - y)^2$$

describes the squared error: it takes a pair of real numbers and returns a non-negative one. $\mathbb{R}^d$ is shorthand for the product of $d$ copies of $\mathbb{R}$, the set of all lists of $d$ real numbers. A linear model with weights $w \in \mathbb{R}^d$ is then a function $f_w: \mathbb{R}^d \to \mathbb{R}$; the subscript says that $w$ is held fixed while the input varies.

## Piecewise definitions

Some functions use different formulas on different parts of the domain. The leaky ReLU with slope $\alpha$ is

$$
f_\alpha(x) =
\begin{cases}
x & \text{if } x > 0 \\
\alpha x & \text{otherwise}
\end{cases}
$$

The conditions must cover the whole domain without overlapping, so that every input still gets exactly one output. Here "otherwise" means $x \le 0$, which together with $x > 0$ covers all of $\mathbb{R}$. Use the lab to move an input along the axis and read each activation's output and slope there. Then drag the leaky slope and watch only the negative half of that curve change.

```lab
key: activation-explorer
```

## Composition

Networks are built by feeding one function's output into the next. The **composition** $g \circ f$, read "$g$ after $f$", is the function $x \mapsto g(f(x))$: apply $f$ first, then $g$. It only makes sense when every output of $f$ is an allowed input of $g$, that is, when the image of $f$ lies inside the domain of $g$.

Order matters. With $f(x) = x + 1$ and $g(x) = x^2$:

$$(g \circ f)(3) = g(4) = 16 \qquad (f \circ g)(3) = f(9) = 10$$

A two-layer network $h(x) = W_2\,\phi(W_1 x)$ is a composition of three functions: multiply by $W_1$, apply the activation $\phi$ to each entry, multiply by $W_2$. Reading the formula from the inside out gives the order in which they run.

```check
question: 'Let $f(x) = 2x$ and $g(x) = x - 3$. What is $(f \circ g)(5)$?'
answer: "4"
explanation: 'Apply $g$ first: $g(5) = 2$. Then apply $f$: $f(2) = 4$. The other order, $(g \circ f)(5) = g(10) = 7$, gives a different answer.'
```

## Injective, surjective, bijective

Three words describe how a function covers its codomain:

- **Injective**, or one-to-one: different inputs always give different outputs. The sigmoid is injective; $x \mapsto x^2$ on $\mathbb{R}$ is not, since $-2$ and $2$ collide.
- **Surjective**, or onto: the image is the whole codomain. $\sigma: \mathbb{R} \to (0, 1)$ is surjective, because every number strictly between $0$ and $1$ is the sigmoid of some real number.
- **Bijective**: both at once. A bijection can be undone: it has an **inverse** $f^{-1}: B \to A$ with $f^{-1}(f(x)) = x$ for every $x$. The inverse of the sigmoid is the logit, $\sigma^{-1}(p) = \log \frac{p}{1 - p}$, which turns a probability back into a score.

When you implement these functions in the practice problems, domain and codomain become concrete: which inputs your code must accept, and which range its outputs must stay in, even for extreme inputs.
