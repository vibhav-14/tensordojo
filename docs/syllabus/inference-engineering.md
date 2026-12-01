# Inference Engineering

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Learn · Slug: `inference-engineering`

## Summary

How to run language models fast, cheaply and reliably. Starting from a single open model on a single GPU, learners trace exactly what happens during generation and learn to measure and profile it before changing anything. The course then widens in three steps: make one request cheaper (number formats and quantisation, compilation, kernels and fused attention, speculative decoding), serve many requests at once (continuous batching, paged KV memory, scheduling, prefix caching), and spread work across GPUs (tensor, pipeline, context and expert parallelism, prefill-decode disaggregation). The course closes with production concerns and a capstone in which learners build a minimal serving engine. Throughout, claims are tied to arithmetic the learner can do on paper and to measurements they can reproduce.

## Prerequisites

- `transformers-and-language-models`, modules 1-3 (and `grouped-query-attention`, `mixture-of-experts` for the relevant lessons).
- `mathematics-for-machine-learning`: floating point, asymptotic notation, percentiles and confidence intervals.
- Comfort with the Linux command line and Python. Access to a GPU helps but every lesson has a CPU or simulated path.

## Modules

1. Orientation and hardware (5 lessons)
2. Running a first model (4)
3. Inside generation (5)
4. Measuring and profiling (6)
5. Making one request cheaper (5)
6. Kernels (4)
7. Decoding acceleration (2)
8. Serving many requests at once (4)
9. Multi-GPU and distributed inference (5)
10. Serving runtimes (3)
11. Production inference (5)
12. Capstone (2)

---

## Module 1: Orientation and hardware

Module slug: `orientation-and-hardware`. Goal: know what inference engineering covers and the hardware it targets.

#### 1.1 `what-is-inference-engineering` — The job of an inference engineer
- **Objective:** Define inference engineering as the discipline of serving trained models under latency, throughput, cost and quality constraints, and describe the skill levels from running a model to building engines.
- **Concepts:** training versus inference workloads; the cost of inference over a model's life; latency, throughput, cost and quality trade-offs; roles and skill levels; the map of this course.
- **Prerequisites:** `transformers-and-language-models/build-a-gpt`
- **Practice:** none (orientation lesson)
- **Labs:** idea: a skills map the learner marks as they progress through the course
- **Notation:** none new
- **Length:** 15 min

#### 1.2 `inference-stack` — Layers between a request and the GPU
- **Objective:** Describe each layer between a user request and the GPU: API and gateway, scheduler, engine, model runtime, kernels, drivers and hardware, and where each optimisation in this course lives.
- **Concepts:** request path; gateways and routers; schedulers and batchers; model executors; kernels and libraries; drivers and hardware; observability across layers.
- **Prerequisites:** `what-is-inference-engineering`
- **Practice:** none
- **Labs:** idea: an interactive stack diagram where clicking a layer lists its optimisations and lessons
- **Notation:** none new
- **Length:** 15 min

#### 1.3 `inference-arithmetic` — Back-of-the-envelope inference arithmetic
- **Objective:** Estimate weights memory, FLOPs per token, memory traffic per decode step and best-case throughput and latency for a model on given hardware, and compute speedups and Amdahl-style limits.
- **Concepts:** bytes per parameter by precision; FLOPs per token ($\approx 2N$); bytes moved per decode step; peak compute and bandwidth; time lower bounds; speedup and Amdahl's law; units and orders of magnitude.
- **Prerequisites:** `inference-stack`, `transformers-and-language-models/shapes-and-parameter-counts`
- **Practice:** new problem idea: `decode-time-lower-bound` (minimum per-token latency from weights size and bandwidth)
- **Labs:** `roofline-plotter` (calculator mode)
- **Notation:** FLOPs, FLOP/s, GB/s, $t \ge \max\left(\frac{\text{FLOPs}}{\text{peak}}, \frac{\text{bytes}}{\text{bandwidth}}\right)$
- **Length:** 25 min

#### 1.4 `gpu-architecture` — GPU architecture for inference
- **Objective:** Describe how a GPU executes work, with streaming multiprocessors, warps, tensor cores and a memory hierarchy from registers to high-bandwidth memory, and compare GPUs with other accelerators and CPUs for inference.
- **Concepts:** streaming multiprocessors; warps and threads; tensor cores and supported formats; registers, shared memory, caches and HBM; bandwidth and capacity by level; interconnects (PCIe, NVLink); GPU generations; TPUs and other accelerators; CPU inference trade-offs.
- **Prerequisites:** `inference-arithmetic`
- **Practice:** none
- **Labs:** `roofline-plotter` (hardware presets)
- **Notation:** SM, HBM, SRAM, TFLOP/s
- **Length:** 30 min

