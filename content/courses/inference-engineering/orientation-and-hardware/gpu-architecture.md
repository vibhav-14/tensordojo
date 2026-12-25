---
slug: gpu-architecture
title: "GPU architecture for inference"
summary: "How a GPU executes work, what its memory levels cost, and how it compares with other accelerators and with CPUs."
estimated_minutes: 15
prerequisites: [inference-arithmetic, mathematics-for-machine-learning/floating-point]
notation: [ie-flops, ie-streaming-multiprocessor, ie-high-bandwidth-memory, ie-static-ram, ie-teraflops-per-second, ie-gigabytes-per-second]
---

The last lesson treated a GPU as two numbers: a peak arithmetic rate and a memory bandwidth. Those bounds only tell you what is possible. To get near them you need to know how the machine is organised, why some code reaches its peak and other code reaches a tenth of it, and what you give up by running on something else.

## Many small processors in groups

A CPU spends much of its chip on making one stream of instructions fast: large caches, branch prediction and out-of-order execution. A GPU makes the opposite bet. It has many simple arithmetic units that all do similar work on different data, which suits the large matrix multiplications of a neural network.

On NVIDIA hardware those units are grouped into **streaming multiprocessors**, or SMs. A data-centre GPU contains on the order of a hundred of them; other vendors use similar blocks under other names. Each SM has its own arithmetic lanes, a register file and a small fast memory that its threads share.

You write a kernel as if it described one thread, and the hardware runs thousands of copies. Threads are executed in bundles called **warps**, of 32 threads on NVIDIA hardware. The threads in a warp run the same instruction at the same time on different data. If an `if` statement sends some threads one way and the rest another, the warp has to walk through both paths in turn, with the inactive threads waiting. This is called **divergence**, and it is why GPU code prefers uniform work.

A warp that is waiting for memory is set aside and another warp runs in its place. This hides latency, as long as there is enough independent work to switch to. A kernel that runs only a few threads leaves most of the chip idle.

```check
question: "A kernel runs thousands of threads, but in each warp half take one branch and half take the other, and both branches do equal work. What happens to the time, compared with a warp where every thread takes the same branch?"
choices:
  - "Roughly unchanged, since threads run independently."
  - "Roughly doubled for the branch work, since the warp runs both paths one after the other."
  - "Halved, since only half the threads are active at a time."
answer: 1
explanation: "Threads in a warp issue instructions together, so the two branches are run in sequence with some threads masked off each time. They are not independent within a warp, and having fewer active threads per instruction slows the work down rather than speeding it up."
```

## Tensor cores and number formats

Modern GPUs include **tensor cores**, units that compute a small block of a matrix multiply-and-add in one operation, not one number at a time. Most of the advertised peak TFLOP/s for AI work comes from them, so a matrix multiplication that uses them can be many times faster than the same maths written with ordinary instructions.

Tensor cores accept particular formats. Common ones are 16-bit floating point (FP16 and BF16; BF16 keeps the range of a 32-bit float but has fewer digits), 8-bit integers and TF32, a reduced-precision way of multiplying 32-bit inputs, with newer generations adding 8-bit and other low-precision floating point. Which formats are supported, and how fast, depends on the generation. A model stored in a format the hardware cannot accelerate may be converted on the fly, or may fall back to slower units, so check the datasheet before choosing.

Tensor cores also only help when work is large and regular. A tiny matrix, or an operation that touches one element at a time, cannot fill them.

## The memory hierarchy

Data lives at several distances from the arithmetic units. Closer means smaller and faster. The figures below are rounded illustrations for a large data-centre GPU, meant to show ratios rather than describe a product.

| Level | Kind | Scale of capacity | Scale of total bandwidth |
| --- | --- | --- | --- |
| Registers | SRAM, per SM | hundreds of KB per SM | hundreds of TB/s |
| Shared memory and L1 | SRAM, per SM | a few hundred KB per SM | tens of TB/s |
| L2 cache | SRAM, shared | tens of MB | typically a few times main memory |
| Main memory | HBM | tens to hundreds of GB | roughly 1 to 10 TB/s, depending on generation |

