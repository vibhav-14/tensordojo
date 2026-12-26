---
slug: tracing-the-forward-pass
title: "Tracing the forward pass"
summary: "Follow the shapes through one pass of a language model, work out what each part costs, and check the answer by timing the parts of a real model."
estimated_minutes: 25
prerequisites: [serving-over-http]
notation: [ie-flops]
readings:
  - kind: paper
    title: "Formal Algorithms for Transformers"
    authors: ["Mary Phuong", "Marcus Hutter"]
    year: 2022
    where: "arXiv:2207.09238"
    url: "https://arxiv.org/abs/2207.09238"
    level: core
    why: "Every part of a transformer as precise pseudocode with shapes, so nothing is left to guess."
  - kind: paper
    title: "Attention Is All You Need"
    authors: ["Ashish Vaswani", "Noam Shazeer", "Niki Parmar", "Jakob Uszkoreit", "Llion Jones", "Aidan N. Gomez", "Lukasz Kaiser", "Illia Polosukhin"]
    year: 2017
    where: "arXiv:1706.03762"
    url: "https://arxiv.org/abs/1706.03762"
    level: core
    why: "The paper that introduced the transformer, with the original reasoning behind heads and scaling."
---

So far the model has been a box: tokens go in, scores come out. To make it faster you need to know what is inside, and above all which parts cost the most. This lesson follows one **forward pass**, a single trip of some tokens through the model, first on paper and then with a stopwatch.

We use the example model from the earlier modules: 32 layers, vectors of 4,096 numbers, 32 attention heads of size 128, of which 8 are key-value heads, a feed-forward size of 14,336 and a vocabulary of 128,000.

## The route

Call the number of tokens in the input $T$. A forward pass has four kinds of work.

1. **Embedding.** Each token id picks one row from a table. Out comes one vector of 4,096 numbers per token.
2. **Attention**, once per layer. Each token collects information from itself and the tokens before it.
3. **Feed-forward**, once per layer. Each token's vector is processed on its own: made wider, passed through a simple nonlinear function, and made narrow again. Our example uses a common *gated* form, where the vector is widened twice, by two matrices, and one result is multiplied by the other.
4. **Output head.** Each vector is compared with every entry of the vocabulary, which gives one score per possible next token.

Attention and feed-forward each *add* their result to the vector they received. So the shape between layers never changes: it is $[T, 4096]$ from the embedding to the output head. The interesting shapes are inside.

| Stage | Shape of the result |
| --- | --- |
| Token ids | $[T]$ |
| Embedding | $[T, 4096]$ |
| Queries, split into heads | $[32, T, 128]$ |
| Keys and values, split into heads | $[8, T, 128]$ each |
| Attention scores | $[32, T, T]$ |
| Attention result | $[T, 4096]$ |
| Inside the feed-forward block | $[T, 14336]$ |
| Feed-forward result | $[T, 4096]$ |
| Output head | $[T, 128000]$ |

## Attention in one paragraph

Attention first multiplies each token's vector by three weight matrices. The results are a **query** (what this token is looking for), a **key** (what it can be found by) and a **value** (what it hands over). The dot product of one token's query with another token's key is a score. A softmax turns a token's scores into weights that add up to 1, and the token receives the weighted average of the values. **Heads** do this several times side by side, each on its own slice of the numbers. A fourth matrix mixes the heads' results. Here four query heads share one key-value head, which saves memory. We come back to that at the end of the module.

Notice the one shape in the table that contains $T$ twice. The table of scores has a row and a column for every token, so that part grows with the square of the length. (Scores against later tokens are then hidden, as the next lesson shows.)

## Counting the work

Multiplying one vector by an $a \times b$ matrix takes $ab$ multiplications and about as many additions, so about $2ab$ FLOPs. For **one token**:

- **Attention matrices.** Queries and output are $4096 \times 4096$, keys and values $4096 \times 1024$. That is 41.9 million weights, or 83.9 MFLOP in each layer and 2.7 GFLOP in all 32.
- **Feed-forward.** Three matrices of $4096 \times 14336$ (two to widen, one to narrow) hold 176.2 million weights: 352.3 MFLOP per layer, 11.3 GFLOP in total.
- **Output head.** One matrix of $4096 \times 128000$: 1.05 GFLOP.

Together this is 15.0 GFLOP, a little below the 16 GFLOP that the rule "twice the parameter count" gives. The difference is the embedding table, which has parameters but only looks up a row.

The scores are left. A token's query meets $T$ keys, and then $T$ values are averaged. Over all heads each of those takes about $2 \times 4096 \times T$ FLOPs, so the pair costs $16{,}384\,T$ per layer:

| Tokens in view | Scores and averages, all layers | Share of the layers' work |
| --- | --- | --- |
| 1,000 | 0.5 GFLOP | 4 percent |
| 4,000 | 2.1 GFLOP | 13 percent |
| 8,000 | 4.2 GFLOP | 23 percent |

So multiplication by weight matrices dominates at ordinary lengths, and the quadratic part matters for long inputs. People often say that attention is the expensive part of a transformer. For this model the feed-forward blocks do about four times the work of the attention matrices.