#### 1.5 `gpu-machine-setup` — Setting up a GPU machine
- **Objective:** Provision and connect to a remote GPU machine, install a compatible stack of drivers, toolkit and framework, verify it works, and keep the environment reproducible.
- **Concepts:** renting GPUs; SSH keys and remote development; driver, toolkit and framework version compatibility; containers with GPU access; verifying devices and running a smoke test; environment pinning; cost control (stopping idle machines).
- **Prerequisites:** `gpu-architecture`
- **Practice:** none
- **Labs:** idea: a compatibility matrix where the learner picks versions and sees whether the combination works
- **Notation:** none new
- **Length:** 25 min

---

## Module 2: Running a first model

Module slug: `first-model`. Goal: run, observe and serve an open model.

#### 2.1 `loading-an-open-model` — Choosing, downloading and loading an open model
- **Objective:** Choose an open-weight model for a task and hardware budget, check its licence, download it, load it in a chosen precision and inspect its configuration, tokenizer and memory footprint.
- **Concepts:** model selection criteria (size, licence, context, quality); weight file formats; loading in half precision; configuration inspection; tokenizer and chat template; measuring load time and memory.
- **Prerequisites:** `gpu-machine-setup`, `transformers-and-language-models/tokenisation`
- **Practice:** none
- **Labs:** `kv-cache-calculator` (weights-only mode)
- **Notation:** none new
- **Length:** 25 min

#### 2.2 `generate-and-stream` — Generating and streaming tokens
- **Objective:** Generate text from a loaded model, stream tokens as they are produced, and apply chat templates and sampling settings correctly.
- **Concepts:** generation APIs; streaming and incremental detokenisation; chat templates; sampling parameters; stop sequences; measuring time to first token informally.
- **Prerequisites:** `loading-an-open-model`, `transformers-and-language-models/decoding-strategies`
- **Practice:** none
- **Labs:** `sampling-controls`
- **Notation:** none new
- **Length:** 20 min

#### 2.3 `observing-gpu-resources` — GPU telemetry during inference
- **Objective:** Monitor GPU memory, utilisation, clocks, temperature and power during inference, and interpret what each metric does and does not say about efficiency.
- **Concepts:** device monitoring tools; allocated versus reserved memory; utilisation as a coarse metric; power and thermal throttling; clock behaviour; logging metrics over time.
- **Prerequisites:** `generate-and-stream`
- **Practice:** none
- **Labs:** idea: a replayed telemetry trace with annotations for prefill, decode and idle phases
- **Notation:** none new
- **Length:** 20 min

#### 2.4 `serving-over-http` — A first HTTP model server
- **Objective:** Wrap a model in an HTTP service with a chat-completions-style API and streaming responses, containerise it reproducibly, and load-test it with a few concurrent clients.
- **Concepts:** request and response schemas; server-sent event streaming; concurrency limits; containers and model weight caching; health checks; simple load tests; why naive servers waste the GPU.
- **Prerequisites:** `observing-gpu-resources`
- **Practice:** none
- **Labs:** `batching-simulator` (naive one-request-at-a-time mode)
- **Notation:** none new
- **Length:** 30 min

---

## Module 3: Inside generation

Module slug: `inside-generation`. Goal: understand exactly what computation generation performs.

#### 3.1 `tracing-the-forward-pass` — Tracing the forward pass
- **Objective:** Trace a single forward pass through an open model, recording tensor shapes, time and memory at each layer, and identify which operations dominate cost.
- **Concepts:** embedding, attention, feed-forward and output head costs; shapes at each stage; operation-level timing; matrix multiplication dominance; memory allocations; hooks for instrumentation.
- **Prerequisites:** `serving-over-http`
- **Practice:** none
- **Labs:** `shape-tracer` (timed trace mode)
- **Notation:** none new
- **Length:** 25 min

#### 3.2 `generation-loop` — A generation loop with no shortcuts
- **Objective:** Implement a minimal generation loop from scratch, with queries, keys and values computed under a causal mask, and measure how its cost grows with sequence length.
- **Concepts:** autoregressive loop; causal attention at inference; sampling step; stopping criteria; quadratic recomputation without caching; per-step timing.
- **Prerequisites:** `tracing-the-forward-pass`, `transformers-and-language-models/causal-masking`
- **Practice:** `stable-softmax`
- **Labs:** idea: a step counter showing recomputed versus new work per generated token
- **Notation:** none new
- **Length:** 25 min