**SRAM** is on-chip static RAM (L1 and L2 are caches: L1 is closest to the units, L2 is shared by the whole chip). **HBM**, high-bandwidth memory, is stacked DRAM placed next to the processor and connected by a very wide link. It is large and fast compared with ordinary memory, but still much slower than on-chip SRAM.

On-chip memory is far too small for the weights, so they live in HBM, and decoding one request is memory-bound. A kernel does well when it loads a block of data into fast memory and does many operations on it before fetching more. The later module on kernels is largely about arranging that.

```check
question: "A kernel multiplies each value read from HBM by a constant and writes the result back. Why will it run far below the GPU's peak TFLOP/s?"
choices:
  - "Because it does very little arithmetic for each byte moved, so memory bandwidth limits it."
  - "Because multiplying by a constant is unsupported on GPUs."
  - "Because registers are slower than HBM."
answer: 0
explanation: "A 16-bit value costs 2 bytes to read and 2 to write for a single FLOP, about 0.25 FLOPs per byte, far below the tens or hundreds needed to keep the units busy. The operation is supported, and registers are far faster than HBM, not slower."
```

## Links between devices

A GPU is attached to its host computer over **PCIe**, which moves on the order of tens of GB/s in each direction. Some servers also connect GPUs directly with faster links such as NVIDIA's **NVLink**, at hundreds of GB/s or more per GPU on recent generations.

PCIe is far slower than HBM, and direct links are still several times slower. If a model does not fit and its weights sit in host memory, moving 16 GB over a 32 GB/s PCIe link takes half a second, against 16 ms from the example HBM. Splitting a model across GPUs is practical only because the data exchanged between them is far smaller than the weights themselves. Module 9 covers this.

## Generations and other accelerators

Each new GPU generation usually brings more bandwidth, more memory, new low-precision formats and new instructions. Code that runs well on one may need a newer software version, or different settings, on another. Read the specification of the exact device rather than assuming.

GPUs are not the only choice. **TPUs** are Google's accelerators, built around large grids of multiply-add units that pass data between neighbours, with their own compiler and fast links that join many chips into pods. Other accelerators keep much more memory on the chip as SRAM to get very high bandwidth; the catch is small capacity per chip, so a large model needs many of them. Purpose-built hardware can be very efficient for the shapes it was designed for and less flexible for new ones, and its software support matters as much as its specification.

## When a CPU is enough

CPUs have fewer, more powerful cores, large caches and vector or matrix instructions. Their main memory is usually much larger than a GPU's, but its bandwidth is far lower: roughly 50 to 100 GB/s on a typical desktop and several hundred on a server with many memory channels.

Apply the bound from the last lesson. A 16 GB model on a CPU with 100 GB/s takes at least 160 ms per token, about 6 tokens a second. Stored in 4 bits, 4 GB takes 40 ms, about 25 tokens a second, which may be fine for one person at a desk. CPU inference suits small or quantised models, low request rates, private or offline use and machines that already exist. A GPU wins when many requests run at once or long prompts need heavy compute.

```check
question: "A CPU has 80 GB/s of memory bandwidth. What is the shortest possible time per token, in milliseconds, for a model with 4 GB of weights?"
answer: "50"
accept: ["50 ms", "50ms"]
explanation: "Each decode step reads the 4 GB of weights once, so it takes at least $4 / 80 = 0.05$ seconds, which is 50 ms. This ignores the KV cache and compute, so real time is longer."
```

## Summary

- A GPU runs many threads in warps across its streaming multiprocessors; divergent branches waste time.
- Tensor cores supply most of the peak rate, only for supported formats and large, regular work.
- On-chip SRAM is fast and small; weights live in HBM, which limits decoding.
- Links between devices are much slower than a device's own memory.
- CPUs and other accelerators trade bandwidth, capacity and flexibility differently; apply the same bounds to each.

Next: renting a GPU machine and setting it up.
