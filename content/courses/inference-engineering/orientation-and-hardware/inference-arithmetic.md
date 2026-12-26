---
slug: inference-arithmetic
title: "Back-of-the-envelope inference arithmetic"
summary: "Estimate memory, work per token, the best possible latency and the limit on any speedup, using only multiplication and division."
estimated_minutes: 20
prerequisites: [inference-stack]
problems: [decode-time-lower-bound, arithmetic-intensity]
notation: [ie-flops, ie-flops-per-second, ie-teraflops-per-second, ie-gigabytes-per-second, ie-time-lower-bound]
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
    why: "The same kind of estimate carried through for very large models on many chips."
---

Before profiling anything, you should be able to say roughly how fast it could possibly be. If your estimate says a model can produce at most 60 tokens a second for one user and you are measuring 55, further tuning has little left to give. If you measure 8, something is badly wrong.

This lesson builds those estimates. Throughout, we use an invented **example accelerator**: a peak of 100 TFLOP/s for 16-bit matrix arithmetic, a memory bandwidth of 1,000 GB/s and 24 GB of memory. The numbers are round on purpose and describe no particular product. We pair it with an invented **example model** with $8 \times 10^9$ parameters.

## Units first

**FLOPs** is a count of floating-point operations. **FLOP/s** is a rate, operations per second. They differ like distance and speed, so write them carefully. Prefixes are powers of ten: G is $10^9$ and T is $10^{12}$. Here 1 GB is $10^9$ bytes. Some tools report GiB, which is $2^{30}$ bytes, about 7 percent larger.

## Weights memory

The weights take the number of parameters times the bytes for each.

| Format | Bytes per parameter | Example model |
| --- | --- | --- |
| 32-bit float | 4 | 32 GB |
| 16-bit float | 2 | 16 GB |
| 8-bit | 1 | 8 GB |
| 4-bit | 0.5 | 4 GB |

The 32-bit version does not fit on the example accelerator. The 16-bit version does, with 8 GB left for everything else. These figures ignore the small extra storage some compressed formats need for scaling factors.

```check
question: "A model has 70 billion parameters. How many GB do its weights take in an 8-bit format?"
answer: "70"
accept: ["70 GB", "70GB"]
explanation: "One byte per parameter gives $70 \\times 10^9$ bytes, which is 70 GB. In 16-bit it would be 140 GB. Either way it is far more than the 24 GB of the example accelerator."
```

## Work per token

Most of a transformer's arithmetic is matrix multiplication by its weights. To generate one token, one vector passes through each weight matrix, and each weight takes part in one multiplication and one addition. So the work per generated token is close to

$$\text{FLOPs per token} \approx 2N,$$

where $N$ is the parameter count. This assumes a dense model, one that uses all its weights for every token. A mixture-of-experts model uses only some of them, so count only those. For the example model this is 16 GFLOP. The rule is approximate. Looking up the input embedding is a read, not a multiplication, and attention between the new token and all earlier tokens adds work that grows with the context length. For short contexts that extra is small.

## Bytes moved per step

A **decode step** produces one new token. To do it, the hardware must read every weight from memory once, because the weights are far too big to stay on the chip. It also reads the **KV cache**, the stored attention keys and values for earlier tokens.

Suppose the example model has 32 layers, 8 key-value heads per layer, a head size of 128 and 16-bit values. Attention in each layer is split into parallel parts called heads; the key-value heads are those whose keys and values are stored, and the head size is the number of values in each such key or value. Each token of context then stores $2 \times 32 \times 8 \times 128 \times 2 = 131{,}072$ bytes. The first 2 counts one key and one value, and the last 2 is the bytes per number. At 4,000 tokens of context, that is about 0.52 GB for one request, small next to the 16 GB of weights.

## Peak compute, peak bandwidth and a lower bound

A device has a top rate for arithmetic, $P$, and a top rate for moving data from memory, $B$. A step that needs $F$ FLOPs and moves $D$ bytes cannot finish faster than either job alone:

$$t \ge \max\left(\frac{F}{P}, \frac{D}{B}\right).$$

This is a **lower bound**. It assumes both rates are sustained and that the work overlaps perfectly. Real time is longer, often by a large factor.

For one request on the example model, ignoring the small KV cache:

