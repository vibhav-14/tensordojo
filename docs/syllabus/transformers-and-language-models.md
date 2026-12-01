# Transformers and Language Models

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Learn · Slug: `transformers-and-language-models`

## Summary

How modern language models work, built up from first principles and finished by writing a small GPT-style model from scratch. The course covers tokenisation and the language-modelling objective, attention and the transformer block in full detail, pretraining at scale (data, scaling laws, compute and memory budgets, distributed training), the architectural refinements found in current open-weight models (grouped-query and latent attention, mixture of experts, long context, gated feed-forward layers), decoding, fine-tuning and alignment, reasoning models, multimodal models, interpretability and evaluation. Reinforcement-learning methods for language models are taught in depth in the reinforcement learning course and linked from here.

## Prerequisites

- `deep-learning-foundations`, modules 1-3 and lessons `word-embeddings` and `sequence-to-sequence`.
- `mathematics-for-machine-learning`: matrix multiplication, softmax and log-sum-exp, cross-entropy and perplexity.

## Modules

1. Text as data (4 lessons)
2. Attention in depth (6)
3. Assembling the transformer (5)
4. Pretraining at scale (7)
5. Modern architectures (7)
6. Generation (3)
7. Adaptation and alignment (8)
8. Beyond text (3)
9. Understanding and evaluating models (2)

---

## Module 1: Text as data

Module slug: `text-as-data`. Goal: turn text into token sequences and understand what it means to model them.

#### 1.1 `tokenisation` — Tokenisation
- **Objective:** Explain why models operate on subword tokens, train a byte-pair encoding tokenizer on a small corpus, and predict how tokenisation affects sequence length, cost and model behaviour across languages, numbers and code.
- **Concepts:** character, word and subword units; byte-pair encoding merges; byte-level fallback; unigram and WordPiece alternatives in outline; special tokens; vocabulary size trade-offs; tokenisation artefacts (numbers, whitespace, rare languages); counting tokens for cost and context.
- **Prerequisites:** `deep-learning-foundations/nlp-tasks`
- **Practice:** new problem idea: `bpe-merge-step` (apply one most-frequent-pair merge to a token list)
- **Labs:** `tokenizer-workbench`
- **Notation:** $V$, $|V|$, $(x_1, \dots, x_T)$
- **Length:** 30 min

#### 1.2 `n-gram-language-models` — Counting-based language models
- **Objective:** Build n-gram language models from counts with smoothing, generate text from them, and measure them with perplexity, establishing a baseline and the vocabulary of language modelling.
- **Concepts:** the chain rule over tokens; Markov assumption; count-based estimates; add-k and back-off smoothing; sparsity; sampling from a model; perplexity on held-out text.
- **Prerequisites:** `tokenisation`, `mathematics-for-machine-learning/perplexity-and-compression`
- **Practice:** new problem idea: `bigram-perplexity` (perplexity of a sentence under add-one bigram counts)
- **Labs:** idea: generate text from a bigram or trigram model trained on a pasted paragraph, with the next-token table visible
- **Notation:** $p(x_t \mid x_{t-n+1:t-1})$, $p(x_{1:T}) = \prod_t p(x_t \mid x_{<t})$
- **Length:** 20 min

#### 1.3 `language-modelling-objective` — Neural next-token prediction
- **Objective:** Train a neural network to predict the next token with cross-entropy over the vocabulary, using teacher forcing over shifted sequences, and relate the loss to perplexity and bits per byte.
- **Concepts:** autoregressive factorisation; inputs and shifted targets; teacher forcing; per-token cross-entropy averaged over positions; padding and loss masks; perplexity; why next-token prediction learns so much.
- **Prerequisites:** `n-gram-language-models`, `mathematics-for-machine-learning/cross-entropy`
- **Practice:** `stable-softmax`; new problem idea: `masked-token-loss` (mean cross-entropy over non-padding positions)
- **Labs:** idea: a sentence where each position shows the model's top predictions and the loss on the true next token
- **Notation:** $\mathcal{L} = -\frac{1}{T}\sum_t\log p_\theta(x_t \mid x_{<t})$
- **Length:** 20 min

#### 1.4 `embeddings-and-output-heads` — Token embeddings and the output head
- **Objective:** Map token ids to vectors with an embedding table, map hidden states back to logits with an output projection, and understand weight tying and the cost of large vocabularies.
- **Concepts:** embedding lookup; unembedding (language-model head); logits over the vocabulary; weight tying; embedding scaling; memory and compute of the output layer; softmax over large vocabularies.
- **Prerequisites:** `language-modelling-objective`, `deep-learning-foundations/word-embeddings`
- **Practice:** `stable-softmax`
- **Labs:** `shape-tracer` (embedding and head)
- **Notation:** $\mathbf{E} \in \mathbb{R}^{|V| \times d}$, $\mathbf{z} = \mathbf{W}_U\mathbf{h}$, $\mathbf{W}_U = \mathbf{E}$ (tied)
- **Length:** 15 min

---

