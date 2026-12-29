---
slug: prefill-and-decode
title: "Prefill and decode"
summary: "Reading a prompt and writing an answer use the hardware in opposite ways. Learn to tell which one limits a workload, and how much time each will take."
estimated_minutes: 20
prerequisites: [generation-loop]
problems: [decode-time-lower-bound, arithmetic-intensity]
readings:
  - kind: paper
    title: "Roofline: An Insightful Visual Performance Model for Multicore Architectures"
    authors: ["Samuel Williams", "Andrew Waterman", "David Patterson"]
    year: 2009
    where: "Communications of the ACM, volume 52, issue 4"
    url: "https://doi.org/10.1145/1498765.1498785"
    level: core
    why: "Where the picture of memory-bound and compute-bound work comes from, explained by its authors."
  - kind: paper
    title: "Efficiently Scaling Transformer Inference"
    authors: ["Reiner Pope", "Sholto Douglas", "Aakanksha Chowdhery", "Jacob Devlin", "James Bradbury", "Anselm Levskaya", "Jonathan Heek", "Kefan Xiao", "Shivani Agrawal", "Jeff Dean"]
    year: 2022
    where: "arXiv:2211.05102"
    url: "https://arxiv.org/abs/2211.05102"
    level: advanced
    why: "Analytical cost models for generating with very large models, including how prefill and decode differ."
  - kind: paper
    title: "Taming Throughput-Latency Tradeoff in LLM Inference with Sarathi-Serve"
    authors: ["Amey Agrawal", "Nitin Kedia", "Ashish Panwar", "Jayashree Mohan", "Nipun Kwatra", "Bhargav S. Gulavani", "Alexey Tumanov", "Ramachandran Ramjee"]
    year: 2024
    where: "arXiv:2403.02310"
    url: "https://arxiv.org/abs/2403.02310"
    level: frontier
    why: "How splitting long prefills into chunks keeps other users' streams from stalling."
---

Send a long document to a language model and you wait a moment, then words arrive at a steady pace. The wait and the pace come from two different phases. **Prefill** reads the prompt. **Decode** writes the answer. They run the same layers with the same weights, yet one is limited by arithmetic and the other by memory.

This lesson assumes one thing that the next lesson builds: after a token has been processed, the model keeps what attention needs from it (its keys and values, together the **KV cache**), so no token is processed twice.

## Two phases

**Prefill.** All prompt tokens are known in advance. Thanks to the causal mask, one forward pass can process them together, exactly as in the last lesson. It fills the cache, and the scores after the last prompt token give the first new token.

**Decode.** The next token depends on the one before it, so the rest must be produced one at a time. Each step feeds in a single token, reads the cache for everything earlier, and gives one new token.

Write $T_{\text{prompt}}$ for the number of prompt tokens and $T_{\text{out}}$ for the number of generated ones. A request then takes one prefill pass and $T_{\text{out}} - 1$ decode steps, because prefill already delivers the first new token.

```check
question: "A request has a prompt of 300 tokens and generates 50. How many decode steps does it take?"
answer: "49"
explanation: "Prefill processes the 300 prompt tokens and yields the first new token. The other 49 each need a decode step."
```

## Why they behave differently

Every pass has to bring all the weights from memory to the processor once. What changes is how much arithmetic is done with each weight while it is there.

Take the example accelerator and model from the lesson on inference arithmetic: 100 TFLOP/s, 1,000 GB/s, 16 GB of weights and about 16 GFLOP per token. Reading the weights takes at least 16 ms. The arithmetic takes at least 0.16 ms for each token in the pass. The pass cannot be faster than the larger of the two (this uses the rounded rule of two FLOPs per parameter, so take it as an estimate good to about 10 percent):

| Tokens in the pass | Reading weights | Arithmetic | Lower bound | Per token |
| --- | --- | --- | --- | --- |
| 1 | 16 ms | 0.16 ms | 16 ms | 16 ms |
| 10 | 16 ms | 1.6 ms | 16 ms | 1.6 ms |
| 100 | 16 ms | 16 ms | 16 ms | 0.16 ms |
| 1,000 | 16 ms | 160 ms | 160 ms | 0.16 ms |

One token at a time is **memory-bound**: the processor is busy for 1 percent of the time and waits for weights during the rest. From 100 tokens on, the pass is **compute-bound**, and each extra token costs its full 0.16 ms.

In terms of arithmetic intensity, a pass over $n$ tokens does $n$ FLOPs for each byte of weights in this model, since each 2-byte weight takes part in $2n$ operations. The device balances at 100 FLOPs per byte. So decoding one request sits at 1, far below, and a 1,000-token prefill at 1,000, far above.

This is why the same change can help one phase and do nothing for the other. More memory bandwidth, or smaller weights, speeds up decoding a single request. More FLOP/s speeds up long prefills.

```check
question: "You move the example model to an accelerator with twice the FLOP/s and the same memory bandwidth. What happens to the lower bounds for a single request with a 4,000-token prompt?"
choices:
  - "Both the wait for the first token and the time per token halve."
  - "The wait for the first token halves; the time per later token stays the same."
  - "The time per later token halves; the wait for the first token stays the same."
answer: 1
explanation: "Prefilling 4,000 tokens is compute-bound: 640 ms becomes 320 ms, still above the 16 ms for reading weights. A decode step is memory-bound at about 16 ms, and the extra FLOP/s just wait."
```

