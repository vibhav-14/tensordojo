---
slug: roofline-analysis
title: "Roofline analysis: which limit binds"
summary: "Place prefill, decode and single operations on the roofline of a real GPU, see where batching stops helping, and decide what to optimise."
estimated_minutes: 25
prerequisites: [benchmarking-methodology, prefill-and-decode]
problems: [arithmetic-intensity]
notation: [ie-flops, ie-flops-per-second, ie-teraflops-per-second, ie-gigabytes-per-second]
readings:
  - kind: paper
    title: "Roofline: An Insightful Visual Performance Model for Multicore Architectures"
    authors: ["Samuel Williams", "Andrew Waterman", "David Patterson"]
    year: 2009
    where: "Communications of the ACM, volume 52, issue 4"
    url: "https://doi.org/10.1145/1498765.1498785"
    level: core
    why: "The original paper, including the lower ceilings that tell you which optimisation to try first."
  - kind: paper
    title: "Time-Based Roofline for Deep Learning Performance Analysis"
    authors: ["Yunsong Wang", "Charlene Yang", "Steven Farrell", "Yan Zhang", "Thorsten Kurth", "Samuel Williams"]
    year: 2020
    where: "arXiv:2009.04598"
    url: "https://arxiv.org/abs/2009.04598"
    level: advanced
    why: "Adds run time to the picture and studies kernel launch overhead and tensor-core use on real GPUs."
  - kind: paper
    title: "LLM Inference Unveiled: Survey and Roofline Model Insights"
    authors: ["Zhihang Yuan", "Yuzhang Shang", "Yang Zhou", "Zhen Dong", "Zhe Zhou", "Chenhao Xue", "Bingzhe Wu", "Zhikai Li", "Qingyi Gu", "Yong Jae Lee", "Yan Yan", "Beidi Chen", "Guangyu Sun", "Kurt Keutzer"]
    year: 2024
    where: "arXiv:2402.16363"
    url: "https://arxiv.org/abs/2402.16363"
    level: core
    why: "Uses the roofline to judge a long list of inference optimisations, layer by layer."
  - kind: paper
    title: "Mind the Memory Gap: Unveiling GPU Bottlenecks in Large-Batch LLM Inference"
    authors: ["Pol G. Recasens", "Ferran Agullo", "Yue Zhu", "Chen Wang", "Eun Kyung Lee", "Olivier Tardieu", "Jordi Torres", "Josep Ll. Berral"]
    year: 2025
    where: "arXiv:2503.08311"
    url: "https://arxiv.org/abs/2503.08311"
    level: frontier
    why: "GPU measurements showing that decoding in large batches can stay limited by memory."
---

A server runs our example model on an NVIDIA H100, decoding for 8 users with 4,000 tokens of context each. The dashboard says 100 percent utilisation. The benchmark says 1,060 tokens a second. You multiply that by the work per token and find that the GPU does about 19 TFLOP/s, while its peak is 989.5. That is 2 percent.

Is this server broken, or is it nearly perfect? By the end of this lesson you will be able to show, on paper, that it reaches 80 percent of what this workload allows. You will also know which change would help, and which expensive one would do nothing.

(The GPU's limits below are NVIDIA's. The servers and their measured times are invented, so that you can check the arithmetic.)

## Two numbers from the datasheet

NVIDIA's [H100 page](https://www.nvidia.com/en-us/data-center/h100/) lists, for the SXM version, 80 GB of memory, 3.35 TB/s of memory bandwidth and 1,979 TFLOP/s for 16-bit arithmetic on tensor cores.

The last number has a footnote: *with sparsity*. It counts zeros that the hardware can skip in specially prepared matrices. Our model is dense, so the honest peak is half. NVIDIA's [architecture article](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) shows the same factor of two between its dense and sparse columns. We use 989.5 TFLOP/s.

Write $\pi$ for peak compute (a rate here, nothing to do with circles) and $\beta$ for memory bandwidth. Their ratio is the **ridge point**:

$$\frac{\pi}{\beta} = \frac{989.5 \times 10^{12}}{3.35 \times 10^{12}} \approx 295 \text{ FLOPs per byte.}$$

In the time it takes to fetch one byte, this chip can do 295 operations. If your program does not have 295 operations to do per byte, the arithmetic units wait.

## The roofline

The **arithmetic intensity** of a piece of work is

$$I = \frac{\text{FLOPs}}{\text{bytes moved to or from memory}}.$$

It belongs to the work, not to the chip. The chip decides how fast work of that intensity can go:

$$P = \min(\pi, \beta I).$$

$P$ is the highest attainable rate. (Careful: the first module wrote $P$ for the peak and $B$ for the bandwidth. Here those are $\pi$ and $\beta$, and $P$ is what the work can reach.) If memory delivers $\beta$ bytes a second and each byte brings $I$ operations, then no more than $\beta I$ operations a second can happen. The chip's own limit $\pi$ caps the rest. This is the lower bound on time from the first module, $\max(F/\pi, D/\beta)$ for $F$ FLOPs and $D$ bytes, turned upside down: divide $F$ by it and you get $P$.

Plotted with both axes logarithmic, it looks like a roof. This is the H100, with TFLOP/s going up and FLOPs per byte going right:

```text
 1000 |                              //----E---------
      |                           ///
      |                        ///
  100 |                     /D/
      |                  ///
      |               //C
   10 |            ///
      |         B//
      |      ///
    1 |   ///
      |//A
      |
  0.1 |
      +----------------------------------------------
       0.1      1        10       100      1000     10000
```

Left of the ridge, on the slope, work is **memory-bound**. Right of it, under the flat part, work is **compute-bound**. The letters are workloads that we now place one by one.

```check
question: "An accelerator has a dense peak of 400 TFLOP/s and a memory bandwidth of 2.5 TB/s. What is its ridge point, in FLOPs per byte?"
answer: "160"
accept: ["160 FLOPs/byte", "160 FLOPs per byte", "160 FLOP/byte"]
explanation: "$400 \\times 10^{12} / (2.5 \\times 10^{12}) = 160$. Work with fewer than 160 operations per byte is limited by memory on this device."
```

## Single operations

**Adding two vectors (A).** Each 16-bit result needs one addition. It reads two numbers and writes one, which is 6 bytes. So $I = 1/6$, and the roof is $3.35/6 \approx 0.56$ TFLOP/s, less than a thousandth of the peak. Longer vectors do not help, because FLOPs and bytes grow together. All element-wise operations share this fate.

**Multiplying matrices.** An $(m, k)$ matrix times a $(k, n)$ matrix takes $2mkn$ FLOPs. With $s$ bytes per number, reading both inputs and writing the result moves $s(mk + kn + mn)$ bytes:

$$I = \frac{2mkn}{s(mk + kn + mn)}.$$

The top has three sizes multiplied together and each term below has only two. So intensity grows with size. That is the special gift of matrix multiplication: each number fetched is used many times.

But *all* of the sizes must grow. Take one weight matrix of 4,096 by 4,096 in 16-bit, and pass $m$ token vectors through it together:

| Token vectors $m$ | FLOPs per byte |
| --- | --- |
| 1 | 1.0 |
| 10 | 10.0 |
| 100 | 95 |
| 1,000 | 672 |

With a single vector it is still a "matrix multiplication", with 16.8 million weights, and its intensity is 1. Each weight is fetched, used for one multiplication and one addition, and dropped. The largest matrix does not save you. The *smallest* dimension decides.

The formula assumes that each number crosses the memory bus exactly once. If the token vectors stay in on-chip memory between layers, they cost nothing here and the intensity is simply $m$. If a matrix does not fit on the chip and the kernel fetches parts of it twice, the real intensity is lower. Treat it as an estimate that a profiler can later correct.

