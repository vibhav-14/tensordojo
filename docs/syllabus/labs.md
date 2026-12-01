# Interactive labs

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Labs are small, self-contained interactive widgets that let a learner manipulate one idea and see the consequence immediately. Each lab can be embedded in a lesson or opened full page from the labs index. Every lab below is an original TensorDojo design; where a lab extends an existing visualisation, that is noted.

Conventions: a lab's key is its registry key and the value lessons use in their `labs` front matter. A lesson may request a *mode* of a lab (for example `matrix-as-transform` in homogeneous mode); modes are presets of the same widget, not separate labs. Lab ideas that appear inline in lessons as "idea: ..." are candidates for future labs and are not yet in this list.

Build guidance: labs are client-only interactive SVG or canvas, keyboard operable, announce changes to screen readers, respect reduced motion, and run without network calls. Labs never call a model or external service; anything that looks like model behaviour is precomputed or scripted.

Count: 60 new labs, plus 3 visualisations that already exist.

## Already built

- `activation-explorer`: used by `deep-learning-foundations/activation-functions`, `mathematics-for-machine-learning/functions-and-graphs`, `mathematics-for-machine-learning/exp-log-and-sigmoid`
- `gradient-descent-path`: used by `machine-learning-fundamentals/linear-regression-gradient-descent`, `mathematics-for-machine-learning/gradient-descent`
- `softmax-temperature`: used by `machine-learning-fundamentals/softmax-regression`, `mathematics-for-machine-learning/exp-log-and-sigmoid`, `mathematics-for-machine-learning/gradients-of-ml-functions`, `transformers-and-language-models/decoding-strategies`, `transformers-and-language-models/distillation`

## Mathematics

### `set-builder-explorer` — Set-builder explorer

- **Learner manipulates:** Types a membership rule (one or two inequalities, optionally combined with and, or, not) and drags sample points.
- **Teaches:** How a set-builder expression carves out a region of the plane, how set operations combine regions, and how products of intervals form boxes.
- **Used in:** `mathematics-for-machine-learning/sets-by-rule`, `mathematics-for-machine-learning/set-operations`, `mathematics-for-machine-learning/cartesian-products`

### `vector-playground` — Vector playground

- **Learner manipulates:** Drags two 2D vectors, scales them and toggles overlays for sum, difference, angle, projection and unit balls for different norms.
- **Teaches:** Vector arithmetic, norms, the dot product as length times length times cosine, and projection, all as geometry.
- **Used in:** `mathematics-for-machine-learning/vectors`, `mathematics-for-machine-learning/norms-and-distances`, `mathematics-for-machine-learning/dot-product`, `mathematics-for-machine-learning/orthogonal-projection`

### `span-and-independence` — Span and independence