## What the user feels

The two phases match the two latencies that you measured from the client in the last module:

- **Time to first token** contains the prefill, along with any queueing and network time. It grows with the prompt.
- **Time per later token** is a decode step. It hardly depends on the prompt, except that a longer cache has to be read.

How much is that last part? Our model stores 131,072 bytes of keys and values per token. With 8,000 tokens in view a step reads about 1.05 GB of cache in addition to 16 GB of weights, so the bound moves from 16 to about 17 ms.

## Which phase dominates?

Put the two bounds together for some typical requests, each running alone. The decode times include reading the cache, which adds up to 1 ms per step:

| Workload | Prompt | Output | Prefill | Decode | Prefill share |
| --- | --- | --- | --- | --- | --- |
| Chat | 500 | 500 | 0.08 s | 8.03 s | 1 percent |
| Question about a document | 7,000 | 200 | 1.12 s | 3.37 s | 25 percent |
| Extracting a few fields | 3,000 | 30 | 0.48 s | 0.48 s | 50 percent |
| Yes or no classification | 2,000 | 1 | 0.32 s | none | 100 percent |

A token of output costs as much time as 100 tokens of prompt here. So decode dominates unless the prompt is around a hundred times longer than the answer. For a chat product, work on decoding first. For a classifier, decode speed does not matter at all.

These are lower bounds for a request alone on the device. Real prefills also pay for the attention scores, which grow with the square of the length, and real devices do not reach their peak rates.

```check
question: "With the bounds above (0.16 ms per prompt token, about 16 ms per decode step), a request has a prompt of 1,000 tokens and generates 11. Which phase takes longer?"
choices:
  - "Prefill, because it handles 1,000 tokens and decode only 10."
  - "Decode, because each step is slower than each prompt token."
  - "They take about the same time."
answer: 2
explanation: "Prefill takes $1{,}000 \\times 0.16 = 160$ ms. The 10 decode steps take about $10 \\times 16 = 160$ ms. A decode step costs about as much as 100 prompt tokens."
```

## When requests share the device

The picture changes once several requests run together, in two ways.

First, decoding many requests in one step reuses each weight once per request, just as prefill reuses it once per prompt token. Batching therefore moves decoding towards the compute-bound region, as far as the KV cache, which every request reads for itself, allows. Each user still waits at least 16 ms per token, but the device produces far more tokens in total.

Second, the phases get in each other's way. If a new request with an 8,000-token prompt is prefilled in one go, everybody else's decoding stands still for at least 1.28 s. Their streams freeze in the middle of a sentence. Servers handle this by cutting long prefills into chunks and running decode steps in between, or by giving each phase its own machines. Both are topics of later modules. For now, remember the symptom: a stream that stalls now and then, although nobody changed the model.

## Measure it yourself

With the `model` from the last module, time passes of growing length:

```python
import statistics
import time

import torch


def now():
    if torch.cuda.is_available():
        torch.cuda.synchronize()
    return time.perf_counter()


def seconds(length, runs=5):
    ids = torch.randint(0, model.config.vocab_size, (1, length), device=model.device)
    times = []
    for _ in range(runs + 1):
        start = now()
        model(ids, logits_to_keep=1)
        times.append(now() - start)
    return statistics.median(times[1:])  # the first run is a warm-up


with torch.inference_mode():
    for length in (1, 10, 100, 1000):
        t = seconds(length)
        print(f"{length:5} tokens  {t * 1000:8.1f} ms  {t / length * 1000:8.3f} ms per token")
```

On a GPU, expect the total to stay nearly flat at first and then to grow in proportion to the length. The bend is where your device changes from memory-bound to compute-bound for this model. It rarely sits exactly where the paper estimate puts it: the fixed cost of starting each operation keeps short passes flat for longer, and peak rates are never quite reached.

```check
question: "You measure 22 ms for a pass over 1 token, 23 ms for 50 tokens and 210 ms for 1,000 tokens. Which statement fits?"
choices:
  - "Short passes are limited by arithmetic, and long ones by memory."
  - "Passes up to at least 50 tokens are limited by something other than arithmetic; long ones by arithmetic."
  - "The measurement must be wrong, because 50 tokens cannot take as long as one."
answer: 1
explanation: "Fifty times the arithmetic added 1 ms, so arithmetic was not the limit; reading weights and fixed costs were. At 1,000 tokens, each token costs 0.21 ms. At that rate the arithmetic reaches 22 ms near 105 tokens. That is the bend: beyond it, time grows with the length, which is the sign of a compute-bound pass."
```

## Summary

- Prefill processes the whole prompt in one pass and yields the first token; decode takes one step for every further token.
- Decoding a single request is memory-bound, and prefilling a long prompt is compute-bound.
- Time to first token follows the prompt length; time per token hardly does.
- Which phase dominates depends on the ratio of prompt to output, and on the device's balance point.
- Sharing a device makes decoding more efficient, but long prefills can stall other users' streams.

The practice problems compute the bound for a decode step and classify a matrix product as memory-bound or compute-bound.

Next: building the cache that this lesson took for granted.
