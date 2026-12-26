---
slug: kv-cache-memory
title: "KV-cache memory arithmetic"
summary: "Work out the cache size per token and per request from a model's configuration, and how many requests fit beside the weights."
estimated_minutes: 20
prerequisites: [kv-cache]
problems: [kv-cache-memory]
readings:
  - kind: paper
    title: "Fast Transformer Decoding: One Write-Head is All You Need"
    authors: ["Noam Shazeer"]
    year: 2019
    where: "arXiv:1911.02150"
    url: "https://arxiv.org/abs/1911.02150"
    level: core
    why: "The original argument for sharing keys and values between heads: moving memory limits decoding."
  - kind: paper
    title: "GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints"
    authors: ["Joshua Ainslie", "James Lee-Thorp", "Michiel de Jong", "Yury Zemlyanskiy", "Federico Lebrón", "Sumit Sanghai"]
    year: 2023
    where: "arXiv:2305.13245"
    url: "https://arxiv.org/abs/2305.13245"
    level: core
    why: "The compromise between one shared head and one per query, with quality and speed compared."
  - kind: paper
    title: "Efficient Memory Management for Large Language Model Serving with PagedAttention"
    authors: ["Woosuk Kwon", "Zhuohan Li", "Siyuan Zhuang", "Ying Sheng", "Lianmin Zheng", "Cody Hao Yu", "Joseph E. Gonzalez", "Hao Zhang", "Ion Stoica"]
    year: 2023
    where: "arXiv:2309.06180"
    url: "https://arxiv.org/abs/2309.06180"
    level: advanced
    why: "How to hand out cache in blocks, and what to do when they run out."
  - kind: paper
    title: "DeepSeek-V2: A Strong, Economical, and Efficient Mixture-of-Experts Language Model"
    authors: ["DeepSeek-AI"]
    year: 2024
    where: "arXiv:2405.04434"
    url: "https://arxiv.org/abs/2405.04434"
    level: frontier
    why: "Introduces latent attention, which stores a compressed vector in place of keys and values."
---

A server runs well in every test and then fails with an out-of-memory error on its first busy day. The weights did not grow. The caches did: there is one for every request, and each grows with every token. This lesson gives you the formula that predicts it.

## Bytes per token

For each token, every layer stores one key and one value for each key-value head. So the cache for a request with $T$ tokens takes

$$M_{\text{KV}} = 2 \, L \, n_{\text{kv}} \, d_h \, b \, T$$

bytes, where the 2 counts keys and values, $L$ is the number of layers, $n_{\text{kv}}$ the number of key-value heads, $d_h$ the size of a head and $b$ the bytes per number.

The example model has 32 layers, 8 key-value heads of size 128, and 2-byte numbers:

$$2 \times 32 \times 8 \times 128 \times 2 = 131{,}072 \text{ bytes per token.}$$

| Tokens in the request | Cache |
| --- | --- |
| 1,000 | 0.13 GB |
| 4,000 | 0.52 GB |
| 8,192 | 1.07 GB |
| 128,000 | 16.8 GB |

The example model accepts at most 8,192 tokens. The last row imagines a version trained for much longer texts, and is worth a pause: a single request needs more memory than the weights of the model.

$T$ counts prompt *and* output tokens. Both occupy rows in the same way.

```check
question: "A model has 40 layers, 10 key-value heads of size 100 and stores 2-byte numbers. How many bytes of cache does one token take?"
answer: "160000"
accept: ["160,000", "160 000", "160 kB"]
explanation: "$2 \\times 40 \\times 10 \\times 100 \\times 2 = 160{,}000$ bytes. One factor 2 counts key and value, the other is the bytes per number."
```

## Reading it from a configuration

The numbers are in the model's configuration. Two of them are traps: some configurations leave out the head size, and older ones have no separate count of key-value heads, which then equals the number of attention heads.

```python
def cache_bytes_per_token(config, bytes_per_number=2):
    heads = config.num_attention_heads
    kv_heads = getattr(config, "num_key_value_heads", None) or heads
    head_size = getattr(config, "head_dim", None) or config.hidden_size // heads
    return 2 * config.num_hidden_layers * kv_heads * head_size * bytes_per_number


print(cache_bytes_per_token(model.config))
```

The formula fits models that store plain keys and values for the whole context in every layer. Models with a sliding window keep only the most recent tokens in some layers, and others compress what they store. Check the model's description before you trust the number, then measure:

```python
import torch

ids = torch.randint(0, model.config.vocab_size, (1, 4000), device=model.device)
with torch.inference_mode():
    before = torch.cuda.memory_allocated()
    out = model(ids, logits_to_keep=1)  # out holds the cache, so keep it
    print((torch.cuda.memory_allocated() - before) / 4000, "bytes per token")
```