## Module 2: Attention in depth

Module slug: `attention-in-depth`. Goal: understand self-attention completely, from intuition to an efficient batched implementation.

#### 2.1 `attention-as-lookup` — Attention as a soft lookup table
- **Objective:** Understand attention as retrieving a weighted mixture of values according to query-key similarity, and contrast it with a hard dictionary lookup and with recurrence.
- **Concepts:** queries, keys and values; similarity scores; softmax weights; weighted averages of values; attention as content-based addressing; why attention removes the recurrent bottleneck.
- **Prerequisites:** `embeddings-and-output-heads`, `deep-learning-foundations/sequence-to-sequence`
- **Practice:** `cosine-similarity-matrix`; `stable-softmax`
- **Labs:** `attention-heatmap`
- **Notation:** $\mathbf{q}$, $\mathbf{k}_j$, $\mathbf{v}_j$, $\alpha_j$
- **Length:** 20 min

#### 2.2 `scaled-dot-product-attention` — Scaled dot-product attention
- **Objective:** Compute attention for a whole sequence with matrix products, explain the $1/\sqrt{d_k}$ scaling from variance arguments, and implement it stably and efficiently.
- **Concepts:** score matrix $\mathbf{Q}\mathbf{K}^\top$; scaling by $\sqrt{d_k}$ and softmax saturation; row-wise softmax; output $\mathbf{A}\mathbf{V}$; quadratic cost in sequence length; numerical stability.
- **Prerequisites:** `attention-as-lookup`, `mathematics-for-machine-learning/sums-of-random-variables`
- **Practice:** `stable-softmax`; new problem idea: `scaled-dot-attention` (attention outputs with an optional mask)
- **Labs:** `attention-heatmap` (scaling toggle)
- **Notation:** $\operatorname{Attention}(\mathbf{Q}, \mathbf{K}, \mathbf{V}) = \operatorname{softmax}\left(\frac{\mathbf{Q}\mathbf{K}^\top}{\sqrt{d_k}}\right)\mathbf{V}$
- **Length:** 25 min

#### 2.3 `self-attention-from-scratch` — Implementing self-attention
- **Objective:** Implement a self-attention layer with learned query, key and value projections, check its shapes and gradients, and see it learn a simple copying or matching task.
- **Concepts:** projection matrices; self versus cross-attention; batched implementation; parameter counts; permutation equivariance without positions; a toy task to verify learning.
- **Prerequisites:** `scaled-dot-product-attention`
- **Practice:** new problem idea: `self-attention-layer` (single-head self-attention forward pass from given weights)
- **Labs:** `attention-heatmap` (learned-weights mode)
- **Notation:** $\mathbf{Q} = \mathbf{X}\mathbf{W}_Q$, $\mathbf{K} = \mathbf{X}\mathbf{W}_K$, $\mathbf{V} = \mathbf{X}\mathbf{W}_V$
- **Length:** 30 min

#### 2.4 `causal-masking` — Causal masks and padding masks
- **Objective:** Prevent attention to future tokens with a causal mask and to padding with a padding mask, and see how masking turns one forward pass into training on every prefix at once.
- **Concepts:** causal (look-ahead) mask; adding $-\infty$ before softmax; padding masks; combining masks; training on all positions in parallel; attention sinks in outline; prefix-LM masks.
- **Prerequisites:** `self-attention-from-scratch`
- **Practice:** `stable-softmax` (rows with masked entries); new problem idea: `causal-mask` (build an additive causal mask with padding)
- **Labs:** `attention-heatmap` (mask overlay)
- **Notation:** $\mathbf{M}_{ij} = -\infty$ for $j > i$
- **Length:** 20 min

#### 2.5 `multi-head-attention` — Many heads in parallel
- **Objective:** Split attention into several heads that attend to different patterns, implement the reshape-and-merge efficiently, and interpret common head behaviours.
- **Concepts:** splitting $d_{\text{model}}$ into heads; parallel attention per head; concatenation and output projection; parameter and compute cost versus a single head; head specialisation (positional, syntactic, induction heads) in outline.
- **Prerequisites:** `causal-masking`, `deep-learning-foundations/vectorisation-and-einsum`
- **Practice:** new problem idea: `split-heads` (reshape a (B, T, D) tensor into (B, H, T, D/H) and back)
- **Labs:** `attention-heatmap` (multi-head grid); `shape-tracer`
- **Notation:** $h$, $d_k = d_{\text{model}}/h$, $\operatorname{MHA}(\mathbf{X}) = [\operatorname{head}_1; \dots; \operatorname{head}_h]\mathbf{W}_O$
- **Length:** 25 min

