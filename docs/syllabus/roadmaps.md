# Roadmaps

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

A roadmap is an ordered path through lessons from several courses, aimed at one kind of learner and one outcome. Each stage is a milestone: finishing every lesson in it (and the linked practice problems) completes the milestone. Stages reference whole modules or individual lessons; lesson counts and hours are computed from the syllabus estimates and exclude practice time. A learner who has already done a lesson in one roadmap keeps that progress in every other roadmap.

Ordering rule: within a roadmap, a lesson never appears before a prerequisite that the roadmap itself includes. Prerequisites outside the roadmap are assumed knowledge and are listed in the roadmap's first stage or its audience line.

| Roadmap | Milestones | Lessons | Hours (approx.) |
| --- | --- | --- | --- |
| [Maths for ML](#maths-for-ml) | 9 | 130 | 48 |
| [From NumPy to transformers](#numpy-to-transformers) | 8 | 65 | 26 |
| [Language model engineer](#language-model-engineer) | 7 | 42 | 18 |
| [Inference engineer](#inference-engineer) | 8 | 61 | 28 |
| [Production AI engineer](#production-ai-engineer) | 8 | 82 | 32 |
| [Machine learning engineer](#ml-engineer) | 5 | 76 | 33 |
| [Research engineer](#research-engineer) | 6 | 66 | 27 |
| [Robotics engineer](#robotics-engineer) | 5 | 71 | 32 |

## Maths for ML

<a id="maths-for-ml"></a>Slug: `maths-for-ml`

- **For:** Learners who want the mathematical foundations of machine learning, from notation to information theory, before or alongside practical courses.
- **Outcome:** Read the maths in a modern ML paper, derive the gradients and estimators behind standard models, and implement them in NumPy.

1. **Read the language** (16 lessons, about 5 h). Notation, sets, functions, logic and proof.
   `mathematics-for-machine-learning` module 1: The language of mathematics
2. **Compute with arrays** (19 lessons, about 7 h). Vectors, matrices, tensors and broadcasting; solve linear systems.
   `mathematics-for-machine-learning` module 2: Arrays of numbers: vectors, matrices and tensors; `mathematics-for-machine-learning` module 3: Linear systems and transformations
3. **Understand linear structure** (14 lessons, about 5 h). Span, rank, orthogonality, projection and least squares.
   `mathematics-for-machine-learning` module 4: Vector spaces and rank; `mathematics-for-machine-learning` module 5: Inner products, orthogonality and least squares
4. **Decompose matrices** (16 lessons, about 6 h). Eigenvalues, the spectral theorem, SVD, PCA and numerical stability.
   `mathematics-for-machine-learning` module 6: Eigenvalues and spectral structure; `mathematics-for-machine-learning` module 7: Matrix decompositions and numerical linear algebra
5. **Differentiate anything** (18 lessons, about 7 h). Single-variable and multivariable calculus through automatic differentiation.
   `mathematics-for-machine-learning` module 8: Calculus of one variable; `mathematics-for-machine-learning` module 9: Multivariable calculus and automatic differentiation
6. **Optimise** (10 lessons, about 4 h). Convexity, gradient methods, adaptive optimisers, constraints and regularisation.
   `mathematics-for-machine-learning` module 10: Optimisation
7. **Reason under uncertainty** (18 lessons, about 7 h). Probability from events to multivariate Gaussians, limit theorems and sampling.
   `mathematics-for-machine-learning` module 11: Probability and random variables
8. **Learn from data** (16 lessons, about 6 h). Estimation, likelihood, Bayesian inference, intervals, tests and information theory.
   `mathematics-for-machine-learning` module 12: Statistics and inference; `mathematics-for-machine-learning` module 13: Information theory
9. **Apply it** (3 lessons, about 1 h). Checkpoint: use the maths on real models.
   `machine-learning-fundamentals/linear-regression-gradient-descent` (Linear regression by gradient descent); `machine-learning-fundamentals/logistic-regression` (Logistic regression); `machine-learning-fundamentals/softmax-regression` (Multiclass classification with softmax)

## From NumPy to transformers

<a id="numpy-to-transformers"></a>Slug: `numpy-to-transformers`

- **For:** Programmers who know Python and want to understand and build modern neural networks from scratch, with only the maths they need along the way.
- **Outcome:** Build and train an MLP, a CNN and a small GPT from scratch, and explain every component.

1. **Arrays and shapes** (7 lessons, about 2 h). The array maths every model uses.
   `mathematics-for-machine-learning/vectors` (Vectors as arrows and as lists); `mathematics-for-machine-learning/dot-product` (The dot product and cosine similarity); `mathematics-for-machine-learning/matrix-multiplication` (Multiplying matrices four ways); `mathematics-for-machine-learning/transpose-and-symmetry` (Transposes and symmetric matrices); `mathematics-for-machine-learning/tensors-and-shapes` (Tensors, axes and shape reasoning); `mathematics-for-machine-learning/broadcasting` (Broadcasting rules); `mathematics-for-machine-learning/data-as-matrices` (Datasets, batches and images as arrays)
2. **Gradients** (8 lessons, about 3 h). Just enough calculus for backpropagation.
   `mathematics-for-machine-learning/derivatives` (The derivative and its rules); `mathematics-for-machine-learning/chain-rule` (Differentiating compositions); `mathematics-for-machine-learning/exp-log-and-sigmoid` (Exponentials, logarithms, sigmoid and log-sum-exp); `mathematics-for-machine-learning/gradients` (Gradients and directional derivatives); `mathematics-for-machine-learning/multivariate-chain-rule` (The chain rule in many dimensions); `mathematics-for-machine-learning/gradients-of-ml-functions` (Gradients of losses and activations); `mathematics-for-machine-learning/gradient-descent` (Gradient descent); `mathematics-for-machine-learning/cross-entropy` (Cross-entropy as a loss)
3. **First models** (6 lessons, about 2 h). Linear and logistic regression and honest evaluation.
   `machine-learning-fundamentals/supervised-learning-setup` (Hypotheses, losses and risk); `machine-learning-fundamentals/generalisation-and-overfitting` (Generalisation, overfitting and underfitting); `machine-learning-fundamentals/linear-regression-gradient-descent` (Linear regression by gradient descent); `machine-learning-fundamentals/logistic-regression` (Logistic regression); `machine-learning-fundamentals/softmax-regression` (Multiclass classification with softmax); `machine-learning-fundamentals/classification-metrics` (Accuracy, precision, recall and F1)
4. **Networks from scratch** (14 lessons, about 6 h). Tensors, autograd, and a network you build yourself.
   `deep-learning-foundations` module 1: Tensors and frameworks; `deep-learning-foundations` module 2: Building networks by hand
5. **Make training work** (7 lessons, about 3 h). Initialisation, normalisation, optimisers, schedules, regularisation and debugging.
   `deep-learning-foundations` module 3: Making training work
6. **Images and sequences** (7 lessons, about 3 h). Convolution and the recurrent models attention replaced.
   `deep-learning-foundations/convolution` (The convolution operation); `deep-learning-foundations/cnn-building-blocks` (Padding, stride, pooling and receptive fields); `deep-learning-foundations/cnn-architectures` (A history of CNN architectures); `deep-learning-foundations/word-embeddings` (Word embeddings); `deep-learning-foundations/recurrent-networks` (Recurrent neural networks); `deep-learning-foundations/sequence-to-sequence` (Encoder-decoder models and the origin of attention); `deep-learning-foundations/nlp-tasks` (Classic language tasks and pipelines)
7. **Transformers** (15 lessons, about 6 h). Tokens, attention and the transformer block, ending with your own GPT.
   `transformers-and-language-models` module 1: Text as data; `transformers-and-language-models` module 2: Attention in depth; `transformers-and-language-models` module 3: Assembling the transformer
8. **Generate** (1 lessons, about 0 h). Decoding strategies for the model you built.
   `transformers-and-language-models/decoding-strategies` (Decoding strategies)

## Language model engineer

<a id="language-model-engineer"></a>Slug: `language-model-engineer`

- **For:** Engineers who can build a small transformer and want to understand how frontier language models are pretrained, adapted, aligned and evaluated.
- **Outcome:** Plan a pretraining run, fine-tune and align a model with SFT, LoRA, DPO and RL, and evaluate it credibly.

1. **Foundations check** (3 lessons, about 2 h). Make sure the transformer basics are solid.
   `transformers-and-language-models/build-a-gpt` (Building a small GPT from scratch); `mathematics-for-machine-learning/kl-divergence` (Kullback-Leibler divergence); `mathematics-for-machine-learning/perplexity-and-compression` (Perplexity, coding and compression)
2. **Pretraining at scale** (7 lessons, about 3 h). Data, objectives, scaling laws, budgets, precision and distributed training.
   `transformers-and-language-models` module 4: Pretraining at scale
3. **Modern architectures** (7 lessons, about 3 h). Grouped-query and latent attention, MoE, long context and alternatives.
   `transformers-and-language-models` module 5: Modern architectures
4. **Generation** (3 lessons, about 1 h). Decoding, constraints and in-context learning.
   `transformers-and-language-models` module 6: Generation
5. **Reinforcement learning core** (6 lessons, about 3 h). Just enough RL to understand policy optimisation.
   `reinforcement-learning/the-rl-problem` (Agents, environments and rewards); `reinforcement-learning/markov-decision-processes` (Markov decision processes); `reinforcement-learning/bellman-equations` (Bellman equations); `reinforcement-learning/policy-gradients` (Learning a policy directly with score-function gradients); `reinforcement-learning/actor-critic` (Actor-critic methods and advantage estimation); `reinforcement-learning/proximal-policy-optimisation` (Trust regions and proximal policy optimisation)
6. **Adaptation and alignment** (11 lessons, about 5 h). SFT, LoRA, distillation, RLHF, DPO and reasoning models.
   `transformers-and-language-models/when-to-fine-tune` (Prompt, retrieve or fine-tune); `transformers-and-language-models/supervised-fine-tuning` (Supervised fine-tuning and instruction data); `transformers-and-language-models/parameter-efficient-fine-tuning` (LoRA, QLoRA and adapters); `transformers-and-language-models/fine-tuning-recipes` (Fine-tuning hyperparameters, evaluation and release); `transformers-and-language-models/distillation` (Knowledge distillation); `transformers-and-language-models/rlhf` (Reward models and reinforcement learning from human feedback); `transformers-and-language-models/direct-preference-optimisation` (Direct preference optimisation); `reinforcement-learning` module 4: Reinforcement learning for language models; `transformers-and-language-models/reasoning-models` (Reasoning models and test-time compute)
7. **Beyond text, inside and measured** (5 lessons, about 2 h). Multimodality, interpretability and evaluation.
   `transformers-and-language-models` module 8: Beyond text; `transformers-and-language-models` module 9: Understanding and evaluating models

## Inference engineer

<a id="inference-engineer"></a>Slug: `inference-engineer`

- **For:** Engineers who want to serve models fast and cheaply, from a single GPU to multi-node deployments.
- **Outcome:** Benchmark and optimise an inference deployment end to end, and build a minimal serving engine.

1. **Prerequisites** (8 lessons, about 4 h). Transformer internals and the numbers that matter.
   `mathematics-for-machine-learning/asymptotic-notation` (Growth rates and big O); `mathematics-for-machine-learning/floating-point` (Floating-point numbers and numerical stability); `transformers-and-language-models/scaled-dot-product-attention` (Scaled dot-product attention); `transformers-and-language-models/multi-head-attention` (Many heads in parallel); `transformers-and-language-models/shapes-and-parameter-counts` (Tracing shapes and counting parameters); `transformers-and-language-models/build-a-gpt` (Building a small GPT from scratch); `transformers-and-language-models/grouped-query-attention` (Multi-query and grouped-query attention); `transformers-and-language-models/decoding-strategies` (Decoding strategies)
2. **Orientation and first model** (9 lessons, about 3 h). Hardware, setup and serving a model.
   `inference-engineering` module 1: Orientation and hardware; `inference-engineering` module 2: Running a first model
3. **Inside generation, measured** (11 lessons, about 4 h). The KV cache, metrics, benchmarking, roofline and profiling.
   `inference-engineering` module 3: Inside generation; `inference-engineering` module 4: Measuring and profiling
4. **Faster single requests** (11 lessons, about 5 h). Quantisation, compilation, kernels and speculative decoding.
   `inference-engineering` module 5: Making one request cheaper; `inference-engineering` module 6: Kernels; `inference-engineering` module 7: Decoding acceleration
5. **Many requests at once** (5 lessons, about 2 h). Batching, paged memory, scheduling and prefix caching.
   `system-design-fundamentals/caching-patterns` (Where caches belong and how they are filled); `inference-engineering` module 8: Serving many requests at once
6. **More GPUs** (5 lessons, about 2 h). Collectives, parallelism, MoE serving and disaggregation.
   `inference-engineering` module 9: Multi-GPU and distributed inference
7. **Runtimes and production** (10 lessons, about 4 h). Choosing runtimes and operating at scale.
   `system-design-fundamentals/load-balancing` (Load balancers and API gateways); `system-design-fundamentals/timeouts-retries-and-idempotency` (Timeouts, retries and idempotency); `inference-engineering` module 10: Serving runtimes; `inference-engineering` module 11: Production inference
8. **Capstone** (2 lessons, about 4 h). Build an engine and investigate an open question.
   `inference-engineering` module 12: Capstone

## Production AI engineer

<a id="production-ai-engineer"></a>Slug: `production-ai-engineer`

- **For:** Software engineers building products on top of language models who need them to be reliable, affordable, safe and measurable.
- **Outcome:** Design, build, evaluate and operate a RAG and agent-based product with sound system design underneath.

1. **System design core** (15 lessons, about 6 h). Requirements, estimation, APIs and resilient request paths.
   `system-design-fundamentals` module 1: Approaching a design; `system-design-fundamentals` module 2: Servers, networks and APIs; `system-design-fundamentals` module 3: Resilient request paths
2. **Data, caching and observability** (10 lessons, about 4 h). Choosing stores, partitioning, caching, queues, search ranking and observability.
   `system-design-fundamentals/choosing-a-data-store` (Choosing a data store); `system-design-fundamentals/partitioning-and-hot-keys` (Partitioning and hot keys); `system-design-fundamentals` module 4: Caching; `system-design-fundamentals/queues-and-streams` (Queues versus logs); `system-design-fundamentals/job-scheduling-and-work-queues` (Job schedulers and database-backed queues); `system-design-fundamentals/relevance-ranking` (Ranking with TF-IDF and BM25); `system-design-fundamentals/query-processing-and-relevance` (Query understanding, feedback and evaluation); `system-design-fundamentals/observability` (Observability: logs, metrics and traces)
3. **How models work, briefly** (5 lessons, about 2 h). Enough about language models to use them well.
   `transformers-and-language-models/tokenisation` (Tokenisation); `transformers-and-language-models/attention-as-lookup` (Attention as a soft lookup table); `transformers-and-language-models/decoding-strategies` (Decoding strategies); `transformers-and-language-models/constrained-decoding` (Structured output and constrained decoding); `transformers-and-language-models/prompting-and-in-context-learning` (Prompting and in-context learning)
4. **The AI stack and serving** (10 lessons, about 4 h). From one model call to a scalable service.
   `production-ai-systems` module 1: The AI application stack; `production-ai-systems` module 2: Serving and scaling model-backed services
5. **Retrieval** (9 lessons, about 4 h). Embeddings, indexes, hybrid search and RAG evaluation.
   `production-ai-systems` module 3: Retrieval and RAG
6. **Agents** (7 lessons, about 3 h). Tools, the agent loop, protocols, memory and harnesses.
   `production-ai-systems` module 4: Agents and tool use
7. **Measure, optimise, harden** (14 lessons, about 5 h). Evaluation, cost, latency and reliability.
   `production-ai-systems` module 5: Evaluation and monitoring; `production-ai-systems` module 6: Cost and latency engineering; `production-ai-systems` module 7: Reliability and failure modes
8. **Improve and govern** (12 lessons, about 5 h). Feedback loops, safety, privacy and governance.
   `system-design-fundamentals/security-privacy-and-multitenancy` (Security, privacy and multi-tenancy); `production-ai-systems` module 8: Data pipelines and feedback loops; `production-ai-systems` module 9: Safety, privacy and governance; `production-ai-systems` module 10: Delivering AI with customers

## Machine learning engineer

<a id="ml-engineer"></a>Slug: `ml-engineer`

- **For:** Developers who want to train classical and deep models and ship them as maintained services.
- **Outcome:** Train, evaluate and deploy models with reproducible pipelines, CI/CD and monitoring.

1. **Core maths** (8 lessons, about 3 h). The minimum maths for classical ML.
   `mathematics-for-machine-learning/dot-product` (The dot product and cosine similarity); `mathematics-for-machine-learning/matrix-multiplication` (Multiplying matrices four ways); `mathematics-for-machine-learning/least-squares` (The best approximate solution); `mathematics-for-machine-learning/gradients` (Gradients and directional derivatives); `mathematics-for-machine-learning/gradient-descent` (Gradient descent); `mathematics-for-machine-learning/descriptive-statistics` (Summarising data); `mathematics-for-machine-learning/maximum-likelihood` (Maximum likelihood estimation); `mathematics-for-machine-learning/confidence-intervals` (Confidence intervals)
2. **Classical ML** (32 lessons, about 12 h). The full classical toolkit with honest evaluation.
   `machine-learning-fundamentals` module 1: The learning problem; `machine-learning-fundamentals` module 2: Regression; `machine-learning-fundamentals` module 3: Classification; `machine-learning-fundamentals` module 4: Evaluation and model selection; `machine-learning-fundamentals` module 5: Unsupervised learning; `machine-learning-fundamentals` module 6: Beyond independent examples
3. **Deep learning essentials** (15 lessons, about 6 h). Frameworks and training craft.
   `deep-learning-foundations` module 1: Tensors and frameworks; `deep-learning-foundations` module 3: Making training work; `deep-learning-foundations/transfer-learning` (Transfer learning and fine-tuning)
4. **Engineering and pipelines** (8 lessons, about 3 h). Structure, tests, versioning and tracking.
   `ml-engineering-and-mlops` module 1: Engineering foundations; `ml-engineering-and-mlops` module 2: Data, pipelines and experiments
5. **Ship and operate** (13 lessons, about 9 h). Containers, APIs, CI/CD, orchestration and monitoring.
   `system-design-fundamentals/apis-and-service-communication` (API design and service communication); `system-design-fundamentals/observability` (Observability: logs, metrics and traces); `system-design-fundamentals/safe-change-and-migrations` (Shipping change without outages); `ml-engineering-and-mlops` module 3: Packaging and delivery; `ml-engineering-and-mlops` module 4: Orchestration and operations; `ml-engineering-and-mlops` module 5: Capstone

## Research engineer

<a id="research-engineer"></a>Slug: `research-engineer`

- **For:** Engineers who want to read, reproduce and extend ML research, and run experiments others can trust.
- **Outcome:** Decode any paper, reproduce a result at small scale, run rigorous experiments and write them up.

1. **Mathematical fluency** (11 lessons, about 5 h). The maths papers assume.
   `mathematics-for-machine-learning/how-to-read-maths` (Reading mathematics like a practitioner); `mathematics-for-machine-learning/sums-and-products` (Sigma and pi notation); `mathematics-for-machine-learning/tensors-and-shapes` (Tensors, axes and shape reasoning); `mathematics-for-machine-learning/matrix-calculus` (Matrix calculus identities); `mathematics-for-machine-learning/automatic-differentiation` (Forward and reverse mode autodiff); `mathematics-for-machine-learning/adaptive-optimisers` (Adaptive methods: AdaGrad, RMSProp, Adam and AdamW); `mathematics-for-machine-learning/expectation` (Expected value); `mathematics-for-machine-learning/multivariate-gaussian` (The multivariate Gaussian); `mathematics-for-machine-learning/maximum-likelihood` (Maximum likelihood estimation); `mathematics-for-machine-learning/comparing-models` (Comparing models and running experiments); `mathematics-for-machine-learning/kl-divergence` (Kullback-Leibler divergence)
2. **Modern models** (25 lessons, about 11 h). Enough deep learning and transformers to follow current work.
   `deep-learning-foundations` module 3: Making training work; `transformers-and-language-models` module 2: Attention in depth; `transformers-and-language-models` module 3: Assembling the transformer; `transformers-and-language-models` module 4: Pretraining at scale
3. **Read and decode** (11 lessons, about 4 h). Reading strategy and the decoding method.
   `ai-research-methods` module 1: Reading papers; `ai-research-methods` module 2: Decoding the mathematics of papers
4. **Experiment and reproduce** (9 lessons, about 3 h). Rigorous experiments and a full reproduction.
   `ai-research-methods` module 3: Designing experiments; `ai-research-methods` module 4: Reproducing results
5. **Share** (3 lessons, about 1 h). Write, present and release.
   `ai-research-methods` module 5: Writing and sharing research
6. **Frontier** (7 lessons, about 3 h). Where research is going.
   `ai-research-methods` module 6: The research frontier

## Robotics engineer

<a id="robotics-engineer"></a>Slug: `robotics-engineer`

- **For:** ML engineers moving into robotics, or roboticists adding modern learning methods.
- **Outcome:** Model, control, perceive and plan for a robot arm, train a learned policy and run it safely.
- **Go further:** five courses develop what this path introduces, best taken in this order: [Sensors and Calibration](sensors-and-calibration.md), [State Estimation and Sensor Fusion](state-estimation-and-sensor-fusion.md), [Aerial Robotics: Drones](aerial-robotics-drones.md), [Safety-Critical and Defence-Relevant Autonomy](safety-critical-autonomy.md) and [Machine Learning for Robots](machine-learning-for-robots.md), which picks up from milestone 5. A learner interested only in arms can skip the drone course and return to it where a lesson asks for it. Together they are 172 lessons and about 85 hours, and they are not counted in this path's length.

1. **Maths for robots** (12 lessons, about 5 h). Geometry, Jacobians, optimisation and Gaussians.
   `mathematics-for-machine-learning/linear-transformations` (What a matrix does to space); `mathematics-for-machine-learning/orthonormal-bases` (Orthonormal bases and orthogonal matrices); `mathematics-for-machine-learning/affine-maps` (Affine maps and homogeneous coordinates); `mathematics-for-machine-learning/jacobians` (Jacobians and linearisation of maps); `mathematics-for-machine-learning/least-squares` (The best approximate solution); `mathematics-for-machine-learning/pseudoinverse` (The pseudoinverse); `mathematics-for-machine-learning/linear-dynamics` (Linear dynamical systems and stability); `mathematics-for-machine-learning/lagrange-multipliers` (Constrained optimisation with Lagrange multipliers); `mathematics-for-machine-learning/kkt-and-duality` (Inequality constraints, KKT conditions and duality); `mathematics-for-machine-learning/multivariate-gaussian` (The multivariate Gaussian); `mathematics-for-machine-learning/bayes-rule` (Total probability and Bayes' rule); `mathematics-for-machine-learning/monte-carlo` (Monte Carlo estimation and sampling methods)
2. **Space, kinematics and control** (12 lessons, about 5 h). Frames, kinematics, dynamics and controllers.
   `robotics-foundations` module 1: Robots and space; `robotics-foundations` module 2: Kinematics; `robotics-foundations` module 3: Actuation, dynamics and control
3. **Perception and planning** (9 lessons, about 4 h). Estimation, mapping and motion planning.
   `robotics-foundations` module 4: Perception and state estimation; `robotics-foundations` module 5: Motion planning
4. **Learning to act** (26 lessons, about 11 h). Deep RL and imitation learning.
   `deep-learning-foundations` module 1: Tensors and frameworks; `deep-learning-foundations` module 2: Building networks by hand; `reinforcement-learning` module 1: Foundations of sequential decisions; `reinforcement-learning` module 3: Reinforcement learning with neural networks
5. **Robot learning and the build** (12 lessons, about 7 h). Learned policies, foundation models and a real arm.
   `transformers-and-language-models/vision-transformers` (Vision transformers); `transformers-and-language-models/multimodal-models` (Vision-language models); `deep-learning-foundations/diffusion-forward-process` (Diffusion models: adding noise); `deep-learning-foundations/diffusion-training-and-sampling` (Diffusion models: learning to denoise); `deep-learning-foundations/guided-and-latent-diffusion` (Guidance, latent diffusion and flow matching); `robotics-foundations` module 6: Robot learning; `robotics-foundations` module 7: Building a robot

<!-- prettier-ignore-end -->
