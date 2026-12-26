---
slug: generation-loop
title: "A generation loop with no shortcuts"
summary: "Build a tiny transformer in NumPy, generate with it by recomputing everything at each step, and count how quickly the wasted work grows."
estimated_minutes: 30
prerequisites: [tracing-the-forward-pass]
problems: [stable-softmax]
readings:
  - kind: paper
    title: "Formal Algorithms for Transformers"
    authors: ["Mary Phuong", "Marcus Hutter"]
    year: 2022
    where: "arXiv:2207.09238"
    url: "https://arxiv.org/abs/2207.09238"
    level: core
    why: "Precise pseudocode for masked attention and for generating text, to compare with your own version."
---

The best way to understand an optimisation is to build the slow version first. In this lesson you write a complete, very small transformer and generate tokens with it. It has random weights, so its output is nonsense, but every step is the real thing. In the lesson on the KV cache you will make the same model many times faster without changing a single output.

## The model

Save this as `tiny.py`. It needs only NumPy.

```python
import numpy as np

VOCAB, WIDTH, HEADS, LAYERS, MAX_LEN = 1000, 256, 8, 4, 2048
HEAD = WIDTH // HEADS
rng = np.random.default_rng(0)


def matrix(rows, cols):
    return rng.normal(0, 1 / np.sqrt(rows), (rows, cols))


embed = matrix(VOCAB, WIDTH)
position = matrix(MAX_LEN, WIDTH)
layers = [
    {name: matrix(WIDTH, WIDTH) for name in ("query", "key", "value", "out")}
    | {"up": matrix(WIDTH, 4 * WIDTH), "down": matrix(4 * WIDTH, WIDTH)}
    for _ in range(LAYERS)
]


def norm(x):
    return (x - x.mean(-1, keepdims=True)) / x.std(-1, keepdims=True)


def softmax(x):
    e = np.exp(x - x.max(-1, keepdims=True))
    return e / e.sum(-1, keepdims=True)


def split(x):
    """[T, WIDTH] to [HEADS, T, HEAD]."""
    return x.reshape(len(x), HEADS, HEAD).transpose(1, 0, 2)


def join(x):
    """[HEADS, T, HEAD] back to [T, WIDTH]."""
    return x.transpose(1, 0, 2).reshape(x.shape[1], WIDTH)


def attention(layer, x):
    q, k, v = (split(x @ layer[name]) for name in ("query", "key", "value"))
    scores = q @ k.transpose(0, 2, 1) / np.sqrt(HEAD)  # [HEADS, T, T]
    future = np.triu(np.ones((len(x), len(x)), bool), 1)
    scores[:, future] = -np.inf
    return join(softmax(scores) @ v) @ layer["out"]


def feed_forward(layer, x):
    return np.maximum(0, x @ layer["up"]) @ layer["down"]


def forward(tokens):
    x = embed[tokens] + position[: len(tokens)]
    for layer in layers:
        x = x + attention(layer, norm(x))
        x = x + feed_forward(layer, norm(x))
    return norm(x) @ embed.T  # [T, VOCAB]
```

Compare it with the table in the last lesson: embedding, attention, feed-forward, output head. A few details differ from large models, to keep the code short. All heads have their own keys and values, and the feed-forward block has no gate. The output head reuses the embedding table. The position of each token is encoded by adding a vector from a second table, where many recent models rotate the queries and keys instead.

`norm` keeps the numbers in a steady range from layer to layer. Dividing the scores by $\sqrt{\text{HEAD}}$ does the same for the softmax, whose result would otherwise put nearly all weight on one token.

## The mask

A model that predicts the next token must not see it. During training the whole text is present, so attention hides the future by force: before the softmax, every score between a token and a *later* one is set to minus infinity. The softmax turns that into a weight of exactly 0. This is the **causal mask**, and `np.triu(..., 1)` builds it: true above the diagonal, where the key is later than the query.

You can test that it works. Two inputs that agree on their first three tokens must give the same scores at those three positions, whatever follows:

```python
import numpy as np
from tiny import forward

a = forward([5, 17, 42, 8, 99])
b = forward([5, 17, 42, 700, 3])
print(np.allclose(a[:3], b[:3]), np.allclose(a[3:], b[3:]))
```

It prints `True False`. Remember this result, because the cache is built on it: **what the model computes for a token never depends on later tokens**.

```check
question: "In a causal model you append a token to a text of 100 tokens and run the forward pass again. Which of the first 100 rows of keys and values, in any layer, are different from before?"
choices:
  - "All of them, because attention mixes all tokens."
  - "None of them."
  - "Only the last one, because it is next to the new token."
answer: 1
explanation: "With the mask, a token's result depends only on itself and earlier tokens, in every layer. Appending changes nothing for the first 100. Attention does mix tokens, but only from the past into the present."
```