#### 2.6 `positional-information` — Telling attention about order
- **Objective:** Inject word-order information with learned and sinusoidal absolute encodings and with relative schemes such as rotary embeddings and linear attention biases, and compare how each extrapolates to longer sequences.
- **Concepts:** permutation equivariance; learned absolute positions; sinusoidal encodings; relative position biases; rotary position embeddings as rotations of query and key pairs; linear distance biases; length extrapolation.
- **Prerequisites:** `multi-head-attention`, `mathematics-for-machine-learning/orthonormal-bases`
- **Practice:** new problem idea: `apply-rope` (apply rotary embeddings to a query matrix)
- **Labs:** `positional-encoding-viewer`
- **Notation:** $PE_{(p, 2i)} = \sin(p/10000^{2i/d})$, $\mathbf{R}_{\Theta, p}$, $\langle\mathbf{R}_m\mathbf{q}, \mathbf{R}_n\mathbf{k}\rangle$ depends on $m - n$
- **Length:** 30 min

---

## Module 3: Assembling the transformer

Module slug: `assembling-the-transformer`. Goal: assemble complete transformer models and build one.

#### 3.1 `transformer-block` — Anatomy of a transformer block
- **Objective:** Assemble attention, a feed-forward network, residual connections and normalisation into a block, compare pre-norm and post-norm, and view the model as a residual stream that blocks read from and write to.
- **Concepts:** block structure; residual connections; pre-norm versus post-norm; layer norm versus RMS norm; residual stream view; dropout placement; stacking blocks.
- **Prerequisites:** `positional-information`, `deep-learning-foundations/normalisation-layers`, `deep-learning-foundations/residual-connections`
- **Practice:** new problem idea: `rmsnorm` shared with deep learning foundations
- **Labs:** `shape-tracer` (block view)
- **Notation:** $\mathbf{x} \leftarrow \mathbf{x} + \operatorname{Attn}(\operatorname{Norm}(\mathbf{x}))$, $\mathbf{x} \leftarrow \mathbf{x} + \operatorname{FFN}(\operatorname{Norm}(\mathbf{x}))$
- **Length:** 25 min

#### 3.2 `feed-forward-and-gated-units` — Feed-forward layers and gated linear units
- **Objective:** Implement the position-wise feed-forward network, explain its role as key-value memory, and implement gated variants with two input projections and a gate, adjusting width to keep parameters fixed.
- **Concepts:** expansion ratio; activation choice; gated linear units; SwiGLU and GeGLU; width adjustment for gated variants; feed-forward layers as memories; share of parameters and compute.
- **Prerequisites:** `transformer-block`, `deep-learning-foundations/activation-functions`
- **Practice:** new problem idea: `swiglu` (SwiGLU feed-forward forward pass)
- **Labs:** idea: a feed-forward block diagram with a toggle between plain and gated variants showing parameter counts
- **Notation:** $\operatorname{FFN}(\mathbf{x}) = \mathbf{W}_2\,g(\mathbf{W}_1\mathbf{x})$, $\operatorname{SwiGLU}(\mathbf{x}) = \mathbf{W}_2(\operatorname{SiLU}(\mathbf{W}_1\mathbf{x}) \odot \mathbf{W}_3\mathbf{x})$
- **Length:** 20 min

#### 3.3 `architecture-families` — Encoders, decoders and encoder-decoders
- **Objective:** Compare encoder-only, decoder-only and encoder-decoder transformers by masking, objective and typical use, and explain why decoder-only models dominate generative language modelling.
- **Concepts:** bidirectional encoders and masked-token training; decoder-only causal models; encoder-decoder with cross-attention; span-corruption objectives; classification heads; strengths and costs of each family.
- **Prerequisites:** `feed-forward-and-gated-units`
- **Practice:** none
- **Labs:** `attention-heatmap` (mask patterns for each family)
- **Notation:** [CLS], [MASK]
- **Length:** 20 min

#### 3.4 `shapes-and-parameter-counts` — Tracing shapes and counting parameters
- **Objective:** Trace tensor shapes through a full forward pass and compute parameter counts, activation memory and FLOPs per token for a given configuration.
- **Concepts:** configuration hyperparameters (layers, width, heads, vocabulary, context); parameters per block ($\approx 12d^2$); embedding parameters; FLOPs per token ($\approx 2N$ forward); activation memory; how each hyperparameter scales cost.
- **Prerequisites:** `architecture-families`, `mathematics-for-machine-learning/asymptotic-notation`
- **Practice:** new problem idea: `transformer-param-count` (parameter count from a configuration)
- **Labs:** `shape-tracer`
- **Notation:** $N$, $L$, $d_{\text{model}}$, $d_{\text{ff}}$, $n_{\text{ctx}}$
- **Length:** 25 min

#### 3.5 `build-a-gpt` — Building a small GPT from scratch
- **Objective:** Implement, train and sample from a small decoder-only transformer on a character- or subword-level corpus, verifying each component against earlier lessons and reaching a sensible validation loss.
- **Concepts:** model assembly; data batching into fixed-length windows; training loop with AdamW and warmup; evaluation loss; sampling loop; overfitting checks; small ablations (remove positions, fewer heads).
- **Prerequisites:** `shapes-and-parameter-counts`, `deep-learning-foundations/learning-rate-schedules`
- **Practice:** `stable-softmax`
- **Labs:** idea: a training dashboard replaying a small run, with samples improving as loss falls
- **Notation:** none new
- **Length:** 60 min

