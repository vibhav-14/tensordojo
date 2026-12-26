---
slug: kv-cache
title: "The key-value cache"
summary: "Add a KV cache to the tiny transformer, prove that it changes nothing in the output, and measure what it saves and what it costs."
estimated_minutes: 30
prerequisites: [prefill-and-decode]
problems: [kv-cache-append]
readings:
  - kind: paper
    title: "Efficiently Scaling Transformer Inference"
    authors: ["Reiner Pope", "Sholto Douglas", "Aakanksha Chowdhery", "Jacob Devlin", "James Bradbury", "Anselm Levskaya", "Jonathan Heek", "Kefan Xiao", "Shivani Agrawal", "Jeff Dean"]
    year: 2022
    where: "arXiv:2211.05102"
    url: "https://arxiv.org/abs/2211.05102"
    level: advanced
    why: "How the cache shapes the cost of attention when a model runs across many chips."
  - kind: paper
    title: "Efficient Memory Management for Large Language Model Serving with PagedAttention"
    authors: ["Woosuk Kwon", "Zhuohan Li", "Siyuan Zhuang", "Ying Sheng", "Lianmin Zheng", "Cody Hao Yu", "Joseph E. Gonzalez", "Hao Zhang", "Ion Stoica"]
    year: 2023
    where: "arXiv:2309.06180"
    url: "https://arxiv.org/abs/2309.06180"
    level: advanced
    why: "Why reserving cache for the longest answer wastes memory, and how a block-based cache avoids it."
---

Two lessons ago you wrote a generation loop that processed 14,950 tokens to produce 100. The mask test showed why nearly all of that was waste: what the model computes for a token never changes when more text follows. Now you will keep those results instead of recomputing them.

## What has to be kept

Look at the last token of a text of $t$ tokens, inside one layer. To compute its attention output you need:

- its own query;
- the keys of tokens $1$ to $t$, written $\mathbf{K}_{1:t}$;
- the values of tokens $1$ to $t$, written $\mathbf{V}_{1:t}$.

You do *not* need the queries of earlier tokens, their scores, or their feed-forward results. Those served only to compute the earlier tokens' own outputs, which are finished.

So the **KV cache** stores two tables in every layer, one of keys and one of values. For each new token you compute its query, key and value, append the key and value to the tables, and let the query attend to all rows. Then the token goes on alone through the feed-forward block.

$$\mathbf{K}_{1:t} = \begin{bmatrix} \mathbf{K}_{1:t-1} \\ \mathbf{k}_t \end{bmatrix}, \qquad \mathbf{o}_t = \text{softmax}\left(\frac{\mathbf{q}_t \mathbf{K}_{1:t}^\top}{\sqrt{d_h}}\right) \mathbf{V}_{1:t}$$

Here $\mathbf{q}_t$ and $\mathbf{k}_t$ are the new token's query and key, $d_h$ is the head size, and $\mathbf{o}_t$ is the output of one head. The practice problem asks you to write exactly this step.

```check
question: "Why is there no need to cache the queries of earlier tokens?"
choices:
  - "They can be recovered from the keys."
  - "A query is used only to compute its own token's output, and those outputs are done."
  - "Queries are the same for all tokens in a layer."
answer: 1
explanation: "Later tokens compare their own query with earlier keys, and average earlier values. Nobody looks at an earlier query again."
```

## The code

This goes next to `tiny.py`, and uses its weights and functions:

```python
import numpy as np
from tiny import HEAD, HEADS, LAYERS, embed, feed_forward, join, layers, norm, position, softmax, split


class Cache:
    def __init__(self, capacity):
        self.keys = np.zeros((LAYERS, HEADS, capacity, HEAD))
        self.values = np.zeros_like(self.keys)
        self.length = 0


def step(tokens, cache):
    """Processes new tokens after those in the cache, and adds them to it."""
    start, end = cache.length, cache.length + len(tokens)
    x = embed[tokens] + position[start:end]
    future = np.triu(np.ones((len(tokens), end), bool), start + 1)
    for i, layer in enumerate(layers):
        y = norm(x)
        q, k, v = (split(y @ layer[name]) for name in ("query", "key", "value"))
        cache.keys[i, :, start:end] = k
        cache.values[i, :, start:end] = v
        scores = q @ cache.keys[i, :, :end].transpose(0, 2, 1) / np.sqrt(HEAD)
        scores[:, future] = -np.inf
        x = x + join(softmax(scores) @ cache.values[i, :, :end]) @ layer["out"]
        x = x + feed_forward(layer, norm(x))
    cache.length = end
    return norm(x) @ embed.T


def generate_cached(prompt, max_new_tokens):
    cache = Cache(len(prompt) + max_new_tokens)
    logits = step(prompt, cache)[-1]  # prefill
    new = [int(logits.argmax())]
    while len(new) < max_new_tokens:
        logits = step(new[-1:], cache)[-1]  # decode
        new.append(int(logits.argmax()))
    return new
```

Save it as `cached.py`. Three details deserve a second look.

**One function serves both phases.** With an empty cache and the whole prompt, `step` is the forward pass from before. With one token it is a decode step. It also works for anything in between, such as a prompt in chunks.

**Positions continue.** The new token's position is `cache.length`, not 0.

**The mask is a rectangle.** Rows are the new tokens, columns are all tokens in view. New token number $r$ (counting from 0) stands at position `start + r`, so everything from column `start + r + 1` on is the future. For a single token nothing is masked.

## Prove it changes nothing