```check
question: "Which change raises the intensity of multiplying one 4,096-long vector by a 4,096 by 4,096 matrix the most?"
choices:
  - "Make the matrix 8,192 by 8,192 and the vector 8,192 long."
  - "Process 8 vectors together with the same matrix."
  - "Run it on a GPU with twice the memory bandwidth."
answer: 1
explanation: "Eight vectors do 8 times the FLOPs for almost the same bytes, so the intensity goes from about 1 to about 8. A larger matrix adds FLOPs and bytes in the same proportion, so it stays at 1. A faster memory moves the roof and the ridge, but intensity is a property of the work."
```

## Prefill and decode, by hand

Now a whole pass through the example model: 16 GB of weights in 16-bit, 16 GFLOP per token for multiplying by them, and a KV cache of 131,072 bytes per token of context. We assume that intermediate results stay on the chip.

Attention does arithmetic on the cache too. Our model has 32 query heads and 8 key-value heads, so each stored number is used by 4 query heads. Each use is one multiplication and one addition. That makes 8 FLOPs for each 2-byte number, or **4 FLOPs per byte of cache**. For each token of context, that is $4 \times 131{,}072 = 524{,}288$ FLOPs.

**One decode step, one user, 4,000 tokens of context (B).**

- FLOPs: $16 + 4{,}000 \times 524{,}288 / 10^9 \approx 18.1$ GFLOP.
- Bytes: $16 + 4{,}000 \times 131{,}072 / 10^9 \approx 16.5$ GB.
- Intensity: $18.1 / 16.5 \approx 1.1$. The ridge is at 295.
- Time: at least $16.5 / 3{,}350 = 4.9$ ms, of which the arithmetic needs 0.018 ms.

At best, the GPU reaches 0.4 percent of its peak.

**A prefill of 1,000 tokens (E).**

- FLOPs: 1,000 times 16 GFLOP, plus 0.26 TFLOP for attention, where a token looks at 500 earlier ones on average: about 16.26 TFLOP.
- Bytes: the weights once, plus 0.13 GB of new cache: about 16.13 GB.
- Intensity: about 1,008, well to the right of the ridge.
- Time: at least $16.26 / 989.5$ s, or 16.4 ms. Reading the weights needs only 4.8 ms of that.

Same model, same weights, same GPU, and almost a factor of 1,000 between the two intensities.

## What batching does, and where it stops

Decode sits on the slope, so moving it right makes it faster. Batching does that. With $b$ users the FLOPs grow $b$ times and the weights are still read once. The first module found that compute takes over at 100 users. That was for the example accelerator, and it left out the KV cache. Now we put the cache back, on the H100.

```python
PEAK = 989.5e12  # FLOP/s, dense, 16-bit
BANDWIDTH = 3.35e12  # bytes/s
WEIGHT_BYTES = 16e9
WEIGHT_FLOPS = 16e9  # for each new token
CACHE_BYTES = 131_072  # for each token of context
CACHE_FLOPS = 4 * CACHE_BYTES


def decode_step(batch, context):
    flops = batch * (WEIGHT_FLOPS + CACHE_FLOPS * context)
    moved = WEIGHT_BYTES + batch * CACHE_BYTES * context
    return flops, moved


for batch in (1, 8, 32, 64, 119):
    flops, moved = decode_step(batch, context=4000)
    intensity = flops / moved
    roof = min(PEAK, BANDWIDTH * intensity)
    seconds = flops / roof
    print(f"{batch:4} {intensity:6.1f} {roof / PEAK:6.1%} "
          f"{seconds * 1000:6.1f} ms {batch / seconds:7.0f} tokens/s")
```

| Users | FLOPs per byte | Share of peak | Shortest step | Most tokens a second |
| --- | --- | --- | --- | --- |
| 1 | 1.1 | 0.4% | 4.9 ms | 203 |
| 8 (C) | 7.2 | 2.4% | 6.0 ms | 1,327 |
| 32 | 17.7 | 6.0% | 9.8 ms | 3,271 |
| 64 | 23.4 | 7.9% | 14.8 ms | 4,327 |
| 119 (D) | 27.5 | 9.3% | 23.4 ms | 5,085 |