---

## Module 4: Pretraining at scale

Module slug: `pretraining-at-scale`. Goal: understand what it takes to pretrain a large model and how to budget it.

#### 4.1 `pretraining-data` — Pretraining data
- **Objective:** Describe how pretraining corpora are collected, filtered, deduplicated and mixed, and explain how data quality and composition shape model capabilities.
- **Concepts:** web crawls and curated sources; text extraction; language identification; quality filtering (heuristic and model-based); exact and near-duplicate removal; toxicity and personal data filtering; domain mixtures and upsampling; data repetition and epochs; licensing considerations.
- **Prerequisites:** `build-a-gpt`
- **Practice:** new problem idea: `minhash-signature` (MinHash signatures for near-duplicate detection)
- **Labs:** idea: a mixture designer where the learner sets domain weights and sees tokens per domain and epochs over each source
- **Notation:** none new
- **Length:** 25 min

#### 4.2 `pretraining-objectives` — Pretraining objectives
- **Objective:** Compare causal language modelling, masked language modelling, span corruption, prefix language modelling and fill-in-the-middle, and choose an objective for a target use.
- **Concepts:** causal LM; masked LM and masking rates; span corruption; prefix LM; fill-in-the-middle for code; multi-token prediction objectives; objective choice and downstream behaviour.
- **Prerequisites:** `pretraining-data`
- **Practice:** none
- **Labs:** idea: a sentence transformed into training inputs and targets for each objective
- **Notation:** none new
- **Length:** 20 min

#### 4.3 `scaling-laws` — Scaling laws
- **Objective:** Fit power laws relating loss to parameters, data and compute, and use compute-optimal scaling results to choose model size and token count for a budget.
- **Concepts:** power-law fits on log-log axes; loss versus parameters, tokens and compute; compute-optimal allocation; over-training smaller models for cheaper inference; emergent abilities and measurement choices; limits of extrapolation.
- **Prerequisites:** `pretraining-objectives`, `shapes-and-parameter-counts`
- **Practice:** new problem idea: `power-law-fit` (fit a power law by least squares in log space)
- **Labs:** `scaling-law-fitter`
- **Notation:** $L(N, D) = E + \frac{A}{N^\alpha} + \frac{B}{D^\beta}$, $C \approx 6ND$
- **Length:** 30 min

#### 4.4 `training-compute-and-memory` — Compute and memory budgets for training
- **Objective:** Estimate training FLOPs, GPU-hours and memory for a model, account for parameters, gradients, optimiser state and activations, and reduce memory with activation checkpointing and the choice of batch size and sequence length.
- **Concepts:** $6ND$ training FLOPs; model FLOPs utilisation; bytes per parameter for weights, gradients and Adam state; activation memory and its dependence on batch and sequence length; activation checkpointing; gradient accumulation; trading sequence length against batch size.
- **Prerequisites:** `scaling-laws`, `deep-learning-foundations/devices-and-checkpoints`
- **Practice:** new problem idea: `training-memory-estimate` (bytes needed for weights, gradients and Adam state)
- **Labs:** `parallelism-planner` (single-device memory breakdown)
- **Notation:** MFU, $B$, $T$, $B \times T$ tokens per step
- **Length:** 25 min

#### 4.5 `mixed-precision-training` — Mixed-precision training
- **Objective:** Train with 16-bit and 8-bit formats while keeping accuracy, using master weights, loss scaling and per-tensor scaling, and explain why bfloat16 simplified large-scale training.
- **Concepts:** FP32 master weights; FP16 with dynamic loss scaling; BF16 range versus precision; FP8 training with scaling factors; which operations stay in higher precision; numerical failure modes.
- **Prerequisites:** `training-compute-and-memory`, `mathematics-for-machine-learning/floating-point`
- **Practice:** none
- **Labs:** `quantisation-explorer` (float-format mode)
- **Notation:** FP32, FP16, BF16, FP8 (E4M3, E5M2)
- **Length:** 20 min

#### 4.6 `distributed-training` — Distributed training
- **Objective:** Scale training across many devices with data parallelism, sharded optimiser states and parameters, tensor parallelism and pipeline parallelism, and choose a combination for a model and cluster.
- **Concepts:** data parallelism and gradient all-reduce; sharding optimiser state, gradients and parameters; tensor parallelism of matrix products; pipeline parallelism and bubbles; sequence and context parallelism; communication volume and overlap; multi-dimensional parallelism.
- **Prerequisites:** `mixed-precision-training`
- **Practice:** none
- **Labs:** `parallelism-planner`
- **Notation:** DP, TP, PP, $\text{bubble fraction} \approx \frac{p - 1}{m + p - 1}$
- **Length:** 30 min