- **Learner manipulates:** Picks up to three vectors in 3D (or a matrix's columns) and rotates the scene.
- **Teaches:** Whether vectors span a line, plane or all of space, when one is redundant, and what the column space, null space and rank of a matrix look like.
- **Used in:** `mathematics-for-machine-learning/span`, `mathematics-for-machine-learning/linear-independence`, `mathematics-for-machine-learning/column-and-null-space`, `mathematics-for-machine-learning/dimension-and-rank`, `mathematics-for-machine-learning/orthogonal-complements`

### `matrix-as-transform` — Matrix as a transformation

- **Learner manipulates:** Edits the entries of a 2x2 (or 3x3 homogeneous) matrix or picks presets, then applies, composes and undoes it.
- **Teaches:** A matrix as a map that moves a grid; determinant as area scaling and orientation; singular matrices collapsing space; inverses; affine translation.
- **Used in:** `mathematics-for-machine-learning/matrices`, `mathematics-for-machine-learning/special-matrices-and-trace`, `mathematics-for-machine-learning/linear-transformations`, `mathematics-for-machine-learning/determinants`, `mathematics-for-machine-learning/matrix-inverse`, `mathematics-for-machine-learning/affine-maps`, `mathematics-for-machine-learning/orthonormal-bases`

### `row-reduction-stepper` — Row-reduction stepper

- **Learner manipulates:** Applies elementary row operations one at a time to an augmented matrix, or asks for the next pivot step.
- **Teaches:** Gaussian elimination, pivots and free variables, reading the solution set, and recording multipliers as an LU factorisation.
- **Used in:** `mathematics-for-machine-learning/gaussian-elimination`, `mathematics-for-machine-learning/solution-sets`, `mathematics-for-machine-learning/lu-factorisation`

### `eigen-direction-finder` — Eigen-direction finder

- **Learner manipulates:** Rotates a probe vector around the unit circle while a matrix acts on it, and can iterate the matrix repeatedly.
- **Teaches:** Eigenvectors as directions that only stretch, eigenvalues as stretch factors, the characteristic polynomial, symmetric matrices and power iteration.
- **Used in:** `mathematics-for-machine-learning/eigenvectors-intuition`, `mathematics-for-machine-learning/characteristic-polynomial`, `mathematics-for-machine-learning/spectral-theorem`, `mathematics-for-machine-learning/power-iteration`

### `svd-stretch` — SVD stretch

- **Learner manipulates:** Edits a matrix and watches the unit circle map to an ellipse through rotate-stretch-rotate; truncates rank on an image.
- **Teaches:** The geometry of the SVD, singular values, low-rank approximation error and the condition number.
- **Used in:** `mathematics-for-machine-learning/svd-geometry`, `mathematics-for-machine-learning/computing-the-svd`, `mathematics-for-machine-learning/low-rank-approximation`, `mathematics-for-machine-learning/matrix-norms-and-conditioning`

### `least-squares-fit` — Least-squares fit

- **Learner manipulates:** Drags data points and fits a line or polynomial by the closed form or by gradient descent.
- **Teaches:** Least squares as projection onto the column space, residuals orthogonal to the fit, and the link between the normal equations and gradient descent.
- **Used in:** `machine-learning-fundamentals/linear-regression-gradient-descent`, `mathematics-for-machine-learning/least-squares`, `mathematics-for-machine-learning/linear-regression-matrix-form`

### `pca-projector` — PCA projector

- **Learner manipulates:** Rotates a projection axis through a 2D or 3D point cloud and compares it with the principal axes; switches to a neighbour-embedding view.
- **Teaches:** Variance captured along a direction, principal components, explained variance and what linear versus neighbour-based projections preserve.
- **Used in:** `machine-learning-fundamentals/nonlinear-dimensionality-reduction`, `mathematics-for-machine-learning/principal-component-analysis`

### `quadratic-form-surface` — Quadratic form surface

- **Learner manipulates:** Edits a symmetric 2x2 matrix (or picks a point on a function) and views the surface and its level sets.
- **Teaches:** Positive definite bowls, indefinite saddles and degenerate valleys; eigenvectors as principal axes; the Hessian as local curvature.
- **Used in:** `mathematics-for-machine-learning/quadratic-forms`, `mathematics-for-machine-learning/hessians`

### `gradient-field` — Gradient field

- **Learner manipulates:** Chooses a function of two variables and probes points to see gradient arrows, slices and directional derivatives on a contour map.
- **Teaches:** Partial derivatives as slices, the gradient as steepest ascent perpendicular to level sets, and critical points.
- **Used in:** `mathematics-for-machine-learning/functions-of-several-variables`, `mathematics-for-machine-learning/partial-derivatives`, `mathematics-for-machine-learning/gradients`, `mathematics-for-machine-learning/optimisation-problems`

### `optimiser-race` — Optimiser race

- **Learner manipulates:** Chooses a loss surface, batch size and optimisers (SGD, momentum, Adam, Newton), sets their hyperparameters and races them.
- **Teaches:** How noise, momentum, adaptive scaling and curvature information change optimisation paths and speed on ill-conditioned problems. Extends the existing gradient-descent-path visualisation.
- **Used in:** `deep-learning-foundations/optimisers-in-practice`, `mathematics-for-machine-learning/stochastic-gradient-descent`, `mathematics-for-machine-learning/momentum`, `mathematics-for-machine-learning/adaptive-optimisers`, `mathematics-for-machine-learning/newton-methods`

### `bayes-updater` — Bayes updater

- **Learner manipulates:** Sets a prior, test sensitivity and specificity (or beta prior parameters) and feeds in observations.
- **Teaches:** Bayes' rule with natural-frequency grids, base-rate effects, sequential updating and conjugate beta-binomial posteriors.
- **Used in:** `mathematics-for-machine-learning/conditional-probability`, `mathematics-for-machine-learning/bayes-rule`, `mathematics-for-machine-learning/bayesian-inference`

### `distribution-zoo` — Distribution zoo

- **Learner manipulates:** Picks a discrete or continuous distribution, adjusts parameters and toggles PMF/PDF, CDF and transformed-variable views.
- **Teaches:** The shape, support, mean and variance of common distributions, CDFs and quantiles, and how transforming a variable changes its density.
- **Used in:** `mathematics-for-machine-learning/random-variables`, `mathematics-for-machine-learning/variance-and-moments`, `mathematics-for-machine-learning/discrete-distributions`, `mathematics-for-machine-learning/continuous-distributions`, `mathematics-for-machine-learning/transforming-random-variables`

### `gaussian-ellipse` — Gaussian ellipse

- **Learner manipulates:** Edits a 2x2 covariance matrix and mean, conditions on one variable, or fits a mixture to points.
- **Teaches:** Covariance as an ellipse, correlation, marginals and conditionals of a multivariate Gaussian, and mixture fitting with EM.
- **Used in:** `machine-learning-fundamentals/gaussian-mixtures-and-em`, `mathematics-for-machine-learning/multivariate-gaussian`

### `clt-sampler` — CLT sampler

- **Learner manipulates:** Chooses a source distribution and sample size and draws many samples, plotting the distribution of a statistic.
- **Teaches:** The law of large numbers, the central limit theorem, standard error, and how different estimators compare in bias and variance.
- **Used in:** `mathematics-for-machine-learning/limit-theorems`, `mathematics-for-machine-learning/estimators`

### `confidence-interval-coverage` — Confidence-interval coverage

- **Learner manipulates:** Sets the true parameter, sample size and confidence level, then repeats an experiment many times.
- **Teaches:** What a confidence level means: the fraction of intervals that cover the truth, and how width depends on sample size.
- **Used in:** `mathematics-for-machine-learning/confidence-intervals`

### `entropy-and-kl` — Entropy and KL

- **Learner manipulates:** Edits two discrete distributions (or a joint table) with sliders.
- **Teaches:** Entropy, cross-entropy, KL divergence and its asymmetry, mutual information and other divergences, all updating live.
- **Used in:** `mathematics-for-machine-learning/entropy`, `mathematics-for-machine-learning/cross-entropy`, `mathematics-for-machine-learning/kl-divergence`, `mathematics-for-machine-learning/mutual-information`, `mathematics-for-machine-learning/divergences-between-distributions`

### `monte-carlo-estimator` — Monte Carlo estimator

- **Learner manipulates:** Chooses a target integral or distribution, a proposal and a sample count; runs plain, importance or Metropolis sampling.
- **Teaches:** Monte Carlo error shrinking as one over root n, importance weights, and how an MCMC chain explores and mixes.
- **Used in:** `mathematics-for-machine-learning/monte-carlo`, `mathematics-for-machine-learning/markov-chain-monte-carlo`

## Machine learning

### `decision-boundary` — Decision boundary

- **Learner manipulates:** Places labelled 2D points and picks a classifier (neuron, logistic, softmax, k-NN, SVM, kernel, forest) with its hyperparameters.
- **Teaches:** How each classifier family shapes its decision boundary, margins, kernels and ensembles, and how hyperparameters trade under- and over-fitting.
- **Used in:** `deep-learning-foundations/artificial-neuron`, `machine-learning-fundamentals/logistic-regression`, `machine-learning-fundamentals/softmax-regression`, `machine-learning-fundamentals/nearest-neighbours`, `machine-learning-fundamentals/support-vector-machines`, `machine-learning-fundamentals/kernel-methods`, `machine-learning-fundamentals/bagging-and-random-forests`

### `bias-variance-polyfit` — Bias-variance polyfit

- **Learner manipulates:** Sets polynomial degree, noise level and training-set size, and resamples training sets.
- **Teaches:** Underfitting and overfitting, training versus test error curves, and the bias-variance decomposition seen across many fits.
- **Used in:** `machine-learning-fundamentals/generalisation-and-overfitting`, `machine-learning-fundamentals/bias-variance-tradeoff`, `machine-learning-fundamentals/basis-functions`

### `threshold-and-roc` — Threshold and ROC

- **Learner manipulates:** Moves a decision threshold over two score distributions, changes class balance and sets per-group thresholds.
- **Teaches:** Confusion matrices, precision and recall, ROC and PR curves, the effect of imbalance, and fairness gaps across groups.
- **Used in:** `machine-learning-fundamentals/classification-metrics`, `machine-learning-fundamentals/roc-and-pr-curves`, `machine-learning-fundamentals/class-imbalance`, `production-ai-systems/responsible-deployment`

## Deep learning

### `backprop-tracer` — Backprop tracer

- **Learner manipulates:** Steps forward and backward through a small computational graph (scalar, vector or a two-layer network), editing input values.
- **Teaches:** The chain rule as local gradients multiplied along paths, reverse-mode autodiff, and how framework autograd matches hand computation.
- **Used in:** `deep-learning-foundations/autograd-in-practice`, `deep-learning-foundations/backpropagation`, `deep-learning-foundations/backprop-from-scratch`, `mathematics-for-machine-learning/chain-rule`, `mathematics-for-machine-learning/multivariate-chain-rule`, `mathematics-for-machine-learning/automatic-differentiation`

### `tiny-mlp-trainer` — Tiny MLP trainer

- **Learner manipulates:** Designs a small network (layers, width, activation, regularisation) and trains it live on 2D datasets.
- **Teaches:** How depth, width, activations, learning rate and regularisation affect what a network learns, shown through its evolving decision surface and loss curves.
- **Used in:** `deep-learning-foundations/layers-and-mlps`, `deep-learning-foundations/train-an-mlp-from-scratch`, `deep-learning-foundations/regularisation-for-deep-networks`

### `init-and-normalisation` — Initialisation and normalisation

- **Learner manipulates:** Sets initialisation scale, depth, normalisation type and residual connections, then runs a forward and backward pass.
- **Teaches:** Activation and gradient statistics per layer, vanishing and exploding signals, and how He/Xavier initialisation, normalisation and residuals fix them.
- **Used in:** `deep-learning-foundations/weight-initialisation`, `deep-learning-foundations/normalisation-layers`, `deep-learning-foundations/residual-connections`

### `convolution-explorer` — Convolution explorer

- **Learner manipulates:** Edits a kernel, stride, padding and dilation over an image, and inspects feature maps of a small trained network.
- **Teaches:** Convolution arithmetic and output shapes, receptive fields, classic edge and blur kernels, and what learned feature maps respond to.
- **Used in:** `deep-learning-foundations/convolution`, `deep-learning-foundations/cnn-building-blocks`, `deep-learning-foundations/seeing-inside-networks`

### `diffusion-noising` — Diffusion noising

- **Learner manipulates:** Moves a timestep slider over a 2D toy dataset, switches noise schedules, runs reverse sampling and sets a guidance scale.
- **Teaches:** The forward noising process, signal-to-noise schedules, denoising as reversing the process, and classifier-free guidance.
- **Used in:** `deep-learning-foundations/diffusion-forward-process`, `deep-learning-foundations/diffusion-training-and-sampling`, `deep-learning-foundations/guided-and-latent-diffusion`

## Transformers

### `tokenizer-workbench` — Tokenizer workbench

- **Learner manipulates:** Types or pastes text, trains a small BPE vocabulary, and sets per-token prices and a context budget.
- **Teaches:** How text becomes tokens, merge rules, token counts across languages and code, context-window budgets and per-call cost.
- **Used in:** `production-ai-systems/anatomy-of-a-model-call`, `production-ai-systems/context-engineering`, `transformers-and-language-models/tokenisation`

### `attention-heatmap` — Attention heatmap

- **Learner manipulates:** Edits query and key vectors or chooses a sentence, toggles scaling, masks, heads and sparse patterns.
- **Teaches:** Scores, softmax weights and outputs of attention; causal and padding masks; multi-head patterns; alignment in encoder-decoder models; induction heads.
- **Used in:** `deep-learning-foundations/sequence-to-sequence`, `transformers-and-language-models/attention-as-lookup`, `transformers-and-language-models/scaled-dot-product-attention`, `transformers-and-language-models/self-attention-from-scratch`, `transformers-and-language-models/causal-masking`, `transformers-and-language-models/multi-head-attention`, `transformers-and-language-models/architecture-families`, `transformers-and-language-models/long-context`, `transformers-and-language-models/interpretability`

### `positional-encoding-viewer` — Positional encoding viewer

- **Learner manipulates:** Switches between sinusoidal, learned-style and rotary encodings, and scales rotary frequencies for long context.
- **Teaches:** How each scheme encodes position, why rotary dot products depend only on relative distance, and how frequency scaling extends context.
- **Used in:** `transformers-and-language-models/positional-information`, `transformers-and-language-models/long-context`

### `sampling-controls` — Sampling controls

- **Learner manipulates:** Adjusts temperature, top-k, top-p, min-p and repetition penalty on a fixed next-token distribution, and adds grammar constraints.
- **Teaches:** How each decoding setting reshapes the distribution and its entropy, and how constrained decoding masks invalid tokens. Complements the existing softmax-temperature visualisation.
- **Used in:** `inference-engineering/generate-and-stream`, `transformers-and-language-models/decoding-strategies`, `transformers-and-language-models/constrained-decoding`

### `shape-tracer` — Shape tracer

- **Learner manipulates:** Chooses or edits a model configuration (or tensor operations) and steps through layers.
- **Teaches:** Tensor shapes at every operation, parameter counts, FLOPs and activation memory, from einsum basics to full transformer and CNN configurations.
- **Used in:** `ai-research-methods/types-and-shapes`, `deep-learning-foundations/tensor-library-basics`, `deep-learning-foundations/reshaping-indexing-joining`, `deep-learning-foundations/vectorisation-and-einsum`, `deep-learning-foundations/cnn-architectures`, `inference-engineering/tracing-the-forward-pass`, `mathematics-for-machine-learning/tensors-and-shapes`, `transformers-and-language-models/embeddings-and-output-heads`, `transformers-and-language-models/multi-head-attention`, `transformers-and-language-models/transformer-block`, `transformers-and-language-models/shapes-and-parameter-counts`, `transformers-and-language-models/anatomy-of-modern-open-models`

### `scaling-law-fitter` — Scaling-law fitter

- **Learner manipulates:** Fits a power law to synthetic loss-versus-compute points and sets a compute budget.
- **Teaches:** Power-law fits in log space, compute-optimal model size and token count, and the uncertainty of extrapolation.
- **Used in:** `ai-research-methods/small-scale-proxies`, `ai-research-methods/frontier-scaling`, `transformers-and-language-models/scaling-laws`

## Reinforcement learning

### `gridworld-values` — Gridworld values

- **Learner manipulates:** Edits a gridworld's rewards, walls, slip probability and discount, plays it manually, or runs DP, Monte Carlo, TD, SARSA or Q-learning.
- **Teaches:** MDPs, Bellman backups, value and policy iteration, and how sampled methods converge (or differ, as on a cliff edge).
- **Used in:** `reinforcement-learning/the-rl-problem`, `reinforcement-learning/markov-decision-processes`, `reinforcement-learning/bellman-equations`, `reinforcement-learning/dynamic-programming`, `reinforcement-learning/monte-carlo-methods`, `reinforcement-learning/temporal-difference-learning`, `reinforcement-learning/q-learning-and-sarsa`

### `bandit-arena` — Bandit arena

- **Learner manipulates:** Sets arm reward distributions and runs epsilon-greedy, UCB and Thompson sampling side by side.
- **Teaches:** The exploration-exploitation trade-off and cumulative regret.
- **Used in:** `reinforcement-learning/multi-armed-bandits`

## Research methods

### `paper-equation-decoder` — Paper equation decoder

- **Learner manipulates:** Clicks any term of an equation from a casebook (or pastes LaTeX) to see its reading, type, shape and scope, and a tiny numeric example.
- **Teaches:** The systematic decoding method: pronunciation, types and shapes, operator scope, plain-language translation and the equation's role in the paper.
- **Used in:** `ai-research-methods/decoding-an-equation`, `ai-research-methods/notation-conventions`, `ai-research-methods/types-and-shapes`, `ai-research-methods/operator-scope`, `ai-research-methods/classic-equations-decoded`, `mathematics-for-machine-learning/how-to-read-maths`

### `eval-confidence` — Evaluation confidence

- **Learner manipulates:** Sets evaluation-set size, model accuracies, number of seeds and pairing, and resamples.
- **Teaches:** Confidence intervals on scores, bootstrap and seed variance, paired comparisons, A/B tests, and how many examples a benchmark needs.
- **Used in:** `ai-research-methods/reading-results`, `ai-research-methods/seeds-and-significance`, `ai-research-methods/benchmarks-and-evaluation-design`, `mathematics-for-machine-learning/concentration-inequalities`, `mathematics-for-machine-learning/bootstrap`, `mathematics-for-machine-learning/comparing-models`, `production-ai-systems/evaluating-rag`, `production-ai-systems/building-eval-sets`, `production-ai-systems/online-evaluation`, `transformers-and-language-models/fine-tuning-recipes`, `transformers-and-language-models/evaluating-language-models`

## Inference engineering

### `kv-cache-calculator` — KV-cache calculator

- **Learner manipulates:** Enters a model configuration, precision, attention variant, context length and GPU memory.
- **Teaches:** Weights and KV-cache memory, the effect of grouped-query and latent attention and KV quantisation, and how many concurrent requests fit.
- **Used in:** `inference-engineering/loading-an-open-model`, `inference-engineering/kv-cache`, `inference-engineering/kv-cache-memory`, `inference-engineering/activation-and-kv-quantisation`, `inference-engineering/long-context-and-multimodal-serving`, `transformers-and-language-models/grouped-query-attention`, `transformers-and-language-models/latent-attention`

### `roofline-plotter` — Roofline plotter

- **Learner manipulates:** Picks a hardware preset (data-centre GPU, laptop, phone) and places operations by arithmetic intensity.
- **Teaches:** Compute-bound versus memory-bound regimes, prefill versus decode, fused versus unfused attention, and lower bounds on latency.
- **Used in:** `inference-engineering/inference-arithmetic`, `inference-engineering/gpu-architecture`, `inference-engineering/prefill-and-decode`, `inference-engineering/roofline-analysis`, `inference-engineering/flash-attention`, `inference-engineering/edge-and-cpu-inference`

### `batching-simulator` — Batching simulator

- **Learner manipulates:** Generates request arrivals, chooses a scheduling policy (one at a time, static, continuous, chunked prefill, disaggregated) and sweeps load.
- **Teaches:** How batching and scheduling trade latency for throughput, where saturation begins, and how TTFT, TPOT and goodput respond.
- **Used in:** `inference-engineering/serving-over-http`, `inference-engineering/latency-and-throughput-metrics`, `inference-engineering/benchmarking-methodology`, `inference-engineering/continuous-batching`, `inference-engineering/scheduling-and-chunked-prefill`, `inference-engineering/prefill-decode-disaggregation`, `inference-engineering/build-a-mini-engine`

### `quantisation-explorer` — Quantisation explorer

- **Learner manipulates:** Chooses a number format, bit width, group size and outlier handling for a weight tensor.
- **Teaches:** Floating-point range and precision, scale and zero-point, quantisation error distributions, and why outliers and group size matter.
- **Used in:** `inference-engineering/number-formats`, `inference-engineering/weight-quantisation`, `mathematics-for-machine-learning/floating-point`, `transformers-and-language-models/mixed-precision-training`

### `speculative-decoding-sim` — Speculative decoding simulator

- **Learner manipulates:** Sets draft acceptance rate, draft length, draft cost and tree width.
- **Teaches:** Expected accepted tokens per verification and the resulting speedup, including when speculation stops paying off.
- **Used in:** `inference-engineering/speculative-decoding`, `inference-engineering/self-speculation`

### `parallelism-planner` — Parallelism planner

- **Learner manipulates:** Chooses model size, sequence length, devices and data, tensor, pipeline, context and expert parallel degrees.
- **Teaches:** Memory per device, communication volume, pipeline bubbles and collective costs for training and inference layouts.
- **Used in:** `inference-engineering/collective-communication`, `inference-engineering/tensor-parallelism`, `inference-engineering/pipeline-and-context-parallelism`, `inference-engineering/moe-inference`, `transformers-and-language-models/training-compute-and-memory`, `transformers-and-language-models/distributed-training`

## Robotics

### `two-link-arm` — Two-link arm

- **Learner manipulates:** Drags joint angles or an end-effector target for a planar arm, adds obstacles and views configuration space.
- **Teaches:** Frames and transforms, forward and inverse kinematics, multiple solutions, singularities and manipulability, and collision-free planning in C-space.
- **Used in:** `robotics-foundations/rigid-body-transforms`, `robotics-foundations/forward-kinematics`, `robotics-foundations/inverse-kinematics`, `robotics-foundations/velocity-kinematics`, `robotics-foundations/configuration-space`, `robotics-foundations/build-a-robot-arm`

### `pid-tuner` — PID tuner

- **Learner manipulates:** Adjusts P, I and D gains, setpoint, load disturbance and sensor noise for a simulated joint.
- **Teaches:** Step response, overshoot, steady-state error, integral windup and noise sensitivity.
- **Used in:** `robotics-foundations/feedback-control-and-pid`

### `kalman-filter-tracker` — Kalman filter tracker

- **Learner manipulates:** Sets process and measurement noise for a moving target, and switches between Kalman and particle filters.
- **Teaches:** Predict-update cycles, the Kalman gain, uncertainty ellipses, and sample-based beliefs with resampling.
- **Used in:** `robotics-foundations/kalman-filters`, `robotics-foundations/particle-filters`

## System design

### `latency-ladder` — Latency ladder

- **Learner manipulates:** Compares pairs of operations (cache hit, memory read, SSD read, round trips within and across regions, connection setups) on a log scale.
- **Teaches:** Orders of magnitude of latency and why round trips and disk access dominate designs.
- **Used in:** `system-design-fundamentals/estimation-and-latency-numbers`, `system-design-fundamentals/networking-essentials`

### `capacity-estimator` — Capacity estimator

- **Learner manipulates:** Enters users, actions per day, payload sizes, peak factor, replication and per-server capacity or prices.
- **Teaches:** Back-of-the-envelope QPS, storage, bandwidth, server and GPU counts, scale-up versus scale-out costs, and tiering savings.
- **Used in:** `inference-engineering/capacity-planning`, `production-ai-systems/self-hosting-versus-apis`, `system-design-fundamentals/estimation-and-latency-numbers`, `system-design-fundamentals/scaling-up-and-out`, `system-design-fundamentals/storage-tiering`, `system-design-fundamentals/design-short-link-service`, `system-design-fundamentals/case-startup-architecture-evolution`

### `consistent-hash-ring` — Consistent-hash ring

- **Learner manipulates:** Adds and removes nodes and virtual nodes, inserts keys with a skewed distribution, and enables bounded loads or cache affinity.
- **Teaches:** How many keys move on membership change, load balance with virtual nodes, hot keys, and affinity routing.
- **Used in:** `inference-engineering/llm-aware-routing`, `system-design-fundamentals/load-balancing`, `system-design-fundamentals/partitioning-and-hot-keys`, `system-design-fundamentals/consistent-hashing`

### `cache-simulator` — Cache simulator

- **Learner manipulates:** Chooses a workload, cache size, eviction policy, write pattern, expiry and a semantic-similarity threshold; triggers a hot-key expiry.
- **Teaches:** Hit rates by policy, write-through versus cache-aside, stampedes and their mitigations, and the precision cost of semantic caching.
- **Used in:** `production-ai-systems/caching-for-llm-apps`, `system-design-fundamentals/caching-patterns`, `system-design-fundamentals/distributed-caches-and-eviction`, `system-design-fundamentals/cache-consistency-and-stampedes`

### `timeout-and-retry-designer` — Timeout and retry designer

- **Learner manipulates:** Sets per-hop timeouts, retry counts, backoff, jitter, retry budgets and circuit-breaker thresholds for a call chain, then injects slowdowns.
- **Teaches:** Retry amplification, timeout budgets, the value of jitter and budgets, circuit breaking and graceful degradation.
- **Used in:** `inference-engineering/inference-reliability-and-cost`, `production-ai-systems/provider-limits-and-quotas`, `production-ai-systems/fallbacks-and-degradation`, `system-design-fundamentals/timeouts-retries-and-idempotency`, `system-design-fundamentals/load-shedding-and-circuit-breakers`, `system-design-fundamentals/case-idempotent-payment-apis`

### `replication-quorum` — Replication quorum

- **Learner manipulates:** Sets N, R and W, replication mode and lag, then partitions or fails replicas and issues reads and writes.
- **Teaches:** Quorum overlap, stale reads, replication lag anomalies and which consistency guarantees hold under failure.
- **Used in:** `system-design-fundamentals/scaling-relational-databases`, `system-design-fundamentals/replication`, `system-design-fundamentals/consistency-models-and-cap`, `system-design-fundamentals/case-leaderless-key-value-store`

### `lsm-tree-visualiser` — LSM-tree visualiser

- **Learner manipulates:** Writes, deletes and reads keys while choosing memtable size and compaction strategy.
- **Teaches:** Log-structured writes, flushes, compaction and its amplification, and the read path with Bloom filters.
- **Used in:** `system-design-fundamentals/log-structured-storage`, `system-design-fundamentals/lsm-trees`

### `sketch-lab` — Sketch lab

- **Learner manipulates:** Streams items with a chosen distribution into HyperLogLog, count-min and quantile sketches of adjustable size, and merges sketches.
- **Teaches:** Accuracy versus memory for cardinality, frequency and quantile sketches, and why mergeability matters for distributed analytics.
- **Used in:** `system-design-fundamentals/cardinality-and-frequency-sketches`, `system-design-fundamentals/sampling-and-quantile-sketches`, `system-design-fundamentals/design-metrics-platform`

### `geohash-grid` — Geohash grid

- **Learner manipulates:** Clicks points on a map, sets geohash precision and searches for nearby items, viewing neighbouring cells.
- **Teaches:** Geohash encoding, prefix-based proximity, edge effects at cell borders, and neighbour expansion for nearby search.
- **Used in:** `system-design-fundamentals/geospatial-indexing`, `system-design-fundamentals/design-ride-matching`

## Production AI

### `chunking-and-retrieval` — Chunking and retrieval

- **Learner manipulates:** Loads a sample document, sets chunk size, overlap and strategy, and runs keyword, vector or hybrid queries.
- **Teaches:** How chunking choices change what is retrievable, recall of the right passage, hybrid fusion and end-to-end RAG answers.
- **Used in:** `production-ai-systems/document-processing-and-chunking`, `production-ai-systems/hybrid-search-and-reranking`, `production-ai-systems/rag-pipeline-design`

### `ann-index-explorer` — ANN index explorer

- **Learner manipulates:** Builds a graph-based or clustered index over 2D-projected embeddings, sets search parameters and compression.
- **Teaches:** How approximate nearest-neighbour search trades recall for latency and memory, and the effect of vector compression.
- **Used in:** `production-ai-systems/embeddings-for-retrieval`, `production-ai-systems/vector-indexes`, `production-ai-systems/vector-compression`

### `agent-trace-viewer` — Agent trace viewer

- **Learner manipulates:** Steps through recorded agent traces (single tool call, plans, multi-agent runs), setting step and cost budgets.
- **Teaches:** The agent loop, tool calls and observations, planning and verification, where cost and latency accumulate, and how budgets stop runaway loops.
- **Used in:** `ai-research-methods/frontier-agents`, `production-ai-systems/tool-calling`, `production-ai-systems/the-agent-loop`, `production-ai-systems/planning-and-verification`, `production-ai-systems/multi-agent-systems`, `production-ai-systems/llm-observability`

### `model-router-pareto` — Model router Pareto

- **Learner manipulates:** Places models by cost and quality, sets routing thresholds and a cascade, and enters traffic volumes.
- **Teaches:** Cost-quality Pareto fronts, routing and cascades, and per-feature token economics.
- **Used in:** `production-ai-systems/choosing-models`, `production-ai-systems/model-gateways-and-routing`, `production-ai-systems/token-economics`

### `prompt-injection-sandbox` — Prompt-injection sandbox

- **Learner manipulates:** Assembles a simulated agent's context from trusted and untrusted sources and toggles defences and tool permissions (no live model; outcomes are scripted).
- **Teaches:** How untrusted content reaches a model, why wording-based defences fail, and how privilege separation, confirmation and egress controls contain attacks.
- **Used in:** `production-ai-systems/agent-harnesses-and-sandboxes`, `production-ai-systems/prompt-injection-and-ai-security`, `production-ai-systems/red-teaming`

<!-- prettier-ignore-end -->
