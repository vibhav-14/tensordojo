---
slug: how-to-read-maths
title: "Reading mathematics like a practitioner"
summary: "Learn how mathematical writing is organised into definitions, statements and arguments, which kinds of equals sign exist, and how to read a dense formula aloud one piece at a time."
estimated_minutes: 15
notation: [defined-as, approximately-equal, identically-equal, proportional-to, vector-bold, matrix-bold, calligraphic-set]
---

Mathematical text is not read like a story. It is closer to a manual: short, exact and dense, with every symbol doing a job. Readers who skim it at story speed miss the one sentence that mattered. This lesson shows how the writing is organised and gives you a routine for reading a formula without getting lost, which is the skill every later lesson builds on.

## Three kinds of paragraph

Almost every passage in a maths text is one of three things.

- A **definition** gives a name to something. "A set is *finite* if it has a whole number of members" is a definition. A definition cannot be true or false. It is an agreement about vocabulary, and from then on the word means exactly that.
- A **statement** claims something that is true, such as "every non-empty finite set of real numbers has a largest member". Statements are called theorems when they are important, lemmas when they are stepping stones, and corollaries when they follow quickly from another statement.
- An **argument** (a proof) explains why a statement is true, using only definitions and earlier statements.

Examples sit beside all three. They are not part of the logic, but they are where understanding happens, so work them with a pencil.

When a paper says "we call a classifier *calibrated* if ...", that sentence is a definition. Nothing needs to be checked. When it says "gradient descent converges if the step size is small enough", that is a statement, and you should ask what "small enough" means and where the proof uses it.

## Variables, constants and parameters

A symbol such as $x$ is a **variable** when it stands for any member of some set. In "for every real number $x$, $x^2 \ge 0$" the letter $x$ has no fixed value. A **constant** is a symbol with one fixed value, like $\pi$. A **parameter** sits in between: it is fixed during one discussion and free from one discussion to the next. In the family of functions $f(x) = ax + b$, the letters $a$ and $b$ are parameters. For a given line they are fixed numbers, but a different line has different ones. Machine learning is mostly the business of choosing good parameters.

Always ask of each symbol: what set does it come from, and is it fixed or free? Good papers answer the first question before using the symbol. If the text does not, search backwards for the sentence that does.

## Many kinds of "equals"

The sign $=$ is only the first of several relatives, and mixing them up causes real confusion.

| Symbol | Reading | Meaning |
|---|---|---|
| $a = b$ | equals | the two sides are the same object |
| $a := b$ | is defined to be | introduces the name $a$ for $b$ |
| $a \equiv b$ | is identically equal to | equal for every allowed value of the variables |
| $a \approx b$ | is approximately equal to | close, not exact |
| $a \propto b$ | is proportional to | $a = c\,b$ for a constant $c$ |

The sentence $f(x) := 3x + 1$ introduces a function, while $f(2) = 7$ is a fact about it. The relation $\approx$ should come with a stated accuracy: $\pi \approx 3.14$ is fine, but a model's loss being "$\approx 0.3$" tells you little without the rounding. The proportional sign is common in probability, where $p(x) \propto e^{-x^2}$ gives the unnormalised score $e^{-x^2}$, which is enough to describe the shape of $p$, and the constant that makes the probabilities add up to $1$ is left implicit.

One more symbol appears in the next example: $\sum_{i=1}^{n}$ means "add up the expression that follows, once for each $i$ from $1$ to $n$". A later lesson in this module covers it properly.

```check
question: 'A paper writes $\mathcal{L}(\theta) := \tfrac{1}{n} \sum_{i=1}^{n} (y_i - \hat{y}_i)^2$. What does the sign $:=$ tell you?'
choices:
  - 'It states a fact that the paper will go on to prove.'
  - 'It introduces the name $\mathcal{L}(\theta)$ for the expression on the right.'
  - 'The two sides are only approximately equal.'
  - 'The two sides are equal for every value of $\theta$ only by coincidence.'
answer: 1
explanation: 'The colon marks the side being defined. Nothing is claimed and nothing needs proving: from this line on, $\mathcal{L}(\theta)$ simply means the mean of the squared errors.'
```

## Typographic conventions

The shape of a letter often tells you its type before you have read the definition. This course follows the usual habits:

- A plain italic lowercase letter ($x$, $a$, $\lambda$) is a **scalar**, a single number.
- A bold lowercase letter ($\mathbf{x}$, $\mathbf{w}$) is a **vector**, a list of numbers, with entries $x_1, x_2, \dots$.
- A bold capital letter ($\mathbf{A}$, $\mathbf{W}$) is a **matrix**, a rectangular table, with entries $A_{ij}$.
- A calligraphic capital ($\mathcal{S}$, $\mathcal{D}$, $\mathcal{Y}$) is a **set**, often a collection with a special role such as a data set or a label set.

Authors are not perfectly consistent, and many papers drop the bold. So treat the typography as a hint to be confirmed, not as a rule. In $\mathbf{w}^\top \mathbf{x} + b$, the typography suggests two vectors and one scalar, and you should check that against the paper's own notation section.

## A routine for reading a formula

Take the mean squared error from the check above, and read it as you would read a sentence.

1. **Find the head.** What is the formula defining, or claiming? Here it defines $\mathcal{L}(\theta)$, a loss that depends on parameters $\theta$.
2. **Name every symbol and its type.** $n$ is the number of examples, $y_i$ and $\hat{y}_i$ are the true and predicted values for example $i$, and $i$ is an index that runs from $1$ to $n$. The prediction is $\hat{y}_i = f_\theta(x_i)$, the output of the model on input $x_i$, which is where $\theta$ enters.
3. **Read from the inside out.** $y_i - \hat{y}_i$ is the error on one example. Squaring makes it non-negative. The sum adds the squared errors over all examples. The factor $\tfrac{1}{n}$ turns the total into an average.
4. **Say it in plain words.** "The loss is the average squared error over the training examples."
5. **Test it on tiny numbers.** With $n = 2$, targets $(1, 3)$ and predictions $(2, 3)$, the squared errors are $1$ and $0$, so the loss is $\tfrac{1}{2}(1 + 0) = 0.5$.

Step 5 is the one people skip and the one that catches misreadings. If you cannot evaluate a formula on a case small enough to do by hand, you have not understood it yet.

```check
question: 'Using the routine above, evaluate $\tfrac{1}{n} \sum_{i=1}^{n} (y_i - \hat{y}_i)^2$ for $n = 3$, $y = (2, 4, 6)$ and $\hat{y} = (2, 5, 4)$.'
answer: "5/3"
accept: ["1.67", "1.6667", "1.667", "1 2/3", "5 / 3"]
explanation: 'The errors are $0$, $-1$ and $2$, so the squared errors are $0$, $1$ and $4$. Their sum is $5$, and dividing by $n = 3$ gives $\tfrac{5}{3}$, about $1.67$.'
```

## Reading a sentence with a formula inside

Prose and symbols are mixed freely, and the prose carries the logic. Look at "Let $f: \mathbb{R}^d \to \mathbb{R}$ be differentiable and let $\mathbf{x} \in \mathbb{R}^d$." The word "Let" introduces symbols: $f$ is a function from $d$-dimensional real vectors to real numbers, and $\mathbf{x}$ is one such vector. Nothing is claimed yet. The words "for every", "there exists", "if" and "then" are the skeleton of a claim, and later lessons give them their own symbols.

A useful habit is to keep a short list beside you while you read a paper: each new symbol, its type, and where it was introduced. A page of dense maths that takes twenty minutes to read the first time is normal, and the second pass takes two.

```check
question: 'In "$p(x) \propto e^{-x^2}$", which statement about $p$ is correct?'
choices:
  - '$p(x)$ equals $e^{-x^2}$ exactly.'
  - '$p(x)$ equals $c \, e^{-x^2}$ for some constant $c$ that does not depend on $x$.'
  - '$p(x)$ is only approximately $e^{-x^2}$ and the error is unknown.'
  - '$p(x)$ is defined to be $e^{-x^2}$.'
answer: 1
explanation: 'Proportional means equal up to a constant factor. It is weaker than $=$ (the constant may differ from $1$) and different from $\approx$ (the relation is exact once $c$ is chosen).'
```

## Where this shows up

Every model description, loss and update rule you meet later is written with these conventions. Reading the symbols correctly is what lets you move from a formula in a paper to the NumPy that computes it. The next lesson looks at the number systems those symbols draw their values from.