#### 4.7 `training-stability` — Keeping large runs stable
- **Objective:** Recognise and mitigate instabilities in large training runs, such as loss spikes, logit growth and divergence, with normalisation choices, auxiliary losses, learning-rate control and restart strategies.
- **Concepts:** loss spikes and their causes; attention logit growth and query-key normalisation; output logit auxiliary losses; learning-rate and warmup choices; gradient clipping; checkpoint rollback and data skipping; monitoring signals.
- **Prerequisites:** `distributed-training`, `deep-learning-foundations/debugging-training`
- **Practice:** none
- **Labs:** idea: a replayed loss curve with spikes where the learner applies interventions and sees the counterfactual outcome
- **Notation:** none new
- **Length:** 20 min

---

## Module 5: Modern architectures

Module slug: `modern-architectures`. Goal: understand the design choices of current open-weight models.

#### 5.1 `grouped-query-attention` — Multi-query and grouped-query attention
- **Objective:** Reduce key-value memory by sharing key and value heads across query heads, compute the memory saved, and understand the quality and speed trade-off.
- **Concepts:** KV heads versus query heads; multi-query attention; grouped-query attention; KV memory per token; inference bandwidth savings; converting multi-head checkpoints.
- **Prerequisites:** `training-stability`, `multi-head-attention`
- **Practice:** new problem idea: `gqa-repeat-kv` (expand KV heads to match query heads)
- **Labs:** `kv-cache-calculator` (head-sharing slider)
- **Notation:** $n_h$, $n_{kv}$, $g = n_h/n_{kv}$
- **Length:** 20 min

#### 5.2 `latent-attention` — Compressing keys and values with latent attention
- **Objective:** Explain how projecting keys and values into a shared low-rank latent reduces cache size, how positional information is handled separately, and how the projections can be absorbed at inference.
- **Concepts:** low-rank KV compression; latent vector per token; decoupled rotary dimensions; matrix absorption at inference; comparison with grouped-query attention.
- **Prerequisites:** `grouped-query-attention`, `mathematics-for-machine-learning/low-rank-approximation`
- **Practice:** none
- **Labs:** `kv-cache-calculator` (latent mode)
- **Notation:** $\mathbf{c}^{KV}_t = \mathbf{W}^{DKV}\mathbf{h}_t$, $d_c \ll n_h d_h$
- **Length:** 25 min

#### 5.3 `mixture-of-experts` — Sparse experts and routing
- **Objective:** Replace dense feed-forward layers with many experts and a router that activates a few per token, and understand load balancing, capacity, shared experts and the compute-versus-memory trade-off.
- **Concepts:** experts and routers; top-k gating; sparse activation (total versus active parameters); load-balancing losses and bias-based balancing; capacity factors and token dropping; shared experts; fine-grained experts; MoE training instabilities.
- **Prerequisites:** `grouped-query-attention`, `feed-forward-and-gated-units`
- **Practice:** `stable-softmax`; new problem idea: `topk-routing` (top-k expert indices and renormalised gate weights)
- **Labs:** idea: tokens flowing to experts, with a load-balance loss slider and per-expert utilisation bars
- **Notation:** $g_i(\mathbf{x}) = \operatorname{softmax}(\mathbf{W}_r\mathbf{x})_i$, $\mathbf{y} = \sum_{i \in \operatorname{TopK}}g_i E_i(\mathbf{x})$
- **Length:** 30 min

#### 5.4 `long-context` — Long context
- **Objective:** Extend models to long sequences with rotary scaling methods, sliding-window and sparse attention, and long-context training recipes, and evaluate long-context ability honestly.
- **Concepts:** quadratic cost; positional interpolation and frequency scaling of rotary embeddings; sliding-window attention; sparse and block-sparse patterns; global tokens; progressive length training; retrieval-style evaluations and their limits.
- **Prerequisites:** `latent-attention`, `positional-information`
- **Practice:** none
- **Labs:** `positional-encoding-viewer` (scaling mode); `attention-heatmap` (sparse patterns)
- **Notation:** scale factor $s$, window $w$
- **Length:** 25 min

#### 5.5 `alternatives-to-attention` — Linear attention and state-space models
- **Objective:** Understand sub-quadratic sequence models, including linear attention, state-space models and modern gated recurrences, and how hybrid architectures combine them with attention.
- **Concepts:** kernelised linear attention; recurrent form with fixed-size state; structured state-space models; selective (input-dependent) state updates; parallel scan training; hybrids; recall limitations of fixed-size state.
- **Prerequisites:** `long-context`, `deep-learning-foundations/recurrent-networks`
- **Practice:** none
- **Labs:** idea: compare the state size and per-token cost of attention and a recurrent model as sequence length grows
- **Notation:** $\mathbf{S}_t = \mathbf{S}_{t-1} + \boldsymbol{\phi}(\mathbf{k}_t)\mathbf{v}_t^\top$, $\mathbf{h}_t = \bar{\mathbf{A}}\mathbf{h}_{t-1} + \bar{\mathbf{B}}\mathbf{x}_t$
- **Length:** 25 min