```check
question: "In the example model with a short input, one engineer makes the feed-forward blocks twice as fast, and another makes the attention matrices twice as fast. Going only by FLOPs, who saves more?"
choices:
  - "The attention engineer, because attention is quadratic in the length."
  - "The feed-forward engineer, because those blocks do about four times as much arithmetic."
  - "Both save the same, since each layer has one of each."
answer: 1
explanation: "Per token, feed-forward takes 11.3 GFLOP and the attention matrices 2.7. Halving the first saves 5.6 GFLOP and halving the second saves 1.3. The quadratic part of attention is only a few percent for a short input."
```

## A cheap trick at the end

The output head's result has the shape $[T, 128000]$. For a prompt of 4,000 tokens in 32-bit numbers that is $4000 \times 128000 \times 4$ bytes, about 2 GB, on a card with 8 GB left beside the weights. But to generate, you need only the scores after the *last* token. Libraries therefore apply the output head to the last position alone. If you call a model directly, look for that option. Scoring every position is right for training and for measuring how likely a text is, not for generation.

```check
question: "How many numbers does the output head produce for a prompt of 500 tokens if only the last position is scored, with a vocabulary of 128,000?"
answer: "128000"
accept: ["128,000", "128 000", "128k"]
explanation: "One position gives one score per vocabulary entry. Scoring all 500 positions would give 64 million numbers, and generation would throw away all but the last 128,000."
```

## Now with a stopwatch

FLOPs are an estimate. To see where time goes, PyTorch lets you attach **hooks**: functions that run just before and just after a part of the model. This program uses the `model` and `tokenizer` you loaded in the last module:

```python
import time
from collections import defaultdict

import torch

seconds, shapes = defaultdict(float), {}


def now():
    if torch.cuda.is_available():
        torch.cuda.synchronize()  # wait until the GPU has finished what it was given
    return time.perf_counter()


def watch(name, part):
    def before(part, args):
        part.started = now()

    def after(part, args, output):
        seconds[name] += now() - part.started
        shapes[name] = tuple((output[0] if isinstance(output, tuple) else output).shape)

    return [part.register_forward_pre_hook(before), part.register_forward_hook(after)]


hooks = watch("embedding", model.model.embed_tokens) + watch("output head", model.lm_head)
for layer in model.model.layers:
    hooks += watch("attention", layer.self_attn) + watch("feed-forward", layer.mlp)

ids = torch.randint(0, model.config.vocab_size, (1, 1000), device=model.device)
with torch.inference_mode():
    model(ids, logits_to_keep=1)  # warm-up
    seconds.clear()
    model(ids, logits_to_keep=1)
for hook in hooks:
    hook.remove()

for name, value in seconds.items():
    print(f"{name:12} {value * 1000:8.2f} ms   {value / sum(seconds.values()):4.0%}   {shapes[name]}")
```

The part names follow a common layout. If yours differ, `print(model)` shows them. The shapes have an extra 1 in front, because models accept a *batch* of several inputs and this batch has one. `logits_to_keep=1` is the trick from the last section, so the output head shows one position instead of 1,000.

To follow memory as well, call `torch.cuda.reset_peak_memory_stats()` in `before`, and print two numbers in `after`: `torch.cuda.max_memory_allocated()`, the peak while that part ran, and `torch.cuda.memory_allocated()`, what is still held once it has finished. The peak is higher, because each part needs room for intermediate results such as the $[T, 14336]$ tensor, which are freed as soon as nothing needs them. The second number climbs a little with every attention block. Those are the keys and values, which the library keeps for later. The lesson on the KV cache explains why.

## Reading the result with care

Your percentages will not match the FLOP shares exactly, and the differences teach you something.

- **The stopwatch disturbs the run.** `synchronize` makes the CPU wait for the GPU, which it normally does not. The total grows, and small parts look bigger than they are. Without the call you would time only how fast Python hands out work.
- **FLOPs are not time.** Small operations such as normalisation do little arithmetic but still move data and have a fixed cost to start. Attention also reshapes and copies.
- **Optimised kernels change the balance.** Libraries often compute scores, softmax and average in one fused operation that never stores the $[32, T, T]$ scores.
- **One run is noise.** Repeat, and report the median.

Then change one thing at a time. Run with 1 token instead of 1,000, and the time per token goes up enormously. That is not a flaw of the measurement. It is the subject of the lesson after next.

```check
question: "You remove `torch.cuda.synchronize()` from the timing code, and suddenly every part seems to take a fraction of a millisecond. What happened?"
choices:
  - "The model became faster because nothing waits any more."
  - "The clock now measures how long it takes to queue the work, not to do it."
  - "The GPU is skipping operations whose results are not printed."
answer: 1
explanation: "GPU calls return as soon as the work is queued. Without waiting, the clock stops long before the GPU has finished. The run as a whole may be slightly faster without the waits, but the times per part mean nothing."
```

## Summary

- Between layers the shape is always tokens by model width; the only quadratic shape is the attention scores.
- Multiplying by weight matrices does most of the work, and in a typical model most of that is in the feed-forward blocks.
- Score only the last position when generating.
- Hooks time the parts of a real model, if you wait for the GPU before reading the clock.
- A stopwatch and a FLOP count answer different questions, so use both.

Next: writing the generation loop from scratch, in the slowest way that works.