An optimisation needs a correctness check before a speed test. Compare the scores with those of the plain forward pass, and cut the text in awkward places on purpose:

```python
import numpy as np
from cached import Cache, step
from tiny import VOCAB, forward

tokens = np.random.default_rng(1).integers(0, VOCAB, 120)
cache = Cache(120)
pieces = [step(tokens[a:b], cache) for a, b in ((0, 50), (50, 51), (51, 120))]
print(np.abs(np.vstack(pieces) - forward(tokens)).max())
```

The largest difference is about $2 \times 10^{-15}$, which is rounding in 64-bit arithmetic. It is not exactly zero, since matrix products of different shapes add up numbers in a different order.

With the 16-bit numbers of real models the rounding is far larger. If two candidate tokens have almost equal scores, greedy decoding can then pick a different one with and without a cache, and the texts part ways from there. So compare scores within a tolerance. Identical text is a good sign, but a different text is not proof of a bug.

```check
question: "A colleague's cache gives the right first token and nonsense from the second on. Which mistake explains this best?"
choices:
  - "The softmax overflows."
  - "Decode steps use position 0 instead of the cache length."
  - "The cache was allocated with too much capacity."
answer: 1
explanation: "Prefill starts at position 0 anyway, so the first token is right. Every decode step then claims to be at the start of the text. Spare capacity is harmless as long as only the filled part is read, and an overflowing softmax would spoil the first token too."
```

## Measure it

```python
import time

import numpy as np
from cached import generate_cached
from tiny import VOCAB, forward


def generate_plain(prompt, max_new_tokens):
    tokens = list(prompt)
    for _ in range(max_new_tokens):
        tokens.append(int(forward(tokens)[-1].argmax()))
    return tokens[len(prompt):]


prompt = list(np.random.default_rng(1).integers(0, VOCAB, 200))
start = time.perf_counter()
plain = generate_plain(prompt, 100)
middle = time.perf_counter()
cached = generate_cached(prompt, 100)
end = time.perf_counter()
print(plain == cached, f"{middle - start:.2f} s without, {end - middle:.2f} s with a cache")
```

One laptop printed `True 7.38 s without, 0.35 s with a cache`: 21 times faster, with the same 100 tokens.

By the count of tokens you might have hoped for more. The plain loop processes $200 \times 100 + 4950 = 24{,}950$ tokens and the cached one $200 + 99 = 299$, a factor of 83. The rest is lost because one token at a time is an inefficient way to use a processor, for the reasons in the last lesson. The plain loop wastes most of its work, but does it in large, fast matrix products.

| Work for one new token at length $t$ | Without a cache | With a cache |
| --- | --- | --- |
| Tokens through the weight matrices | $t$ | 1 |
| Attention scores per head | $t^2$ | $t$ |

Notice that a step with a cache still grows with $t$, because the query meets every stored key. It grows gently, and it is what remains when all repetition is gone.

Libraries switch the cache on by default. With a real model you can see the difference with `model.generate(**inputs, max_new_tokens=100, use_cache=False)`, which turns it off.

## What it costs

The cache trades memory for time. In the tiny model, each token stores 4 layers × 8 heads × 32 numbers, twice (keys and values), at 8 bytes each: 16,384 bytes. For 300 tokens that is 4.9 MB.

`Cache` reserves room for the longest possible answer before it starts. The simple alternative is to join the new row to the old table at every step. That copies the whole table each time, and for a moment needs memory for both copies. Reserving avoids the copies, but wastes the room that short answers never use. How to get the best of both is a major topic of the serving modules.

```check
question: "A request reserved room for a prompt of 200 tokens and 1,000 new ones, and stopped after 40 new tokens. About what share of the reserved cache was never used?"
choices:
  - "4 percent"
  - "20 percent"
  - "80 percent"
answer: 2
explanation: "It reserved 1,200 rows and filled $200 + 39 = 239$ (the last token is never fed back). About 961 of 1,200, or 80 percent, stayed empty."
```

## What makes a cache invalid

A cached row is correct only for the exact tokens before it. This has consequences you will meet in practice:

- **Changing an early token** makes every later row wrong. Editing the first line of a prompt means a new prefill from that point on.
- **Cutting off the end** is fine. The rows for the first 100 tokens remain right if token 101 changes. To go back, set the length to 100.
- **Two prompts with the same beginning** have the same rows there, so a server can share them. This is called prefix caching.
- **A different model**, even a fine-tuned version of the same one, needs its own cache.
- **Mixing up requests** is the dangerous bug. If one user's cache is reused for another, the answer can leak what the first one wrote. Reset or replace the cache for every request.

```check
question: "A chat application puts the current time, to the second, in the first line of every prompt. The conversation so far follows. What does this do to reusing the cache from the previous turn?"
choices:
  - "Nothing, because the conversation text is the same."
  - "Only the first line has to be processed again."
  - "Everything from the changed time on has to be processed again."
answer: 2
explanation: "Every key and value depends on all earlier tokens, so a change in the first line invalidates all rows after it. Put things that change at the end of the prompt, or leave them out."
```

## Summary

- For each layer, keep the keys and values of all tokens so far; nothing else is needed again.
- Prefill fills the cache, and each decode step adds one row and lets one query attend to all rows.
- Check a cache by comparing scores with an uncached pass, within a tolerance, for several ways of cutting the text.
- Work per new token drops from the whole text to a single token plus a scan of the cache.
- A row depends on everything before it, so only a shared beginning can be reused.

Next: how much memory the cache takes, and how many users that leaves room for.