The result is slightly above the formula, since `out` also holds the scores. If you do not keep the output in a variable, the cache is freed at once and the difference is about zero.

## Fewer heads, smaller cache

Of all the factors, the number of key-value heads is the one that model designers have changed the most.

| Design | Key-value heads | Bytes per token |
| --- | --- | --- |
| Each query head has its own (multi-head attention) | 32 | 524,288 |
| Groups of 4 query heads share one (grouped-query attention) | 8 | 131,072 |
| All query heads share one (multi-query attention) | 1 | 16,384 |

All rows are for a model shaped like our example. **Grouped-query attention** is the common compromise. It cuts the cache to a quarter here with little loss of quality, while a single shared head saves more and tends to lose more.

Another route is **latent attention**. It stores one short vector per token and layer, from which keys and values are rebuilt by a matrix when needed. If that vector had 640 numbers in our example, a token would take $32 \times 640 \times 2 = 40{,}960$ bytes, a bit less than a third of the grouped version. The price is some extra arithmetic at each step.

These choices are part of training. As an engineer running a finished model, you can change $b$ (by storing the cache in 8 bits, say), the length you allow, and the number of requests.

```check
question: "Two models have the same number of layers, the same width and 32 attention heads each. Model A has 32 key-value heads and model B has 4. How do their caches compare at the same length and precision?"
choices:
  - "They are the same size, because both have 32 attention heads."
  - "B's cache is 8 times smaller."
  - "B's cache is 32 times smaller."
answer: 1
explanation: "Only key-value heads are stored, and the head size is the same, so the ratio is $32/4 = 8$. The number of query heads does not matter, since queries are not cached."
```

## How many requests fit?

Start from the memory of the device and subtract what is always there:

1. **Weights**: 16 GB for the example model in 16-bit.
2. **Working memory**: intermediate results, the framework itself, and some margin. This depends on the software and the largest prefill. Measure it. Here we assume 1.5 GB.
3. What is left is for caches.

On the example accelerator with 24 GB, $24 - 16 - 1.5 = 6.5$ GB remain. Divide by the cache of one request and round *down*:

| Tokens per request | Cache each | Requests that fit |
| --- | --- | --- |
| 4,000 | 0.524 GB | 12 |
| 8,192 | 1.074 GB | 6 |
| 128,000 | 16.8 GB | 0 |

The first module got 15 requests of 4,000 tokens because it ignored working memory. A gigabyte and a half cost three users.

Turned around, the longest single request that fits has $6.5 \times 10^9 / 131{,}072$ tokens, about 49,600. A long-context version of the model may be advertised with 128,000 tokens. On this card it cannot have them.

```check
question: "The weights are stored in 8 bits instead, which takes 8 GB. Working memory and the cache precision stay the same. How many requests of 4,000 tokens fit on the 24 GB card now?"
answer: "27"
accept: ["27 requests"]
explanation: "$24 - 8 - 1.5 = 14.5$ GB remain, and $14.5 / 0.524$ is about 27.7, so 27 fit. Halving the weights more than doubled the number of users, because all the saved memory went to caches."
```

## Reserve for the worst case or the usual one?

What length should you put in the formula? If every request may use up to 8,192 tokens, reserving that much is safe and allows 6 at once. But most requests stop much earlier. If the average request ends at 1,000 tokens, its 1.07 GB are nearly empty, and the card could hold about 49 of that average size.

Serving systems therefore hand out cache memory in small blocks as requests grow, instead of all at the start. That raises a new question: what if many requests grow at the same time and the blocks run out? Then the server has to pause a request and either move its cache elsewhere or throw it away and prefill again later. So a server's limits need two numbers, a maximum length per request and a maximum number of requests at once, and a plan for when memory still runs out. The serving modules come back to this.

## Memory is also time

Cache that fits must still be read. Every decode step reads all the rows of all requests in the batch. With 12 requests of 4,000 tokens, a step reads 16 GB of weights and 6.3 GB of cache, so it takes at least 22.3 ms instead of 16. A smaller cache therefore helps twice: more requests fit, and each step moves less data.

## Summary

- A token's cache takes $2 L n_{\text{kv}} d_h b$ bytes; multiply by all tokens of the request, prompt and output.
- Read the numbers from the configuration, and check the result against measured memory.
- The number of key-value heads and latent attention are fixed when a model is trained. The cache's precision, the length and the number of requests are yours to choose.
- Requests that fit: device memory minus weights minus working memory, divided by the cache per request, rounded down.
- Reserving the maximum length is safe and wasteful; handing out blocks is efficient and needs a plan for running out.

You can now explain every phase of a single request in terms of FLOPs, bytes and memory. Next, the course turns to measuring a server properly before optimising it.