The last row is as far as this card goes: after 16 GB of weights and 1.5 GB of working memory, the 80 GB hold 119 caches of this length.

This answers the opening puzzle. With 8 users the roof is 1,327 tokens a second, and 1,060 is 80 percent of it. The server is in good shape. It looks idle because the *workload* allows only 2.4 percent of peak.

Now look down the intensity column. The first 8 users multiply it by 6.5. Going from 64 to 119 adds less than a fifth. Batching shares the weights, but **nobody shares a cache**. Each new user brings their own 0.52 GB to read in every step. From about 31 users on, the caches weigh more than the weights. At 119 they are four fifths of everything that is read.

Imagine an endless batch. The weights are spread over so many users that they cost nothing, and each user brings $16 \times 10^9$ FLOPs plus 4 for each byte of cache. For a context of $T$ tokens the intensity approaches

$$I_{\max} = \frac{16 \times 10^9}{131{,}072 \, T} + 4.$$

| Context $T$ | Highest intensity at any batch size |
| --- | --- |
| 250 | 492 |
| 1,000 | 126 |
| 4,000 | 34.5 |
| 8,000 | 19.3 |

The H100 needs 295. With 4,000 tokens of context, *no* batch size makes this model compute-bound on it. That would take contexts below about 420 tokens, and hundreds of users at once. This refines the first module. The example accelerator needs only 100 FLOPs per byte, but 34.5 is below that too. So its "compute takes over at 100 users" is exact only without a cache. A short context moves the point to more users, and from about 1,270 tokens on, it is never reached.

Replacing the H100 with a GPU that has more FLOP/s and the same bandwidth would not add a single token a second to the table of users above.

There is a price as well. At 119 users the card gives 25 times the tokens of a single user, but each user waits 23.4 ms per token instead of 4.9. The roofline tells you where throughput stops growing. Your latency goals may stop you earlier.

```check
question: "The server decodes for 119 users with 4,000 tokens of context each (23.4 ms per step at best). You may store either the weights or the KV cache in 8 bits, with the same arithmetic as before. Which shortens the step more?"
choices:
  - "The weights, because the model's weights are always the largest thing to read."
  - "The KV cache, because at this batch size it is most of what a step reads."
  - "Neither, because the FLOPs stay the same."
answer: 1
explanation: "A step reads 16 GB of weights and 62.4 GB of cache. Halving the cache leaves 47.2 GB, or 14.1 ms. Halving the weights leaves 70.4 GB, or 21.0 ms. For a single user the answer flips: 8-bit weights give 2.5 ms instead of 4.9, and an 8-bit cache hardly helps. The FLOPs are not the limit in either case."
```

## The third regime: overhead

The roof is what the hardware allows. Your measurement will be below it. The useful question is *how* it is below.

- **A slow rate.** Kernels reach 85 percent of the bandwidth, say. Then the time lost grows with the bytes.
- **A fixed cost.** Python picks the next operation, the driver launches a kernel, the CPU waits for a token and turns it into text. This takes the same time however much work the kernels do. When it dominates, the step is **overhead-bound**.

One measurement cannot tell them apart. Several can. For a memory-bound step, change how many bytes $D$ it moves, for example with the batch size, and fit a line:

$$t = t_0 + \frac{D}{\beta_{\text{real}}}.$$

The fixed cost is $t_0$, the time that would remain with no bytes to move, and $\beta_{\text{real}}$ is the bandwidth you actually get. Suppose another server takes 8.9 ms, 10.0 ms and 13.8 ms for 1, 8 and 32 users, where the bounds are 4.9, 6.0 and 9.8 ms. The ratio improves from 55 to 71 percent, which looks like better and better kernels. The *difference* says more: it is 4 ms every time. The kernels are fine. Something costs 4 ms per step, and no quantisation will remove it.

Overhead bites hardest when the real work is small: small models, small batches, fast GPUs. A faster GPU makes it a larger share of the step.