#### 5.6 `anatomy-of-modern-open-models` — Reading a modern open-weight model
- **Objective:** Read the configuration and code of a recent open-weight model and identify every architectural choice, then implement a scaled-down version that loads the same kind of weights.
- **Concepts:** configuration files; normalisation, activation and positional choices; attention variant; MoE layout; vocabulary and tokenizer; weight naming conventions; implementing a model from its reference code; verifying outputs layer by layer.
- **Prerequisites:** `mixture-of-experts`, `long-context`
- **Practice:** none
- **Labs:** `shape-tracer` (load a model configuration)
- **Notation:** none new
- **Length:** 45 min

#### 5.7 `looped-and-recursive-models` — Looped and recursive models
- **Objective:** Understand models that reuse the same weights across repeated steps to refine an answer, compare them with depth and with chain-of-thought, and see where small recursive models do well.
- **Concepts:** weight-tied depth; recurrent refinement of a latent answer; adaptive computation and halting; small recursive reasoners on puzzles; trade-offs with standard depth.
- **Prerequisites:** `anatomy-of-modern-open-models`
- **Practice:** none
- **Labs:** idea: a puzzle state refined over repeated passes of one block, with a halting threshold slider
- **Notation:** $\mathbf{z}_{k+1} = f_\theta(\mathbf{z}_k, \mathbf{x})$
- **Length:** 20 min

---

## Module 6: Generation

Module slug: `generation`. Goal: turn a trained model into useful outputs.

#### 6.1 `decoding-strategies` — Decoding strategies
- **Objective:** Generate text with greedy search, beam search and sampling with temperature, top-k, top-p and min-p, and predict how each setting trades diversity against coherence.
- **Concepts:** greedy decoding; beam search and length normalisation; temperature scaling; top-k and nucleus sampling; min-p; repetition penalties; stop conditions; determinism and seeds.
- **Prerequisites:** `build-a-gpt`
- **Practice:** `stable-softmax`; new problem idea: `top-p-filter` (nucleus filtering of a probability vector)
- **Labs:** `sampling-controls`; `softmax-temperature`
- **Notation:** $p_i \propto \exp(z_i/T)$, $k$, $p$
- **Length:** 25 min

#### 6.2 `constrained-decoding` — Structured output and constrained decoding
- **Objective:** Force generations to follow a grammar or schema by masking invalid tokens at each step, and understand the tokenisation pitfalls and performance costs of constrained decoding.
- **Concepts:** logit masking; finite-state and grammar-based constraints; JSON schemas; token-boundary issues; precomputed token masks; effect on quality; function-calling formats.
- **Prerequisites:** `decoding-strategies`
- **Practice:** new problem idea: `allowed-token-mask` (mask logits to tokens allowed by a simple finite-state machine)
- **Labs:** `sampling-controls` (constraint mode)
- **Notation:** $z_i \leftarrow -\infty$ for disallowed $i$
- **Length:** 20 min

#### 6.3 `prompting-and-in-context-learning` — Prompting and in-context learning
- **Objective:** Steer a pretrained or instruction-tuned model with instructions, examples and structure, and understand in-context learning as a capability that emerges from pretraining.
- **Concepts:** zero-shot and few-shot prompting; example selection and ordering effects; chat templates and roles; system prompts; in-context learning mechanisms in outline (induction heads); prompt sensitivity and evaluation.
- **Prerequisites:** `decoding-strategies`
- **Practice:** none
- **Labs:** idea: a prompt builder showing the exact token sequence the model receives, including template tokens
- **Notation:** none new
- **Length:** 20 min

---

## Module 7: Adaptation and alignment

Module slug: `adaptation-and-alignment`. Goal: turn a pretrained model into a helpful, honest assistant and a capable reasoner.

#### 7.1 `when-to-fine-tune` — Prompt, retrieve or fine-tune
- **Objective:** Decide between prompting, retrieval and fine-tuning for a task based on the gap to close, data availability, cost and maintenance, and set success criteria before training.
- **Concepts:** knowledge versus behaviour gaps; retrieval for facts; fine-tuning for format, style and skills; data requirements; cost of training and serving; evaluation-first planning.
- **Prerequisites:** `prompting-and-in-context-learning`
- **Practice:** none
- **Labs:** idea: a decision flow where the learner answers questions about a use case and sees the recommended approach with reasons
- **Notation:** none new
- **Length:** 15 min

#### 7.2 `supervised-fine-tuning` — Supervised fine-tuning and instruction data
- **Objective:** Fine-tune a base model on instruction-response pairs with loss masking on prompts, prepare and clean the data, and recognise what supervised fine-tuning can and cannot teach.
- **Concepts:** instruction datasets; chat formatting; masking prompt tokens from the loss; data quality over quantity; synthetic instruction data; packing sequences; overfitting and forgetting.
- **Prerequisites:** `when-to-fine-tune`
- **Practice:** new problem idea: `masked-token-loss` shared with module 1 (prompt tokens excluded)
- **Labs:** idea: a chat example with tokens coloured by whether they contribute to the loss
- **Notation:** $\mathcal{L} = -\sum_{t \in \text{response}}\log p_\theta(y_t \mid \mathbf{x}, y_{<t})$
- **Length:** 25 min