#### 3.3 `prefill-and-decode` — Prefill and decode phases
- **Objective:** Distinguish the compute-heavy prefill phase from the memory-bound decode phase, explain their different performance characteristics, and predict which dominates for a workload.
- **Concepts:** prefill processes the prompt in parallel; decode generates one token at a time; arithmetic intensity of each phase; time to first token versus per-token latency; workload shapes (long prompt, long output).
- **Prerequisites:** `generation-loop`
- **Practice:** none
- **Labs:** `roofline-plotter` (prefill versus decode points)
- **Notation:** $T_{\text{prompt}}$, $T_{\text{out}}$
- **Length:** 20 min

#### 3.4 `kv-cache` — The key-value cache
- **Objective:** Explain why generation without caching recomputes past keys and values, implement a KV cache, and measure the speedup and the memory it costs.
- **Concepts:** caching keys and values per layer; appending new entries; attention with cached keys; linear versus quadratic work per step; cache layout; correctness checks against the uncached loop.
- **Prerequisites:** `prefill-and-decode`
- **Practice:** new problem idea: `kv-cache-append` (attention output for a new token given cached keys and values)
- **Labs:** `kv-cache-calculator`
- **Notation:** $\mathbf{K}_{1:t}$, $\mathbf{V}_{1:t}$
- **Length:** 30 min

#### 3.5 `kv-cache-memory` — KV-cache memory arithmetic
- **Objective:** Compute KV-cache size per token and per request from model configuration and precision, and derive how many concurrent requests fit in remaining GPU memory.
- **Concepts:** bytes per token $= 2 \times L \times n_{kv} \times d_h \times$ bytes; effect of grouped-query and latent attention; context length and batch size limits; memory left after weights and activations; worked allocation for a real configuration.
- **Prerequisites:** `kv-cache`, `transformers-and-language-models/grouped-query-attention`
- **Practice:** new problem idea: `max-concurrent-requests` (requests that fit given memory, model config and context length)
- **Labs:** `kv-cache-calculator`
- **Notation:** $M_{\text{KV}} = 2Ln_{kv}d_h b\,T$
- **Length:** 20 min

---

## Module 4: Measuring and profiling

Module slug: `measuring-and-profiling`. Goal: measure serving performance correctly, find system limits and locate the bottleneck before optimising anything.

#### 4.1 `latency-and-throughput-metrics` — Latency and throughput metrics
- **Objective:** Define and measure time to first token, time per output token, inter-token latency, end-to-end latency and throughput, and explain how they trade against each other.
- **Concepts:** TTFT; TPOT and inter-token latency; end-to-end latency; request and token throughput; per-user versus system throughput; streaming perception; measurement points (client versus server).
- **Prerequisites:** `kv-cache-memory`
- **Practice:** new problem idea: `latency-metrics` (TTFT, TPOT and end-to-end latency from token timestamps)
- **Labs:** `batching-simulator` (metrics panel)
- **Notation:** TTFT, TPOT, ITL, E2E
- **Length:** 20 min

#### 4.2 `slos-goodput-and-percentiles` — SLOs, goodput and percentiles
- **Objective:** Express service goals as latency SLOs on percentiles, compute goodput as throughput that meets the SLO, and report percentile distributions correctly, including why percentiles cannot be averaged.
- **Concepts:** service-level objectives; p50, p95, p99; tail latency; goodput; failure and timeout rates; variance and run-to-run noise; aggregating percentiles across hosts correctly.
- **Prerequisites:** `latency-and-throughput-metrics`, `mathematics-for-machine-learning/descriptive-statistics`
- **Practice:** new problem idea: `goodput` (fraction and rate of requests meeting TTFT and TPOT targets)
- **Labs:** idea: a latency histogram with SLO lines and a comparison of averaged versus pooled percentiles
- **Notation:** $p_{99}$, goodput
- **Length:** 20 min

#### 4.3 `benchmarking-methodology` — Benchmarking an inference server
- **Objective:** Benchmark a server with realistic workloads and arrival patterns, sweep load to find saturation, SLO-failure and out-of-memory boundaries, and report results reproducibly.
- **Concepts:** offline versus online benchmarks; open-loop arrivals (Poisson) versus closed-loop clients; prompt and output length distributions; warmup; load sweeps and the latency-throughput curve; saturation and OOM points; reporting settings and versions.
- **Prerequisites:** `slos-goodput-and-percentiles`
- **Practice:** none
- **Labs:** `batching-simulator` (load sweep)
- **Notation:** $\lambda$ (arrival rate)
- **Length:** 30 min