## The loop

Now generate. Each step runs the model on *all* tokens so far, takes the scores after the last one, picks a token and appends it:

```python
import numpy as np
from tiny import forward


def generate(prompt, max_new_tokens, choose, end_token=None):
    tokens = list(prompt)
    processed = 0
    for _ in range(max_new_tokens):
        logits = forward(tokens)[-1]
        processed += len(tokens)
        token = choose(logits)
        if token == end_token:
            break
        tokens.append(token)
    return tokens[len(prompt):], processed


def greedy(logits):
    return int(logits.argmax())


def sampler(temperature, seed):
    rng = np.random.default_rng(seed)

    def choose(logits):
        z = logits / temperature
        p = np.exp(z - z.max())
        return int(rng.choice(len(p), p=p / p.sum()))

    return choose


new, processed = generate([5, 17, 42, 8, 99], 10, greedy)
print(len(new), "tokens,", processed, "processed")
print(generate([5, 17, 42, 8, 99], 10, sampler(1.0, 0))[0] == generate([5, 17, 42, 8, 99], 10, sampler(1.0, 0))[0])
```

It prints `10 tokens, 95 processed`, and then `True`: the same seed gives the same sample. The loop has everything from the last module. `choose` is greedy or samples with a temperature. It stops at an end token or at the limit. Subtracting the largest score before `exp` keeps the exponential from overflowing, and the practice problem asks you to write that softmax yourself.

## Counting the waste

Ten new tokens cost 95 token computations: $5 + 6 + \dots + 14$. In general, a prompt of $p$ tokens and $n$ new ones cost

$$p + (p+1) + \dots + (p+n-1) = np + \frac{n(n-1)}{2}.$$

By the result of the mask test, nearly all of this repeats earlier work. Only $p + n - 1$ *different* tokens ever enter the model, since the last new one is never fed back.

| Prompt | New tokens | Processed by this loop | Different tokens | Ratio |
| --- | --- | --- | --- | --- |
| 5 | 10 | 95 | 14 | 7 |
| 100 | 100 | 14,950 | 199 | 75 |
| 1,000 | 500 | 624,750 | 1,499 | 417 |

The number of tokens processed grows with the square of the answer's length. And that still flatters the loop, because the scores inside one pass are quadratic in the length too.

```check
question: "With this loop, a prompt of 200 tokens and 100 new tokens, how many tokens does the model process in total?"
answer: "24950"
accept: ["24,950", "24 950"]
explanation: "$np + n(n-1)/2 = 100 \\times 200 + 100 \\times 99 / 2 = 20{,}000 + 4{,}950 = 24{,}950$. Only 299 of them are different."
```

## Measuring it

Counts are certain; times depend on your machine. Time single passes at growing lengths:

```python
import time

import numpy as np
from tiny import VOCAB, forward

rng = np.random.default_rng(1)
for length in (128, 256, 512, 1024, 2048):
    tokens = rng.integers(0, VOCAB, length)
    times = []
    for _ in range(3):
        start = time.perf_counter()
        forward(tokens)
        times.append(time.perf_counter() - start)
    print(f"{length:5} tokens  {min(times) * 1000:7.1f} ms")
```

One laptop gave 30, 73, 215, 719 and 2,698 ms. If all the work were proportional to the length, doubling the length would double the time. At first it does a little more than that. By the last step it takes almost four times as long, which is what quadratic growth looks like. This model is narrow, so the quadratic part takes over early: its scores need more FLOPs than its weight matrices from about 1,500 tokens on, against some 27,000 in the example model. The softmax over that square table, which our FLOP counts leave out, adds to it.

Each step of the loop is a full pass over a longer text than the step before. So the user sees every token arrive a little later than the previous one. If you ever watch a server whose tokens slow down steadily as an answer grows, suspect that something is being recomputed.

```check
question: "A home-made server streams 40 tokens a second at the start of an answer and 8 a second after 2,000 tokens. The GPU is not throttling. Which explanation fits best?"
choices:
  - "The temperature is too high."
  - "Each step processes the whole text again, so steps get longer."
  - "The end token is missing from the list."
answer: 1
explanation: "Recomputing everything makes each step cost more as the text grows. Temperature changes which token is picked, not how long a step takes. A missing end token makes the answer too long, but not slower per token."
```

## Summary

- A transformer in miniature is an embedding, repeated attention and feed-forward blocks, and an output head.
- The causal mask makes each token's result independent of everything after it.
- Generating without a cache processes $np + n(n-1)/2$ tokens to produce $n$, although only $p + n - 1$ are different.
- Tokens that arrive ever more slowly are the symptom to look for.

Next: the two phases hidden in this loop, and why they stress different parts of the hardware.