#### 7.3 `parameter-efficient-fine-tuning` — LoRA, QLoRA and adapters
- **Objective:** Fine-tune large models cheaply by training low-rank updates while freezing base weights, combine this with a quantised base model, and choose rank, scaling and target modules.
- **Concepts:** low-rank update $\Delta\mathbf{W} = \mathbf{B}\mathbf{A}$; initialisation and scaling; rank and target modules; trainable parameter counts; merging adapters; quantised base with low-rank adapters; other adapter and prompt-tuning methods in outline.
- **Prerequisites:** `supervised-fine-tuning`, `mathematics-for-machine-learning/low-rank-approximation`
- **Practice:** new problem idea: `lora-forward` (output of a linear layer with a LoRA update and scaling)
- **Labs:** idea: a rank slider showing trainable parameters and the low-rank update matrix
- **Notation:** $\mathbf{W}' = \mathbf{W} + \frac{\alpha}{r}\mathbf{B}\mathbf{A}$, $r$
- **Length:** 25 min

#### 7.4 `fine-tuning-recipes` — Fine-tuning hyperparameters, evaluation and release
- **Objective:** Choose learning rate, epochs, batch size and schedule for fine-tuning, evaluate the result against the base model and task metrics, and package it for deployment.
- **Concepts:** typical learning rates for full and adapter fine-tuning; epochs and overfitting; held-out task evaluation; regression checks on general abilities; comparing with a prompted baseline; merging and exporting; deployment formats.
- **Prerequisites:** `parameter-efficient-fine-tuning`
- **Practice:** none
- **Labs:** `eval-confidence` (base versus fine-tuned comparison)
- **Notation:** none new
- **Length:** 20 min

#### 7.5 `distillation` — Knowledge distillation
- **Objective:** Train a smaller student model to imitate a larger teacher using soft targets or generated data, and understand when distillation transfers capability efficiently.
- **Concepts:** soft targets and temperature; KL loss to teacher distributions; sequence-level distillation from generated outputs; on-policy distillation; distilling reasoning traces; capacity gap between teacher and student.
- **Prerequisites:** `fine-tuning-recipes`, `mathematics-for-machine-learning/kl-divergence`
- **Practice:** `stable-softmax`; new problem idea: `distillation-loss` (temperature-scaled KL between teacher and student logits)
- **Labs:** `softmax-temperature` (teacher-student overlay)
- **Notation:** $\mathcal{L} = T^2 D_{\text{KL}}(\operatorname{softmax}(\mathbf{z}_t/T)\,\|\,\operatorname{softmax}(\mathbf{z}_s/T))$
- **Length:** 20 min

#### 7.6 `rlhf` — Reward models and reinforcement learning from human feedback
- **Objective:** Describe the pipeline from preference data to a reward model to policy optimisation with a KL penalty, and understand reward hacking and the role of the reference model.
- **Concepts:** pairwise preference collection; Bradley-Terry reward model; reward model training and evaluation; policy optimisation with a KL penalty to a reference; reward over-optimisation; AI feedback and constitutional approaches in outline.
- **Prerequisites:** `distillation`, `reinforcement-learning/proximal-policy-optimisation`
- **Practice:** `binary-cross-entropy` (pairwise preference loss); new problem idea: `bradley-terry-loss` (preference loss from chosen and rejected rewards)
- **Labs:** idea: a reward-versus-KL frontier showing quality rising then falling as optimisation pressure increases
- **Notation:** $P(y_w \succ y_l) = \sigma(r(x, y_w) - r(x, y_l))$, $\max_\pi\mathbb{E}[r] - \beta D_{\text{KL}}(\pi\,\|\,\pi_{\text{ref}})$
- **Length:** 30 min

#### 7.7 `direct-preference-optimisation` — Direct preference optimisation
- **Objective:** Derive direct preference optimisation from the KL-regularised reward objective, implement its loss, and compare it with reward-model-based RL and with later variants.
- **Concepts:** closed-form optimal policy under a KL constraint; implicit reward; DPO loss; role of $\beta$; offline versus online preference data; variants (reference-free, single-response) in outline; failure modes.
- **Prerequisites:** `rlhf`
- **Practice:** `sigmoid`; new problem idea: `dpo-loss` (DPO loss from policy and reference log-probabilities)
- **Labs:** idea: chosen and rejected log-probability bars moving during simulated DPO steps
- **Notation:** $\mathcal{L}_{\text{DPO}} = -\log\sigma\left(\beta\log\frac{\pi_\theta(y_w \mid x)}{\pi_{\text{ref}}(y_w \mid x)} - \beta\log\frac{\pi_\theta(y_l \mid x)}{\pi_{\text{ref}}(y_l \mid x)}\right)$
- **Length:** 25 min