#### 4.4 `roofline-analysis` — Roofline analysis: which limit binds
- **Objective:** Compute the arithmetic intensity of operations, place them on a roofline for a given GPU, and decide whether to optimise compute, memory traffic or overheads.
- **Concepts:** arithmetic intensity (FLOPs per byte); ridge point; memory-bound and compute-bound regimes; intensity of matmul versus element-wise ops; effect of batch size on decode intensity; overhead-bound regimes.
- **Prerequisites:** `benchmarking-methodology`, `prefill-and-decode`
- **Practice:** new problem idea: `arithmetic-intensity` (intensity of an (m, k) by (k, n) matmul at a given precision)
- **Labs:** `roofline-plotter`
- **Notation:** $I = \frac{\text{FLOPs}}{\text{bytes}}$, $P = \min(\pi, \beta I)$
- **Length:** 25 min

#### 4.5 `profiling` — Profiling GPU workloads
- **Objective:** Profile inference with timeline (system-level) and kernel-level profilers, read traces to find gaps, slow kernels and synchronisation, and attribute time to model code.
- **Concepts:** framework profilers; timeline traces of CPU and GPU activity; kernel launch gaps; host-device synchronisation; kernel-level metrics (achieved bandwidth, occupancy, tensor-core use); annotation ranges; profile-guided optimisation loop.
- **Prerequisites:** `roofline-analysis`
- **Practice:** none
- **Labs:** idea: an interactive timeline trace with gaps and long kernels for the learner to diagnose
- **Notation:** none new
- **Length:** 30 min

#### 4.6 `capacity-planning` — Capacity planning for inference
- **Objective:** Turn benchmark results and traffic forecasts into a number of GPUs and replicas that meets SLOs with headroom, and estimate cost per million tokens.
- **Concepts:** peak versus average traffic; Little's law; utilisation targets and headroom; replicas and failure margins; cost per million input and output tokens; reserved versus on-demand capacity.
- **Prerequisites:** `benchmarking-methodology`
- **Practice:** new problem idea: `replicas-needed` (replicas for a peak request rate given per-replica goodput and headroom)
- **Labs:** `capacity-estimator` (inference mode)
- **Notation:** $L = \lambda W$
- **Length:** 20 min

---

## Module 5: Making one request cheaper

Module slug: `cheaper-requests`. Goal: cut the memory traffic and overhead of every forward pass.

#### 5.1 `number-formats` — Number formats for inference
- **Objective:** Compare BF16, FP16, FP8, INT8 and 4-bit formats by range, precision, hardware support and memory, and predict the speed and quality effects of each for weights, activations and the KV cache.
- **Concepts:** floating versus integer formats; FP8 variants; INT8 and INT4; block and micro-scaling formats; hardware support by generation; memory and bandwidth savings; where precision matters most.
- **Prerequisites:** `capacity-planning`, `mathematics-for-machine-learning/floating-point`
- **Practice:** none
- **Labs:** `quantisation-explorer`
- **Notation:** BF16, FP8 (E4M3, E5M2), INT8, INT4
- **Length:** 20 min

#### 5.2 `weight-quantisation` — Weight quantisation methods
- **Objective:** Quantise weights with round-to-nearest, per-channel and group-wise scales, and understand activation-aware scaling, second-order error compensation and outlier smoothing methods.
- **Concepts:** scale and zero-point; symmetric and asymmetric; per-tensor, per-channel and per-group; outlier channels; activation-aware weight scaling; Hessian-based error compensation; smoothing activation outliers into weights; calibration data; measuring quality loss.
- **Prerequisites:** `number-formats`
- **Practice:** new problem idea: `quantize-dequantize` (symmetric per-channel int8 quantisation and reconstruction error)
- **Labs:** `quantisation-explorer` (group size and outlier controls)
- **Notation:** $q = \operatorname{round}(x/s) + z$, $\hat{x} = s(q - z)$
- **Length:** 30 min

#### 5.3 `activation-and-kv-quantisation` — Activation and KV-cache quantisation
- **Objective:** Quantise activations for integer or FP8 matrix multiplication and quantise the KV cache to raise concurrency, and evaluate the effect on long-context quality.
- **Concepts:** dynamic versus static activation scales; per-token scaling; FP8 matmuls; KV-cache quantisation per head or per channel; memory and concurrency gains; quality evaluation on long contexts.
- **Prerequisites:** `weight-quantisation`
- **Practice:** none
- **Labs:** `kv-cache-calculator` (KV precision slider)
- **Notation:** none new
- **Length:** 20 min

#### 5.4 `graph-compilation-and-fusion` — Graph compilation and kernel fusion
- **Objective:** Use graph compilers to fuse element-wise operations, reduce memory traffic and launch overhead, and understand graph breaks, recompilation and dynamic shapes.
- **Concepts:** eager versus compiled execution; operator fusion; memory traffic saved; graph capture and graph breaks; dynamic shapes and recompilation; autotuning; compile-time cost.
- **Prerequisites:** `activation-and-kv-quantisation`, `profiling`
- **Practice:** none
- **Labs:** idea: a sequence of element-wise ops that the learner fuses, watching bytes moved and kernel count drop
- **Notation:** none new
- **Length:** 25 min