```check
question: "A decode step that moves 20 GB takes 11 ms. With a larger batch it moves 40 GB and takes 18 ms. Assuming the line above, how many milliseconds of fixed overhead does each step have?"
answer: "4"
accept: ["4 ms", "4ms", "4.0"]
explanation: "The extra 20 GB cost 7 ms, so the first 20 GB cost 7 ms too, and $11 - 7 = 4$ ms remain. The real bandwidth is $20 / 0.007 \\approx 2{,}857$ GB/s, 85 percent of the H100's 3,350."
```

## What to do in each regime

| Regime | How you recognise it | What helps | What does not |
| --- | --- | --- | --- |
| Memory-bound | Intensity left of the ridge; time follows bytes | Fewer bytes per weight, or per cache entry; a larger batch; more bandwidth | More FLOP/s |
| Compute-bound | Intensity right of the ridge; time follows FLOPs | Fewer FLOPs, for example not repeating a prefill; formats with a higher peak; more FLOP/s | More bandwidth |
| Overhead-bound | Time hardly changes when the work does | Fewer, larger kernels; fewer waits between CPU and GPU; moving CPU work out of the loop | A faster GPU, smaller weights |

Two details matter in practice. In the memory-bound row, first ask *which* bytes. The last check showed that the best target changes with the batch size.

In the compute-bound row, check which roof you are under. The H100 has 989.5 TFLOP/s only for 16-bit work on its tensor cores. For ordinary 32-bit arithmetic, the same page lists 67. A prefill that sticks near 67 TFLOP/s has not reached its limit. It is probably running in the wrong format.

## Mistakes that cost a week

**Treating FLOPs as the goal.** Intensity explains a limit; it is not a score. Turn off the KV cache, and each new token at 4,000 tokens of context means a pass over the whole text. The intensity jumps from 1.1 to over 4,000, and the GPU can now run at full speed. Each token takes at least 69 ms instead of 4.9. The chip is busy redoing work. Judge by tokens a second and latency, and use the roofline to explain them.

**Using the sparse peak.** The large number on the datasheet is easy to copy and the footnote is easy to miss. It doubles the ridge and halves every efficiency you report for dense work. It does not change the time you predict for memory-bound work, so the error can hide until you look at prefill.

**Counting only the weights.** The estimate "intensity equals batch size" is good for a few users with short contexts. It is tempting because it is so simple. At 119 users and 4,000 tokens it predicts 119 where the truth is 27.5.

**One dot for the whole server.** Add up a 4,000-token prefill and 100 decode steps and you get an intensity of 42, a workload that never runs at any moment. Place each phase by itself, as each has its own limit. In the profiler, do the same for each kernel.

```check
question: "Prefill of long prompts is compute-bound on your GPU, and decode is memory-bound. A new GPU has the same bandwidth and three times the dense FLOP/s. For a chat product with short prompts and long answers, what do you expect?"
choices:
  - "Answers stream about three times faster."
  - "The time per token stays about the same, and decode moves even further from the peak."
  - "Decode becomes compute-bound, because the new ridge point is higher."
answer: 1
explanation: "Decode is on the slope, where only bandwidth and intensity count, and neither changed. The flat part rises, so decode reaches a third of its former share of peak. A higher ridge point makes work more memory-bound, not less. Only long prefills would gain."
```

## Summary

- Intensity is FLOPs per byte moved and belongs to the work. The ridge point $\pi / \beta$ belongs to the device: 295 FLOPs per byte on an H100 for dense 16-bit work.
- The attainable rate is $\min(\pi, \beta I)$. Compare measurements with this roof, not with the peak.
- Prefill has an intensity near the number of prompt tokens. Decoding for one user has about 1.
- Batching raises decode intensity until the KV caches dominate what is read. Longer contexts lower that limit.
- Vary the work to separate slow kernels from fixed overhead, then pick the remedy for the regime you are in.

In the practice problem you compute the intensity of a matrix product and decide which limit binds. Next: profiling, which shows where inside a step the time really goes.