#### 7.8 `reasoning-models` — Reasoning models and test-time compute
- **Objective:** Explain how chain-of-thought, search over reasoning paths and reinforcement learning on verifiable tasks produce models that think before answering, and diagnose common reasoning failures.
- **Concepts:** chain-of-thought prompting; self-consistency voting; tree and graph search over thoughts; process versus outcome rewards; test-time compute scaling; long reasoning traces from RL; failure modes (unfaithful reasoning, overthinking, shortcutting, error cascades).
- **Prerequisites:** `direct-preference-optimisation`, `reinforcement-learning/group-relative-policy-optimisation`
- **Practice:** new problem idea: `majority-vote-answers` (self-consistency answer from sampled outputs)
- **Labs:** idea: a reasoning tree where branches are expanded, scored and pruned under a compute budget
- **Notation:** $k$ samples, pass@$k$
- **Length:** 30 min

---

## Module 8: Beyond text

Module slug: `beyond-text`. Goal: apply transformers to images, audio and combinations of modalities.

#### 8.1 `vision-transformers` — Vision transformers
- **Objective:** Apply transformers to images by splitting them into patches, compare vision transformers with convolutional networks in inductive bias and data needs, and use them as image encoders.
- **Concepts:** patch embedding; class token versus pooling; 2D positional information; data requirements and augmentation; hierarchical variants; self-supervised pretraining for vision transformers.
- **Prerequisites:** `transformer-block`, `deep-learning-foundations/cnn-architectures`
- **Practice:** new problem idea: `patchify` (split an image tensor into flattened patches)
- **Labs:** idea: an image cut into a patch grid with patch-to-token mapping and attention from a chosen patch
- **Notation:** $P$ (patch size), $N = HW/P^2$
- **Length:** 20 min

#### 8.2 `multimodal-models` — Vision-language models
- **Objective:** Understand how joint embedding models and vision-language models connect image encoders to language models through projections or cross-attention, and how they are trained and evaluated.
- **Concepts:** contrastive image-text pretraining; zero-shot classification by text prompts; connecting a vision encoder to a language model (projection layers, cross-attention, interleaved tokens); visual instruction tuning; any-to-any generation in outline; multimodal evaluation.
- **Prerequisites:** `vision-transformers`, `deep-learning-foundations/self-supervised-learning`
- **Practice:** `cosine-similarity-matrix`
- **Labs:** idea: image and caption embeddings in a shared 2D projection, with zero-shot labels chosen by similarity
- **Notation:** $s(\mathbf{i}, \mathbf{t}) = \frac{\mathbf{i}^\top\mathbf{t}}{\|\mathbf{i}\|\|\mathbf{t}\|}$
- **Length:** 25 min

#### 8.3 `speech-and-audio-models` — Speech and audio models
- **Objective:** Represent audio as spectrograms or discrete codec tokens, and understand transformer-based speech recognition, speech synthesis and audio language models.
- **Concepts:** sampling and spectrograms; log-mel features; encoder-decoder speech recognition; connectionist temporal classification in outline; neural audio codecs and discrete audio tokens; text-to-speech; real-time voice interaction constraints.
- **Prerequisites:** `multimodal-models`
- **Practice:** none
- **Labs:** idea: a waveform and its spectrogram with frequency-band highlighting
- **Notation:** STFT, $f_s$
- **Length:** 20 min

---

## Module 9: Understanding and evaluating models

Module slug: `understanding-models`. Goal: look inside models and measure them honestly.

#### 9.1 `interpretability` — Interpretability of language models
- **Objective:** Use probing, attribution, the logit lens, activation patching and sparse autoencoders to form and test hypotheses about what a model computes, and recognise the limits of each method.
- **Concepts:** linear probes; attention pattern analysis and its pitfalls; logit lens; activation patching and causal tracing; induction heads as a worked circuit; superposition; sparse autoencoders and features; steering by activation editing.
- **Prerequisites:** `reasoning-models`, `deep-learning-foundations/autoencoders`
- **Practice:** none
- **Labs:** `attention-heatmap` (induction-head example)
- **Notation:** residual stream $\mathbf{x}^{(l)}$, $\mathbf{W}_U\mathbf{x}^{(l)}$
- **Length:** 30 min

#### 9.2 `evaluating-language-models` — Evaluating language models
- **Objective:** Evaluate language models with benchmarks, held-out likelihood, human preference and model-graded methods, and avoid contamination, prompt sensitivity and statistical noise.
- **Concepts:** capability benchmarks (knowledge, reasoning, code, maths); likelihood-based versus generative scoring; pass@k; human preference comparisons and Elo-style ratings; model-as-judge biases; contamination detection; confidence intervals for scores.
- **Prerequisites:** `interpretability`, `mathematics-for-machine-learning/comparing-models`
- **Practice:** `accuracy-score`; new problem idea: `pass-at-k` (unbiased pass@k estimator)
- **Labs:** `eval-confidence`
- **Notation:** pass@$k = 1 - \binom{n-c}{k}/\binom{n}{k}$
- **Length:** 25 min

<!-- prettier-ignore-end -->