#### 5.5 `cuda-graphs` — Capturing and replaying GPU graphs
- **Objective:** Remove CPU launch overhead from decode steps by capturing a sequence of kernels once and replaying it, and handle the static-shape and memory constraints this imposes.
- **Concepts:** launch overhead in small-batch decode; graph capture and replay; static memory addresses; padding to captured batch sizes; multiple graphs per batch bucket; interaction with dynamic schedulers.
- **Prerequisites:** `graph-compilation-and-fusion`
- **Practice:** none
- **Labs:** idea: a timeline before and after graph replay showing launch gaps disappearing
- **Notation:** none new
- **Length:** 20 min

---

## Module 6: Kernels

Module slug: `kernels`. Goal: understand and write the GPU kernels that dominate inference.

#### 6.1 `gpu-programming-model` — The GPU programming model
- **Objective:** Understand grids, blocks, threads and warps, memory coalescing, shared memory and occupancy, and see how a tiled matrix multiplication uses them.
- **Concepts:** kernels and launches; thread hierarchy; global, shared and register memory; coalesced access; bank conflicts in outline; occupancy; tiling for data reuse; tensor-core matrix instructions in outline.
- **Prerequisites:** `cuda-graphs`, `gpu-architecture`
- **Practice:** new problem idea: `tiled-matmul` (blocked matrix multiplication with a tile size parameter)
- **Labs:** idea: a tiled matmul animation showing tiles loaded into shared memory and reused
- **Notation:** grid, block, warp
- **Length:** 30 min