- compute: $16 \times 10^9 / 10^{14} = 0.16$ ms;
- memory: $16 \times 10^9 / 10^{12} = 16$ ms.

Memory is 100 times slower, so it sets the pace. At best this is one token every 16 ms, or 62.5 tokens a second. A device with more FLOP/s and the same bandwidth would not help here at all.

The ratio $F/D$ is the **arithmetic intensity**, in FLOPs per byte. The decode step above has 1 FLOP per byte. The device's ratio $P/B$ is $10^{14} / 10^{12} = 100$ FLOPs per byte. Below that balance point, work is **memory-bound**; above it, **compute-bound**. This picture is called the **roofline**, and the profiling module returns to it: speed is capped by a sloping bandwidth line at low intensity and a flat compute line at high intensity.

```check
question: "The same accelerator runs the same model in 8-bit, with the same peak rates assumed. What is the minimum time per decode step, ignoring the KV cache?"
choices:
  - "16 ms, because the number of parameters is unchanged."
  - "8 ms, because only half as many bytes must be read."
  - "0.08 ms, because compute is now twice as fast."
answer: 1
explanation: "The weights now take 8 GB, so reading them takes 8 ms. The bytes set the bound, not the parameter count, so 16 ms is wrong. The FLOPs per token stay about the same, and compute was never the limit, so the 0.08 ms choice ignores memory."
```

## Why batching and prompts change the picture

Now serve $b$ requests in the same step. The weights are read once and shared, but the arithmetic is repeated for each request. Ignoring the KV cache, the bound becomes $\max(0.16b, 16)$ ms. Compute takes over at $b = 100$, when the step produces 100 tokens in 16 ms, or 6,250 tokens a second.

Memory capacity spoils that ideal. After 16 GB of weights, 8 GB remain, which holds only 15 requests of 4,000 tokens each. With 15 requests the step reads about 23.86 GB, so it takes at least 23.86 ms and yields about 629 tokens a second. Capacity, not speed, limits the batch here.

Processing a long prompt, called **prefill**, behaves differently. All 1,000 tokens of a prompt can be processed together: about $1.6 \times 10^{13}$ FLOPs, or 160 ms at peak, while reading the weights takes 16 ms. Prefill is compute-bound and decoding one request is memory-bound, so they reward different optimisations.

## Speedup and Amdahl's law

A **speedup** is the old time divided by the new time. If only part of the work gets faster, the rest limits you. Suppose a fraction $p$ of the time is accelerated by a factor $s$. **Amdahl's law** gives the overall speedup:

$$S = \frac{1}{(1 - p) + p/s}.$$

Imagine a step that takes 20 ms: 16 ms reading weights and 4 ms of other work. Make the weight reading twice as fast, so $p = 0.8$ and $s = 2$. The new time is $4 + 8 = 12$ ms, a speedup of about 1.67, not 2. Even if reading became free, the speedup could not pass $1/0.2 = 5$.

This is why you measure where time goes before optimising. Speeding up a part that is 5 percent of the total can gain at most about 1.05.

```check
question: "Half of a step's time is spent in one kernel. You make that kernel 10 times faster. What is the overall speedup, to two decimal places?"
answer: "1.82"
accept: ["1.82x", "1.82 times"]
explanation: "With $p = 0.5$ and $s = 10$, $S = 1/(0.5 + 0.05) = 1/0.55$, which is about 1.82. A tenfold gain in half the work does not give a fivefold or tenfold gain overall."
```

## A checklist for any estimate

1. Write down parameters, precision and weight bytes, and check they fit.
2. Find FLOPs and bytes for the step you care about.
3. Divide each by the matching peak and take the larger time.
4. Compare with a measurement. A large gap means overheads, or a wrong assumption.

The first practice problem computes the weight-reading bound; the second classifies a matrix multiplication as memory-bound or compute-bound.

## Summary

- Weights memory is parameters times bytes per parameter.
- A dense model needs about $2N$ FLOPs per generated token, and a decode step reads all its weights and the KV cache.
- A step takes at least the larger of FLOPs over peak compute and bytes over bandwidth.
- Decoding one request is memory-bound; batching and prefill raise arithmetic intensity.
- Amdahl's law limits the overall gain from speeding up one part.

Next: how a GPU is built, and why its memory levels matter.