#### 6.2 `triton-kernels` — Writing kernels in a block-level language
- **Objective:** Write, test and benchmark simple GPU kernels in a block-level kernel language, such as a fused element-wise operation, a row-wise softmax and a matrix multiplication, and autotune their block sizes.
- **Concepts:** block-level programming model; program ids and offsets; masks for boundaries; loads, stores and reductions; fused softmax; autotuning configurations; correctness tests against a reference.
- **Prerequisites:** `gpu-programming-model`
- **Practice:** `stable-softmax` (the kernel's reference)
- **Labs:** none
- **Notation:** none new
- **Length:** 40 min

#### 6.3 `tiled-attention-and-online-softmax` — Streaming softmax and attention in tiles
- **Objective:** Compute softmax in a single streaming pass with running maxima and sums, and use it to compute attention over tiles of keys without materialising the full score matrix.
- **Concepts:** the score matrix memory problem; online softmax recurrence; rescaling partial sums; tiling over keys and queries; numerical stability; equivalence to standard attention.
- **Prerequisites:** `triton-kernels`, `transformers-and-language-models/scaled-dot-product-attention`
- **Practice:** `stable-softmax`; new problem idea: `online-softmax` (single-pass softmax with running max and sum)
- **Labs:** idea: tiles of keys streamed through a running max and sum display, matching the full softmax at the end
- **Notation:** $m_i = \max(m_{i-1}, x_i)$, $\ell_i = \ell_{i-1}e^{m_{i-1} - m_i} + e^{x_i - m_i}$
- **Length:** 30 min

#### 6.4 `flash-attention` — Fused, IO-aware attention kernels
- **Objective:** Explain how fused attention kernels keep tiles in on-chip memory to cut memory traffic, how the backward pass recomputes instead of storing, and how decode-time and paged variants differ.
- **Concepts:** IO-aware algorithm design; fusing score, softmax and value products; recomputation in the backward pass; parallelisation over heads and sequence; decode-specialised kernels and split-K; attention over non-contiguous memory blocks (used by the paged KV cache in module 8); hardware-specific versions.
- **Prerequisites:** `tiled-attention-and-online-softmax`
- **Practice:** none
- **Labs:** `roofline-plotter` (standard versus fused attention)
- **Notation:** none new
- **Length:** 30 min

---

## Module 7: Decoding acceleration

Module slug: `decoding-acceleration`. Goal: generate more tokens per expensive forward pass.

#### 7.1 `speculative-decoding` — Guess, then verify: speculative decoding
- **Objective:** Use a cheap draft model to propose several tokens and a target model to verify them in one pass, prove that rejection sampling preserves the target distribution, and estimate the speedup from acceptance rates.
- **Concepts:** draft and target models; parallel verification; acceptance and rejection with residual resampling; distribution preservation; expected accepted tokens; draft length choice; cost of the draft; batch-size effects.
- **Prerequisites:** `flash-attention`, `mathematics-for-machine-learning/monte-carlo`
- **Practice:** new problem idea: `speculative-accept` (number of accepted draft tokens given probabilities and uniform draws)
- **Labs:** `speculative-decoding-sim`
- **Notation:** $\alpha$ (acceptance rate), $\gamma$ (draft length), $\mathbb{E}[\text{tokens}] = \frac{1 - \alpha^{\gamma + 1}}{1 - \alpha}$
- **Length:** 30 min

#### 7.2 `self-speculation` — Extra heads, feature-level drafting and multi-token prediction
- **Objective:** Compare speculation methods that need no separate draft model, including extra decoding heads, feature-level drafters, tree verification, n-gram lookup and models trained to predict several tokens at once.
- **Concepts:** extra prediction heads; drafting from hidden features; tree-structured candidates and tree attention; prompt-lookup drafting; multi-token prediction training; choosing a method by workload.
- **Prerequisites:** `speculative-decoding`
- **Practice:** none
- **Labs:** `speculative-decoding-sim` (tree mode)
- **Notation:** none new
- **Length:** 25 min

---

## Module 8: Serving many requests at once

Module slug: `many-requests-at-once`. Goal: understand the scheduling and memory techniques at the heart of modern serving engines.

#### 8.1 `continuous-batching` — From static to continuous batching
- **Objective:** Explain why batching raises throughput for memory-bound decode, compare static, dynamic and continuous (iteration-level) batching, and see how continuous batching removes idle slots.
- **Concepts:** batching amortises weight reads; static batching and padding waste; dynamic batching windows; iteration-level scheduling; joining and leaving mid-flight; throughput-latency trade-off with batch size.
- **Prerequisites:** `self-speculation`
- **Practice:** none
- **Labs:** `batching-simulator`
- **Notation:** $B$ (batch size)
- **Length:** 25 min

#### 8.2 `paged-kv-memory` — Paged KV-cache memory
- **Objective:** Manage KV-cache memory in fixed-size blocks with a block table, eliminating fragmentation from variable-length requests, and enable copy-on-write sharing.
- **Concepts:** contiguous allocation and fragmentation; fixed-size blocks; block tables; attention kernels over non-contiguous blocks; copy-on-write for parallel sampling and beams; block size trade-offs.
- **Prerequisites:** `continuous-batching`
- **Practice:** new problem idea: `block-table-alloc` (allocate and free KV blocks for a request trace)
- **Labs:** idea: a memory grid where requests claim and release blocks, comparing contiguous and paged fragmentation
- **Notation:** block size $b$
- **Length:** 25 min

#### 8.3 `scheduling-and-chunked-prefill` — Scheduling, preemption and chunked prefill
- **Objective:** Schedule prefill and decode work together, split long prompts into chunks to protect decode latency, choose a chunk size, and handle memory pressure with preemption.
- **Concepts:** prefill-decode interference; chunked prefill; token budget per iteration; chunk size trade-offs; priorities and fairness; preemption by swapping or recomputation; admission control.
- **Prerequisites:** `paged-kv-memory`
- **Practice:** none
- **Labs:** `batching-simulator` (chunked prefill toggle)
- **Notation:** token budget per step
- **Length:** 25 min

#### 8.4 `prefix-caching` — Prefix caching
- **Objective:** Reuse KV-cache entries for shared prompt prefixes across requests with hash-based block caching and radix-tree structures, and manage eviction and cache churn.
- **Concepts:** shared system prompts and multi-turn chats; block hashing; radix trees over token sequences; reference counting; eviction policies; cache hit rate and churn; cache-aware request ordering.
- **Prerequisites:** `scheduling-and-chunked-prefill`, `system-design-fundamentals/caching-patterns`
- **Practice:** new problem idea: `longest-cached-prefix` (longest cached prefix length for a token list given cached sequences)
- **Labs:** idea: a radix tree that grows as prompts arrive, with hits highlighted and LRU eviction under a memory cap
- **Notation:** hit rate
- **Length:** 25 min

---

## Module 9: Multi-GPU and distributed inference

Module slug: `distributed-inference`. Goal: serve models that do not fit, or do not run fast enough, on one GPU.

#### 9.1 `collective-communication` — Collective communication
- **Objective:** Understand all-reduce, all-gather, reduce-scatter and all-to-all, estimate their cost with ring and tree algorithms, and relate cost to interconnect bandwidth and topology.
- **Concepts:** point-to-point versus collective operations; ring all-reduce cost; tree algorithms; bandwidth and latency terms; intra-node versus inter-node links; communication libraries; overlapping communication with compute.
- **Prerequisites:** `prefix-caching`, `transformers-and-language-models/distributed-training`
- **Practice:** new problem idea: `ring-allreduce-time` (estimated all-reduce time from size, devices and bandwidth)
- **Labs:** `parallelism-planner` (communication panel)
- **Notation:** $t_{\text{ring}} \approx 2\frac{p - 1}{p}\frac{n}{\beta}$
- **Length:** 25 min

#### 9.2 `tensor-parallelism` — Splitting each layer across GPUs
- **Objective:** Split attention heads and feed-forward matrices across GPUs with column- and row-parallel layouts, place the required collectives, and estimate the latency benefit and communication cost.
- **Concepts:** column-parallel and row-parallel linear layers; head-parallel attention; all-reduce per block; sharded KV cache; scaling limits within a node; sequence parallelism for norms.
- **Prerequisites:** `collective-communication`
- **Practice:** none
- **Labs:** `parallelism-planner`
- **Notation:** TP degree $t$
- **Length:** 25 min

#### 9.3 `pipeline-and-context-parallelism` — Pipeline and context parallelism
- **Objective:** Split a model by layers across devices with pipeline parallelism and split long sequences across devices with context parallelism, and compare them with tensor parallelism for inference.
- **Concepts:** layer partitioning; micro-batches and bubbles at inference; cross-node scaling; ring attention for long contexts; splitting prefill across devices; choosing combined parallelism layouts.
- **Prerequisites:** `tensor-parallelism`
- **Practice:** none
- **Labs:** `parallelism-planner` (pipeline and context modes)
- **Notation:** PP degree, CP degree
- **Length:** 25 min

#### 9.4 `moe-inference` — Serving mixture-of-experts models
- **Objective:** Explain how sparse expert activation changes memory and compute at inference, serve MoE models with expert parallelism and all-to-all routing, and place experts to balance load.
- **Concepts:** total versus active parameters; memory capacity requirements; expert parallelism; all-to-all dispatch and combine; load imbalance and hot experts; expert placement and replication; small-batch decode inefficiency.
- **Prerequisites:** `pipeline-and-context-parallelism`, `transformers-and-language-models/mixture-of-experts`
- **Practice:** none
- **Labs:** `parallelism-planner` (expert-parallel mode)
- **Notation:** EP degree, $k$ active experts
- **Length:** 25 min

#### 9.5 `prefill-decode-disaggregation` — Disaggregating prefill and decode
- **Objective:** Run prefill and decode on separate GPU pools, transfer KV caches between them, size each pool independently, and know when disaggregation pays off.
- **Concepts:** interference between phases; separate pools and their tuning; KV-cache transfer cost and links; pool sizing ratios; scheduling across pools; when colocation is better.
- **Prerequisites:** `moe-inference`
- **Practice:** none
- **Labs:** `batching-simulator` (disaggregated mode)
- **Notation:** none new
- **Length:** 25 min

---

## Module 10: Serving runtimes

Module slug: `serving-runtimes`. Goal: choose and configure the right runtime for a deployment.

#### 10.1 `serving-engine-architectures` — Inside open serving engines
- **Objective:** Compare the architectures of leading open-source serving engines, including schedulers, memory managers, frontends and programming models, and choose one for a workload.
- **Concepts:** engine components (API server, scheduler, executor, memory manager); scheduling policies; prefix-cache structures; structured generation support; multi-model and adapter support; configuration knobs that matter most.
- **Prerequisites:** `prefill-decode-disaggregation`
- **Practice:** none
- **Labs:** idea: a feature and architecture comparison table that the learner filters by workload needs
- **Notation:** none new
- **Length:** 30 min

#### 10.2 `vendor-optimised-runtimes` — Hardware-specific runtimes
- **Objective:** Understand ahead-of-time engine building, hardware-specific kernels and quantisation paths in vendor-optimised runtimes, and weigh their speed against flexibility and portability.
- **Concepts:** ahead-of-time compilation into engines; kernel selection and plugins; in-flight batching implementations; FP8 and INT4 paths; build-time versus run-time configuration; portability trade-offs; non-GPU accelerator runtimes.
- **Prerequisites:** `serving-engine-architectures`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 10.3 `edge-and-cpu-inference` — Edge, CPU and on-device inference
- **Objective:** Run models on laptops, phones and CPUs with lightweight runtimes and aggressively quantised single-file formats, and understand the memory-bandwidth limits that govern on-device speed.
- **Concepts:** lightweight C and C++ runtimes; quantised single-file model formats; CPU vector instructions; unified memory on laptops; mobile and browser inference; battery and thermal limits; offloading layers between CPU and GPU.
- **Prerequisites:** `vendor-optimised-runtimes`
- **Practice:** none
- **Labs:** `roofline-plotter` (laptop and phone presets)
- **Notation:** none new
- **Length:** 25 min

---

## Module 11: Production inference

Module slug: `production-inference`. Goal: operate inference services at scale.

#### 11.1 `autoscaling-and-cold-starts` — Autoscaling and cold starts
- **Objective:** Scale model replicas with demand using queue- and latency-based signals, reduce cold-start time from weight loading and compilation, and plan for GPU capacity constraints.
- **Concepts:** scaling signals (queue depth, concurrency, KV usage); scale-up latency; weight loading from fast storage; snapshotting compiled state; scale-to-zero trade-offs; GPU scarcity and multi-region capacity.
- **Prerequisites:** `edge-and-cpu-inference`, `system-design-fundamentals/scaling-up-and-out`
- **Practice:** none
- **Labs:** idea: a traffic spike hitting a fleet where the learner tunes scaling thresholds and sees SLO violations during cold starts
- **Notation:** none new
- **Length:** 25 min

#### 11.2 `llm-aware-routing` — Routing requests across model replicas
- **Objective:** Route requests across replicas using prefix-cache affinity, load and KV-cache pressure rather than round-robin, and balance cache hit rates against hot spots.
- **Concepts:** limitations of round-robin for LLMs; cache-aware routing with prefix hashing; least-load and KV-utilisation signals; consistent hashing with bounded loads; session affinity; fairness across tenants.
- **Prerequisites:** `autoscaling-and-cold-starts`, `system-design-fundamentals/load-balancing`
- **Practice:** none
- **Labs:** `consistent-hash-ring` (cache-affinity mode)
- **Notation:** none new
- **Length:** 25 min

#### 11.3 `multi-lora-serving` — Serving many adapters on one base model
- **Objective:** Serve many fine-tuned low-rank adapters on a shared base model, batching requests for different adapters together and managing adapter memory.
- **Concepts:** shared base weights; per-request adapter selection; batched low-rank kernels for heterogeneous adapters; adapter caching and swapping; limits on rank and count; cost benefits for multi-tenant products.
- **Prerequisites:** `llm-aware-routing`, `transformers-and-language-models/parameter-efficient-fine-tuning`
- **Practice:** new problem idea: `batched-lora` (apply different LoRA adapters to rows of a batch)
- **Labs:** none
- **Notation:** none new
- **Length:** 20 min

#### 11.4 `long-context-and-multimodal-serving` — Serving long-context and multimodal models
- **Objective:** Serve very long prompts and multimodal inputs efficiently, managing KV memory, prefill cost, image and audio encoders and cache offloading.
- **Concepts:** long-prompt prefill cost; KV offloading to CPU or storage; context caching across requests; encoder scheduling for images and audio; token counts for multimodal inputs; quality-cost trade-offs of context compression.
- **Prerequisites:** `multi-lora-serving`, `transformers-and-language-models/long-context`
- **Practice:** none
- **Labs:** `kv-cache-calculator` (long-context mode)
- **Notation:** none new
- **Length:** 25 min

#### 11.5 `inference-reliability-and-cost` — Reliability and cost of inference services
- **Objective:** Keep inference services reliable through health checks, timeouts, graceful degradation and safe model rollouts, and reduce cost per token with the right mix of hardware, batching and precision.
- **Concepts:** GPU failure modes; health and readiness checks; request timeouts and cancellation; overload protection; canary and shadow rollouts for models; numerical regression tests; cost levers and cost-per-token dashboards.
- **Prerequisites:** `long-context-and-multimodal-serving`, `system-design-fundamentals/timeouts-retries-and-idempotency`
- **Practice:** none
- **Labs:** `timeout-and-retry-designer`
- **Notation:** none new
- **Length:** 25 min

---

## Module 12: Capstone

Module slug: `inference-capstone`. Goal: bring the course together by building and investigating.

#### 12.1 `build-a-mini-engine` — Building a minimal serving engine
- **Objective:** Build a small serving engine with a paged KV cache, continuous batching, prefix caching and a streaming API, benchmark it against a naive server, and document its design.
- **Concepts:** engine architecture; block manager; scheduler loop; model executor with cached attention; streaming frontend; benchmark design; profiling and iterating.
- **Prerequisites:** `inference-reliability-and-cost`
- **Practice:** none
- **Labs:** `batching-simulator` (compare with your engine's numbers)
- **Notation:** none new
- **Length:** 120 min

#### 12.2 `inference-research-project` — An inference research project
- **Objective:** Pick an open question in inference (a new quantisation scheme, a scheduling policy, a speculation method), design an experiment, measure it properly and write up the result.
- **Concepts:** finding open problems from recent systems papers; hypothesis and metrics; controlled benchmarks; ablations; write-up and reproducibility; career paths and interview preparation in inference engineering.
- **Prerequisites:** `build-a-mini-engine`, `ai-research-methods/baselines-and-ablations`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 90 min

<!-- prettier-ignore-end -->
