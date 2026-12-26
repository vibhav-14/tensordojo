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

## Robotics simulations

Live 3-D simulations for the Robotics and autonomous systems section, planned in `workflow.md` (Phase C additions, item 3). They are a separate kind of lab: each runs a fixed-step physics loop in a Web Worker, renders in WebGL with three.js, is seeded and replayable, and is defined as content in `content/sims/<key>/sim.yaml`. A lesson may request a *mode* of a sim, as with labs. Sims in every robotics course are civilian and defensive only, under the scope section of the course they belong to. Faults, interference and tamper events are fixed presets picked from a menu, with parameters that are neither shown nor adjustable where the cause could be deliberate; detectors are reported by false-alarm rate and detection delay; drones carry cameras and survey sensors and release nothing in flight.

Count: 133 simulations, used by 173 lessons.

### Shared simulations and build order

A key is what a lesson embeds; it is not a separate scene to build. The 133 keys are presets of 14 shared simulations plus 5 small standalone ones, and the **Shared simulation** column in the table below says which. Build a shared simulation once, with its scene, physics loop, plots and fault menu, and add each key as a configuration of it.

Build the first six, in this order; they carry 79 keys and 109 of the 173 lessons. The rest can follow in any order that suits the lesson batches.

| Order | Shared simulation | What it is | Keys | Lessons |
| --- | --- | --- | --- | --- |
| **1** | Quadrotor bench | one quadrotor model with motors, sensors, wind and a full control cascade | 18 | 21 |
| **2** | Ground-robot world | a wheeled robot, people, beacons and walls on a floor plan, with grid, EKF and particle estimators and a safety layer | 18 | 24 |
| **3** | IMU and magnetometer bench | an inertial and magnetic sensor on a gimbal, with live traces, fits and attitude filters | 12 | 15 |
| **4** | Linear-filter bench | a cart, a ball or a point with a Gaussian belief drawn as a band or ellipsoid | 9 | 10 |
| **5** | Evidence viewer | a tree, graph, table or log beside a replay of a run | 15 | 15 |
| **6** | Robot arm | a jointed arm with a wrist camera and a person nearby, at a bench or a household table with objects, with an optional second copy whose physics differ; contact is simplified and labelled so: grasp success is scored from friction cones and pose error, peg insertion and pushing are planar with Coulomb friction, and the parcel slides on a plane | 7 | 24 |
| 7 | Drone mission world | the quadrotor over terrain, buildings and airspace zones, with missions, failsafes and logs | 12 | 12 |
| 8 | Virtual camera | a camera rendered from the scene, with its image, features and projected rays | 7 | 9 |
| 9 | Multi-sensor rig | a vehicle carrying IMU, camera, LiDAR and GNSS, with frames and a shared timeline | 8 | 8 |
| 10 | Pose-graph editor | a trajectory with editable factors and an optimiser stepped by hand | 7 | 7 |
| 11 | Degraded perception | a robot's camera and LiDAR under weather, wear and unfamiliar inputs, with score plots | 6 | 7 |
| 12 | GNSS world | satellites, buildings and a moving receiver with an inertial sensor | 5 | 6 |
| 13 | Policy trainer | cart-poles or reaching arms, one or many at once, with a training loop and live reward curves; the training worker is separate from the scene, so the robot arm, ground-robot and quadrotor modes that train a policy or a model reuse it, with a time cap on each run and precomputed curves to fall back on | 1 | 7 |
| 14 | Operator and link console | a ground station watching remote robots over a link | 3 | 3 |
| any | Standalone | small scenes that share little: `sim-calibration-fit-bench`, `sim-clock-sync`, `sim-prop-thrust-stand`, `sim-esc-thrust-curve`, `sim-preflight-checklist` | 5 | 5 |

- The evidence viewer holds document exercises, not physics. A light 3-D backdrop and a replay are enough; the tree, graph or log is what the learner works on.
- The robot arm also covers the two-link arm that `workflow.md` lists as a proof simulation. It has no key of its own because no lesson in these five courses embeds it; `robotics-foundations` can request it as a mode when its lessons take simulations.
- The robot arm has few keys but many lessons: `sim-grasp-bench`, `sim-imitation-table` and `sim-tabletop-arm` share one table scene and serve 13 between them, in ten modes. Build the table scene and scripted pick first and add the modes with the lessons that need them.
- Text marked *mode* in the table describes what another lesson sees in the same key.

### Simulation keys

| Key | Course | What the learner manipulates and sees | Used in | Shared simulation |
| --- | --- | --- | --- | --- |
| `sim-sensor-rig-tour` | Sensors and calibration | a mobile robot carrying an IMU, magnetometer, GNSS antenna, camera and LiDAR; the learner toggles each sensor's calibration error on and off and watches the fused trajectory drift from ground truth. | `sensors-and-calibration/why-calibrate` | Multi-sensor rig |
| `sim-noise-model-bench` | Sensors and calibration | a single 3-axis sensor on a rotating table; sliders set bias, scale, misalignment and noise, and the learner sees the true and measured vectors diverge in 3-D with live per-axis plots. | `sensors-and-calibration/measurement-models` | IMU and magnetometer bench |
| `sim-allan-variance` | Sensors and calibration | a gyro sits still on a bench in 3-D while hours of seeded data stream in fast-forward; the learner mixes noise terms and watches each one appear as a slope on the live Allan plot. | `sensors-and-calibration/noise-and-allan-variance` | IMU and magnetometer bench |
| `sim-sampling-aliasing` | Sensors and calibration | an accelerometer bolted to a vibrating motor mount; the learner changes motor speed, sample rate, range and filter cut-off and sees aliased vibration and clipping appear in the readings. *Spectrum mode:* the same motor mount shakes at a speed the learner sets, with the accelerometer trace and its live spectrum side by side; a low-pass filter or a delay can be switched in, and each spectral peak is seen to shrink or shift in phase. | `sensors-and-calibration/signals-and-frequency-response`, `sensors-and-calibration/quantisation-saturation-and-sampling` | IMU and magnetometer bench |
| `sim-calibration-fit-bench` | Sensors and calibration | a sensor model with chosen hidden parameters and a motion the learner designs; the fit runs live, showing the cost falling, the residuals before and after, and the parameter uncertainty ellipsoid shrinking only along directions the motion excited. | `sensors-and-calibration/estimating-calibration-parameters` | Standalone |
| `sim-imu-six-position` | Sensors and calibration | the learner places a simulated IMU in six (or more) orientations on a levelled table, records each, runs the fit and sees the residual gravity-magnitude error before and after. *Explore mode:* an IMU on a gimbal the learner rotates freely; the gravity vector, the true and measured specific-force vectors and the inferred tilt are drawn in the 3-D scene. | `sensors-and-calibration/accelerometer-model`, `sensors-and-calibration/six-position-calibration` | IMU and magnetometer bench |
| `sim-gyro-still-bias` | Sensors and calibration | a drone sits on the ground, then is turned by hand through measured angles; the learner picks the still window, estimates the bias and watches the integrated heading stop drifting. | `sensors-and-calibration/gyroscope-bias-and-scale` | IMU and magnetometer bench |
| `sim-imu-thermal-drift` | Sensors and calibration | an IMU heats up inside an enclosure while the learner watches bias wander; they fit a compensation curve and compare compensated and raw heading over the warm-up. | `sensors-and-calibration/temperature-and-drift` | IMU and magnetometer bench |
| `sim-magnetometer-ellipsoid` | Sensors and calibration | the learner rotates a drone carrying a magnetometer and watches raw readings trace an off-centre ellipsoid; after the fit, the corrected points collapse onto a sphere, with residual radius error shown before and after. | `sensors-and-calibration/magnetometer-hard-and-soft-iron` | IMU and magnetometer bench |
| `sim-mag-imu-alignment` | Sensors and calibration | a drone flies past a steel structure and spins its motors up; the learner watches heading error grow, then adds magnitude and dip checks that flag the disturbance. | `sensors-and-calibration/magnetometer-in-the-field` | IMU and magnetometer bench |
| `sim-barometer-altitude` | Sensors and calibration | a drone climbs and hovers while weather pressure drifts and rotor wash changes; the learner sets the reference pressure and compares barometric altitude with ground truth. | `sensors-and-calibration/barometric-altitude` | Quadrotor bench |
| `sim-gnss-constellation` | Sensors and calibration | a 3-D globe with satellites in orbit above a receiver; the learner hides satellites behind buildings and watches the position solution and its error ellipsoid stretch as geometry worsens. | `sensors-and-calibration/gnss-fundamentals` | GNSS world |
| `sim-gnss-multipath` | Sensors and calibration | a rover drives down a street of tall buildings; reflected paths are drawn as rays, and the learner sees position jumps appear and the receiver's reported accuracy fail to cover the true error. | `sensors-and-calibration/gnss-errors-and-quality` | GNSS world |
| `sim-gnss-lever-arm` | Sensors and calibration | a vehicle with a mast-mounted antenna turns tight circles; the learner edits the assumed lever arm and watches the corrected track tighten onto ground truth. | `sensors-and-calibration/lever-arms-and-antenna-offsets` | GNSS world |
| `sim-pinhole-camera` | Sensors and calibration | a virtual camera in a 3-D room with its view frustum drawn; the learner edits focal length and principal point and sees the rendered image and the projected rays change together. | `sensors-and-calibration/pinhole-and-intrinsics` | Virtual camera |
| `sim-lens-distortion` | Sensors and calibration | the virtual camera looks at a grid wall; the learner swaps lenses and drags distortion coefficients, watching straight lines bend and straighten in the rendered image. | `sensors-and-calibration/lens-distortion` | Virtual camera |
| `sim-checkerboard-camera` | Sensors and calibration | the learner holds a virtual checkerboard in front of the simulated camera, captures views, runs the calibration and sees estimated intrinsics converge on the hidden truth, with reprojection errors drawn as arrows before and after. *Coverage mode:* a heat map of corner coverage builds up on the image as the learner captures views; poor pose sets produce confident but wrong distortion, exposed on held-out views. | `sensors-and-calibration/checkerboard-calibration`, `sensors-and-calibration/calibration-data-quality` | Virtual camera |
| `sim-stereo-rig` | Sensors and calibration | a two-camera rig views a scene with objects at different depths; the learner changes the baseline and calibration error and sees epipolar lines, rectified images and depth error versus range. | `sensors-and-calibration/stereo-calibration-and-rectification` | Virtual camera |
| `sim-multi-camera-rig` | Sensors and calibration | a vehicle with a ring of cameras; the learner calibrates pairs and then all cameras jointly, and sees the loop-closure error of the chained estimate versus the joint one. | `sensors-and-calibration/multi-camera-rigs` | Virtual camera |
| `sim-extrinsics-frames` | Sensors and calibration | a robot with several sensors and their TF axes drawn; the learner perturbs one sensor's mounting and sees points seen by that sensor drift away from the same points seen by the others. | `sensors-and-calibration/extrinsic-calibration-problem` | Multi-sensor rig |
| `sim-camera-lidar-align` | Sensors and calibration | a ray-cast LiDAR and a camera on a vehicle view a board and a cluttered yard; the learner adjusts and then solves the extrinsics, watching projected points snap onto object edges in the image. | `sensors-and-calibration/camera-lidar-extrinsics` | Multi-sensor rig |
| `sim-camera-imu-calib` | Sensors and calibration | the learner waves a camera-IMU unit in front of a target along a path they draw; the sim shows which extrinsic parameters the motion excites and the reprojection and inertial residuals before and after the fit. | `sensors-and-calibration/camera-imu-extrinsics` | Multi-sensor rig |
| `sim-hand-eye-arm` | Sensors and calibration | a simulated 6-joint arm with a wrist camera looks at a target; the learner chooses arm poses, solves AX = XB and sees the predicted target pose overlay converge, with residuals before and after. *Object-pose mode:* the wrist camera estimates the pose of a box and a mug and draws them as ghosts; the learner adds pose noise, a bad initial guess and a hand-eye error and sees each one arrive at the gripper tip. *Dataset-conventions mode:* one demonstration is replayed as logged by three arms with different base frames, camera mounts and gripper signs; the learner fixes the conventions until all three motions overlay. | `sensors-and-calibration/hand-eye-calibration`, `machine-learning-for-robots/object-pose-estimation`, `machine-learning-for-robots/cross-embodiment-datasets` | Robot arm |
| `sim-arm-kinematic-calib` | Sensors and calibration | an arm with hidden link-length and joint-offset errors reaches a grid of targets; the learner measures tip positions with a virtual tracker, identifies the parameters and sees the tip-error map shrink. *Action-space mode:* the arm follows a policy's targets with its hidden errors in place; the learner switches between absolute poses, relative poses and joint targets and compares tip error and jerk. | `sensors-and-calibration/robot-kinematic-calibration`, `machine-learning-for-robots/action-representations` | Robot arm |
| `sim-diff-drive-odometry-calib` | Sensors and calibration | a differential-drive robot drives squares clockwise and anticlockwise on a floor; the learner fits wheel and track parameters and sees the odometry path close on itself. | `sensors-and-calibration/wheel-odometry-calibration` | Ground-robot world |
| `sim-sensor-timeline` | Sensors and calibration | a robot turns quickly while camera, IMU and LiDAR stamps are drawn on a shared timeline below the scene; the learner adds offsets and jitter and sees LiDAR points smear and camera overlays lag. | `sensors-and-calibration/clocks-and-timestamps` | Multi-sensor rig |
| `sim-clock-sync` | Sensors and calibration | several sensor boxes on a robot with drifting clocks exchange sync messages drawn as packets; the learner chooses a scheme and link asymmetry and watches residual offsets settle or not. | `sensors-and-calibration/time-synchronisation-protocols` | Standalone |
| `sim-time-offset-estimator` | Sensors and calibration | a camera and an IMU with a hidden offset record the same shaking motion; the learner runs the estimator, sees the correlation peak, and compares residuals before and after shifting the stream. | `sensors-and-calibration/estimating-time-offsets` | Multi-sensor rig |
| `sim-calibration-validation` | Sensors and calibration | the learner runs a calibrated rig over a held-out route; residual histograms, autocorrelation and map-sharpness views reveal which calibrations pass and which only fit their own data. | `sensors-and-calibration/validating-a-calibration` | Multi-sensor rig |
| `sim-full-rig-calibration` | Sensors and calibration | capstone; a delivery robot with an IMU, magnetometer, GNSS, stereo pair and LiDAR arrives uncalibrated, then takes a knock mid-mission; the learner calibrates everything, sets a drift monitor and must pass the hidden acceptance tests. | `sensors-and-calibration/calibration-in-operation` | Multi-sensor rig |
| `sim-estimation-arena` | State estimation and sensor fusion | a wheeled robot drives a course with ground truth drawn faintly; the learner switches between raw sensors, dead reckoning and a starter filter and watches the estimated pose and its uncertainty diverge or hold. | `state-estimation-and-sensor-fusion/state-estimation-problem` | Ground-robot world |
| `sim-grid-bayes-filter` | State estimation and sensor fusion | a robot in a 3-D corridor with doors senses "door" or "wall"; the belief is drawn as bars on the floor, splitting and merging as the learner moves the robot and changes sensor reliability. | `state-estimation-and-sensor-fusion/bayes-filter` | Ground-robot world |
| `sim-motion-model-samples` | State estimation and sensor fusion | the learner commands a robot and sees a cloud of sampled future poses form a banana shape; a second panel shows the likelihood of a range-bearing reading over the floor. | `state-estimation-and-sensor-fusion/motion-and-measurement-models` | Ground-robot world |
| `sim-gaussian-propagation` | State estimation and sensor fusion | a 3-D covariance ellipsoid is pushed through a linear map the learner edits and inflated by process noise; two independent estimates can be fused and the smaller ellipsoid appears. *Shared-information mode:* two robots exchange estimates of the same landmark that share a hidden common error; the learner compares naive fusion with covariance intersection and sees which ellipsoid still contains the truth. | `state-estimation-and-sensor-fusion/gaussians-and-linear-transforms`, `state-estimation-and-sensor-fusion/fusing-correlated-estimates` | Linear-filter bench |
| `sim-filter-consistency` | State estimation and sensor fusion | the learner runs many seeded trials of a filter with wrongly set noise; NEES and NIS bands are plotted live beside the 3-D scene, where the reported ellipsoid visibly fails to contain the truth. | `state-estimation-and-sensor-fusion/consistency-and-evaluation` | Linear-filter bench |
| `sim-kalman-1d` | State estimation and sensor fusion | a cart on a rail with a noisy range sensor; the learner sets process and measurement noise and sees the estimate and its variance band follow the cart, lag it or chase noise. | `state-estimation-and-sensor-fusion/kalman-filter-1d` | Linear-filter bench |
| `sim-kalman-2d` | State estimation and sensor fusion | a ball rolls on a 3-D table with position-only measurements; the learner sees the velocity estimate emerge and the covariance ellipse shrink and rotate as correlations build. | `state-estimation-and-sensor-fusion/kalman-filter-multivariate` | Linear-filter bench |
| `sim-kalman-tuning` | State estimation and sensor fusion | a delivery robot changes speed and direction unpredictably while estimating its own position; the learner tunes Q and R with sliders against live NIS plots and estimation error, searching for the setting that is both accurate and consistent. | `state-estimation-and-sensor-fusion/tuning-noise-covariances` | Linear-filter bench |
| `sim-rts-smoother` | State estimation and sensor fusion | a drone's logged flight with a GNSS gap; the learner compares the filtered and smoothed tracks through the gap, with uncertainty tubes drawn in 3-D. | `state-estimation-and-sensor-fusion/kalman-smoothing` | Linear-filter bench |
| `sim-kalman-numerics` | State estimation and sensor fusion | a long-running filter in single precision; the learner switches between the simple, Joseph and square-root updates and watches the covariance ellipsoid degenerate or stay healthy. | `state-estimation-and-sensor-fusion/kalman-numerics` | Linear-filter bench |
| `sim-kalman-gating` | State estimation and sensor fusion | the learner injects outliers, dropouts and delays into a range sensor and toggles gating; rejected measurements flash red in the scene while the estimate holds or jumps. | `state-estimation-and-sensor-fusion/outliers-and-gating` | Linear-filter bench |
| `sim-ekf-landmarks` | State estimation and sensor fusion | a robot drives through a field of beacons with its pose ellipse drawn; the learner hides beacons, adds identical-looking ones and watches associations go right or wrong. *Single-landmark mode:* a robot measures range and bearing to one beacon; the learner sees the linearised ellipse and a sampled true posterior side by side, and makes the EKF fail by moving close to the beacon. | `state-estimation-and-sensor-fusion/extended-kalman-filter`, `state-estimation-and-sensor-fusion/ekf-localisation` | Ground-robot world |
| `sim-error-state-attitude` | State estimation and sensor fusion | a tumbling rigid body with an attitude estimate drawn as a second set of axes; the learner switches between a naive additive filter and an error-state filter and watches one lose orthogonality and the other stay valid. | `state-estimation-and-sensor-fusion/estimation-on-manifolds` | IMU and magnetometer bench |
| `sim-ukf-sigma-points` | State estimation and sensor fusion | sigma points are drawn as spheres pushed through a nonlinear map in 3-D; the learner compares the UKF, EKF and a Monte Carlo reference ellipsoid as nonlinearity increases. | `state-estimation-and-sensor-fusion/unscented-kalman-filter` | Linear-filter bench |
| `sim-gnss-ins-fusion` | State estimation and sensor fusion | a vehicle drives through a tunnel and an urban canyon with IMU, wheel odometry and GNSS at different rates and delays; the learner toggles sensors, delay compensation and coupling and watches error growth and recovery. *Inertial-only mode:* the vehicle drives a loop on its IMU alone; the learner sets accelerometer and gyro bias and initial tilt error and sees the position error curve bend away from the truth, quadratically for one and cubically for the other. | `state-estimation-and-sensor-fusion/strapdown-inertial-navigation`, `state-estimation-and-sensor-fusion/multi-sensor-fusion-architectures` | GNSS world |
| `sim-complementary-vs-ekf` | State estimation and sensor fusion | the same seeded flight is replayed through the learner's complementary filter and EKF side by side, with attitude error, consistency and per-tick compute time plotted. *Complementary mode:* a hand-held IMU rotated and shaken in 3-D; the learner slides the crossover frequency and sees drift at one extreme and acceleration-induced error at the other. | `state-estimation-and-sensor-fusion/complementary-filters`, `state-estimation-and-sensor-fusion/attitude-ekf-and-comparison` | IMU and magnetometer bench |
| `sim-attitude-observer` | State estimation and sensor fusion | a drone frame turns quickly about all three axes; the learner tunes observer gains and watches estimated axes track the true ones, with a magnetic disturbance that should only affect yaw. | `state-estimation-and-sensor-fusion/nonlinear-attitude-observers` | IMU and magnetometer bench |
| `sim-particle-filter-1d` | State estimation and sensor fusion | particles drawn as small spheres along a rail track; the learner moves a train with a noisy landmark sensor and watches the cloud spread, reweight and collapse. | `state-estimation-and-sensor-fusion/importance-sampling-and-sir` | Ground-robot world |
| `sim-particle-filter-map` | State estimation and sensor fusion | a robot in a 3-D office with a ray-cast range finder; particles start spread over every room, and the learner kidnaps the robot and tunes particle injection to see recovery. | `state-estimation-and-sensor-fusion/monte-carlo-localisation` | Ground-robot world |
| `sim-particle-resampling` | State estimation and sensor fusion | the learner makes the sensor very accurate and watches all weight fall on one particle; switching resampling scheme, threshold and roughening keeps diversity, shown by the cloud and an ESS plot. | `state-estimation-and-sensor-fusion/resampling-and-degeneracy` | Ground-robot world |
| `sim-fastslam` | State estimation and sensor fusion | a robot maps a field of landmarks; each particle's path and landmark ellipses are drawn faintly, and the learner sees wrong hypotheses die out as a loop closes. | `state-estimation-and-sensor-fusion/rao-blackwellised-filters` | Ground-robot world |
| `sim-batch-vs-filter` | State estimation and sensor fusion | the same robot run is estimated by an EKF and by a batch solver that the learner steps iteration by iteration; the batch trajectory straightens as the cost falls. | `state-estimation-and-sensor-fusion/estimation-as-optimisation` | Pose-graph editor |
| `sim-factor-graph-builder` | State estimation and sensor fusion | the learner adds pose, landmark and GNSS factors to a robot run in 3-D, with the factor graph drawn over the trajectory and the information matrix's sparsity pattern updating beside it. | `state-estimation-and-sensor-fusion/factor-graphs` | Pose-graph editor |
| `sim-pose-graph-slam` | State estimation and sensor fusion | a robot loops around a building; the learner adds a loop closure and steps the optimiser, watching drift spread around the loop until the trajectory closes. | `state-estimation-and-sensor-fusion/pose-graph-optimisation` | Pose-graph editor |
| `sim-sparse-solver-fill-in` | State estimation and sensor fusion | the learner reorders variables of a growing pose graph and sees fill-in and solve time change; a fixed-lag window slides along the 3-D trajectory with marginalised poses fading out. | `state-estimation-and-sensor-fusion/sparsity-and-incremental-smoothing` | Pose-graph editor |
| `sim-robust-loop-closure` | State estimation and sensor fusion | the learner injects false loop closures into a pose graph and watches the map fold; switching on robust costs and consistency checks keeps it straight, with rejected edges shown in red. | `state-estimation-and-sensor-fusion/robust-costs-and-outliers` | Pose-graph editor |
| `sim-visual-odometry` | State estimation and sensor fusion | a virtual camera rendered from the 3-D scene flies down a corridor; tracked features are drawn in the image and as triangulated points, and the learner sees drift and scale error grow as texture is removed. *Matching mode:* two views of the corridor with matches drawn as lines; the learner changes the match test, the inlier threshold and the number of samples, steps RANSAC one sample at a time and sees wrong matches turn red. | `state-estimation-and-sensor-fusion/feature-matching-and-ransac`, `state-estimation-and-sensor-fusion/visual-odometry` | Virtual camera |
| `sim-imu-preintegration` | State estimation and sensor fusion | between two camera keyframes the learner sees raw IMU samples accumulate into a relative-motion arrow and uncertainty ellipsoid, and changes bias to see the first-order correction against full reintegration. | `state-estimation-and-sensor-fusion/imu-preintegration` | IMU and magnetometer bench |
| `sim-vio-sliding-window` | State estimation and sensor fusion | a drone flies through a warehouse with a camera and IMU; the learner sets window size and injects extrinsic and time-offset errors, watching the estimated track and the sliding window of keyframes in 3-D. | `state-estimation-and-sensor-fusion/visual-inertial-odometry` | Virtual camera |
| `sim-loop-closure` | State estimation and sensor fusion | a robot revisits a courtyard; candidate loop closures are drawn between keyframes, and the learner tunes recognition and verification thresholds to admit true closures and reject look-alikes. | `state-estimation-and-sensor-fusion/slam-front-and-back-ends` | Pose-graph editor |
| `sim-occupancy-mapping` | State estimation and sensor fusion | a robot with a ray-cast LiDAR explores a building; the learner switches between point-cloud, voxel-occupancy and distance-field views and adjusts sensor-model parameters. *Traversability mode:* the robot and its LiDAR move out into an orchard with grass, mud, hoses and a worker, with class labels taken from the scene and noise added; the learner blends geometric and semantic costs and sees the planned route change, always leaving the worker a wide margin. | `state-estimation-and-sensor-fusion/mapping-representations`, `machine-learning-for-robots/traversability-and-semantic-maps` | Ground-robot world |
| `sim-slam-benchmark` | State estimation and sensor fusion | capstone; the learner's estimator runs on several seeded scenarios with injected sensor faults, and a leaderboard-style panel reports ATE, RPE, failures and compute time against pass criteria. | `state-estimation-and-sensor-fusion/evaluating-slam-systems` | Pose-graph editor |
| `sim-quadrotor-hover` | Aerial robotics: drones | a quadrotor in a 3-D room with each propeller's thrust drawn as an arrow; the learner drives the four motor speeds directly and discovers how hard open-loop hover is. | `aerial-robotics-drones/how-multirotors-fly` | Quadrotor bench |
| `sim-quadrotor-dynamics` | Aerial robotics: drones | the learner applies thrust and body torques with sliders and sees position, velocity, attitude and angular-rate plots beside the 3-D vehicle; integrator and step size can be changed to show numerical error. *Learned-residual mode:* the quadrotor carries a camera mount whose mass and drag are missing from the model; the learner fits a residual to logged flights in the policy trainer's worker and compares physics, black-box and residual rollouts. | `aerial-robotics-drones/multirotor-dynamics`, `machine-learning-for-robots/learning-dynamics-from-logs` | Quadrotor bench |
| `sim-motor-mixer` | Aerial robotics: drones | the learner chooses a frame layout and commands thrust and torques; per-motor bars and the 3-D response show the mixer at work, including what is lost when one motor saturates. | `aerial-robotics-drones/mixing-and-control-allocation` | Quadrotor bench |
| `sim-ground-effect` | Aerial robotics: drones | a quadrotor lands, flies fast and descends steeply with each aerodynamic effect toggleable; the learner sees the controller's effort and altitude error change near the ground and in descent. | `aerial-robotics-drones/aerodynamic-effects` | Quadrotor bench |
| `sim-prop-thrust-stand` | Aerial robotics: drones | a virtual thrust stand with a motor and swappable propellers; the learner sweeps throttle and sees thrust, torque, current and efficiency curves plotted live. | `aerial-robotics-drones/motors-and-propellers` | Standalone |
| `sim-esc-response` | Aerial robotics: drones | the learner steps the throttle on one motor and sees the speed response; increasing the time constant or command latency makes the hovering vehicle wobble. | `aerial-robotics-drones/escs-and-motor-response` | Quadrotor bench |
| `sim-esc-thrust-curve` | Aerial robotics: drones | four motors on pulse-width ESCs with hidden mismatched end points and one weak motor; the learner calibrates end points, measures thrust curves and sees the hover attitude bias disappear. | `aerial-robotics-drones/esc-and-thrust-calibration` | Standalone |
| `sim-battery-endurance` | Aerial robotics: drones | a mission flown with a battery model; the learner changes camera mass, wind and battery and watches voltage sag, thrust headroom and remaining time, with the low-battery threshold marked. | `aerial-robotics-drones/batteries-and-endurance` | Drone mission world |
| `sim-flight-stack-dataflow` | Aerial robotics: drones | a quadrotor flies while the flight-stack data flow is drawn as a live graph beside it; the learner clicks a module to see its inputs, outputs and rate, and can stall one to see the effect. | `aerial-robotics-drones/flight-controller-architecture` | Quadrotor bench |
| `sim-onboard-ekf` | Aerial robotics: drones | a quadrotor flies with its estimated pose drawn as a ghost; the learner degrades the barometer, magnetometer or GNSS and sees innovation plots and health flags respond. | `aerial-robotics-drones/onboard-state-estimation` | Quadrotor bench |
| `sim-flight-modes` | Aerial robotics: drones | the learner flies the quadrotor with an on-screen or gamepad stick in each mode and sees which loops are active and how setpoints change. | `aerial-robotics-drones/flight-modes-and-commands` | Quadrotor bench |
| `sim-loop-latency` | Aerial robotics: drones | the learner lowers loop rates and adds latency and jitter to a hovering quadrotor and watches it go from crisp to oscillating, with a latency budget chart and the open-loop frequency response showing the phase margin shrink. *Slow-policy mode:* velocity setpoints come from a slow policy that holds position and visits fixed waypoints; the learner sets policy rate and inference delay and toggles interpolation and delay compensation. | `aerial-robotics-drones/loop-rates-and-latency`, `machine-learning-for-robots/policy-rates-and-latency` | Quadrotor bench |
| `sim-vibration-notch` | Aerial robotics: drones | an unbalanced propeller shakes the frame; the learner reads the gyro spectrogram, places a notch filter and sees the noise and the control loop's motor output calm down. | `aerial-robotics-drones/sensor-filtering-and-vibration` | Quadrotor bench |
| `sim-quadrotor-attitude-pid` | Aerial robotics: drones | the learner tunes roll, pitch and yaw rate gains and then attitude gains on the free-flying quadrotor, with step responses overlaid against the pass criteria (settles within 0.5 s, overshoot under 10 %). *Rate mode:* the quadrotor is held on a virtual gimbal that frees one axis; the learner writes or tunes the rate PID and sees the step response, overshoot and settling time against pass criteria. | `aerial-robotics-drones/pid-for-flight`, `aerial-robotics-drones/tuning-rate-and-attitude` | Quadrotor bench |
| `sim-cascaded-pid` | Aerial robotics: drones | the full cascade is drawn as a block diagram beside the 3-D vehicle; the learner enables loops one at a time from the inside out and sees what each adds. | `aerial-robotics-drones/cascaded-control-loops` | Quadrotor bench |
| `sim-position-hold` | Aerial robotics: drones | the quadrotor holds position and flies between waypoints in a courtyard; the learner tunes position and velocity gains and limits and sees tracking error and tilt plotted. | `aerial-robotics-drones/position-and-velocity-control` | Quadrotor bench |
| `sim-geometric-control` | Aerial robotics: drones | the same large-angle flip and figure-eight are flown by cascaded PID, LQR and a geometric controller; the learner compares tracking error and behaviour at large angles. | `aerial-robotics-drones/geometric-and-model-based-control` | Quadrotor bench |
| `sim-wind-gust-rejection` | Aerial robotics: drones | the learner sets wind speed, gust profile and turbulence around a building; the vehicle's position error and motor headroom are plotted while they tune disturbance rejection. | `aerial-robotics-drones/disturbance-and-wind-rejection` | Quadrotor bench |
| `sim-min-snap-trajectory` | Aerial robotics: drones | the learner places waypoints in 3-D, adjusts segment times and watches the trajectory, its velocity and acceleration profiles, and the quadrotor flying it with feasibility warnings. | `aerial-robotics-drones/multirotor-trajectories` | Drone mission world |
| `sim-waypoint-mission` | Aerial robotics: drones | the learner designs a mapping survey over a field and an inspection loop around a tower; validation flags waypoints too close to terrain and the vehicle flies the result. | `aerial-robotics-drones/waypoint-missions` | Drone mission world |
| `sim-obstacle-stop` | Aerial robotics: drones | a quadrotor with a simulated depth camera flies toward walls, poles and a moving pedestrian; the learner sets margins and speed limits and checks it always stops in time. | `aerial-robotics-drones/obstacle-awareness` | Drone mission world |
| `sim-preflight-checklist` | Aerial robotics: drones | a drone on a launch pad with hidden faults (a cracked propeller, a stale compass calibration, a weak battery, poor GNSS); the learner works through the checklist in the 3-D scene and must find every fault before arming. | `aerial-robotics-drones/pre-flight-checks` | Standalone |
| `sim-failsafe-link-loss` | Aerial robotics: drones | the learner flies a mission and picks link loss, low battery and GNSS loss from the fault menu in any order; the failsafe state machine is drawn live and the vehicle's response is checked against expected behaviour. | `aerial-robotics-drones/failsafes` | Drone mission world |
| `sim-geofence-rth` | Aerial robotics: drones | the learner draws a geofence over a park with a no-fly zone, flies toward the edge in wind with GNSS noise, and tunes margins so breaches trigger a return that clears obstacles. | `aerial-robotics-drones/geofencing-and-return-to-home` | Drone mission world |
| `sim-motor-loss` | Aerial robotics: drones | the learner fails a motor on a hexacopter and on a quadrotor mid-flight and compares detection time, reallocation and where each vehicle comes down. | `aerial-robotics-drones/motor-failure-and-degraded-flight` | Quadrotor bench |
| `sim-airspace-map` | Aerial robotics: drones | a 3-D map of a town with an airport zone, a hospital helipad, a crowd event and a quiet field; the learner plans a flight and the sim checks it against a configurable example rule set. | `aerial-robotics-drones/airspace-rules` | Drone mission world |
| `sim-test-envelope` | Aerial robotics: drones | the learner writes test cards for a new controller, and the sim flies them in order inside a netted test area, aborting automatically when a criterion trips. | `aerial-robotics-drones/safe-testing-practice` | Drone mission world |
| `sim-sitl-quadrotor` | Aerial robotics: drones | the learner's controller code runs unchanged against the in-browser quadrotor in a set of seeded scenarios, with a regression table of passes and failures. | `aerial-robotics-drones/simulation-for-drones` | Drone mission world |
| `sim-hil-latency` | Aerial robotics: drones | a virtual HIL bench where the learner adds the interface latency and jitter of a real link and sees which controller tunings that passed in pure simulation now fail. | `aerial-robotics-drones/hardware-in-the-loop` | Drone mission world |
| `sim-flight-log-replay` | Aerial robotics: drones | the learner opens recorded flight logs with hidden problems (a bad tune, a loose motor, a magnetometer disturbance, a sagging battery), replays them beside the 3-D vehicle and diagnoses each. | `aerial-robotics-drones/flight-log-analysis` | Drone mission world |
| `sim-capstone-mission` | Aerial robotics: drones | an uncalibrated quadrotor and a bridge-inspection task; the learner must pass hidden acceptance tests for calibration, tracking, gust rejection and failsafe behaviour before the mission counts. | `aerial-robotics-drones/capstone-tune-and-fly` | Drone mission world |
| `sim-hazard-scenario-tour` | Safety-critical autonomy | a warehouse with an autonomous forklift, people and racking; the learner replays short incidents (a sensor blind spot, a software timeout, a confused handover) and tags each as failure, interaction or human-factors problem. | `safety-critical-autonomy/safety-and-autonomy` | Evidence viewer |
| `sim-stpa-control-loop` | Safety-critical autonomy | the forklift's control structure is drawn above the 3-D warehouse; the learner selects a control action and context and sees each unsafe variant played out, then writes the constraint that prevents it. | `safety-critical-autonomy/hazard-analysis` | Evidence viewer |
| `sim-fault-tree` | Safety-critical autonomy | a delivery drone's subsystems are highlighted in 3-D as the learner builds a fault tree for "uncontrolled descent"; toggling basic events shows which combinations reach the top event. | `safety-critical-autonomy/fmea-and-fault-trees` | Evidence viewer |
| `sim-risk-matrix` | Safety-critical autonomy | hazards from the warehouse scenario sit on a risk matrix beside the 3-D scene; applying a mitigation (speed limit, light curtain, zone separation) moves the hazard and changes the replayed scenario. | `safety-critical-autonomy/risk-and-safety-requirements` | Evidence viewer |
| `sim-simplex-switch` | Safety-critical autonomy | a mobile robot driven by a complex (learned) controller with a simple safe controller and a switching rule; the learner injects controller faults and sees when and how smoothly the switch happens. *Takeover mode:* a person takes the safe controller's place; the learner lets a cloned policy drive down an empty warehouse aisle, takes over when it drifts, retrains on the corrections in the policy trainer's worker and sees the time between takeovers grow. | `safety-critical-autonomy/safety-architectures`, `machine-learning-for-robots/distribution-shift-and-corrections` | Ground-robot world |
| `sim-safety-case-evidence` | Safety-critical autonomy | a delivery robot's safety case is shown as a tree beside its 3-D test runs; selecting a claim replays the test runs that support it, and removing evidence marks the branches it leaves unsupported. | `safety-critical-autonomy/safety-cases` | Evidence viewer |
| `sim-runtime-monitor` | Safety-critical autonomy | a robot arm works beside a person; the learner writes monitor rules for speed, separation distance and response time and sees violations flagged on the timeline and in the 3-D scene. *Learned-policy mode:* the arm brings objects to a fixed hand-over point with a learned policy and stops there; the learner sets familiarity, consistency and progress monitors, injects ordinary failures and compares caught failures with needless stops. | `safety-critical-autonomy/runtime-monitors`, `machine-learning-for-robots/deploying-behind-a-monitor` | Robot arm |
| `sim-safety-filter` | Safety-critical autonomy | a learned controller drives a mobile robot through a crowd; the learner switches on a barrier-function filter, adjusts its margin and sees overridden commands highlighted and minimum separation plotted. *Exploration mode:* the crowd is removed and the robot learns to dock among empty racks, trained by the policy trainer's worker; the learner sets exploration noise, a cost limit and the filter margin and compares learning speed, collisions and overridden commands. | `safety-critical-autonomy/safety-filters`, `machine-learning-for-robots/learning-on-real-hardware` | Ground-robot world |
| `sim-imu-fault-detection` | Safety-critical autonomy | a drone with dual IMUs; the learner injects stuck, bias-jump and noise faults into one IMU and tunes the detector so it isolates the bad unit and switches before the attitude estimate is corrupted. | `safety-critical-autonomy/fault-detection-and-fallback` | Quadrotor bench |
| `sim-minimal-risk-manoeuvre` | Safety-critical autonomy | an agricultural vehicle loses sensors one by one in a field near a road; the learner designs the mode table and checks the vehicle reaches a minimal-risk condition in every fault combination. | `safety-critical-autonomy/graceful-degradation` | Ground-robot world |
| `sim-vv-requirements-trace` | Safety-critical autonomy | a pedestrian-detection component on a delivery robot; the learner links requirements to scenario tests and sees untested requirements light up as gaps in the 3-D test campaign. | `safety-critical-autonomy/vv-fundamentals` | Evidence viewer |
| `sim-odd-coverage` | Safety-critical autonomy | a test campaign for a field robot is shown as a 3-D grid of weather, light and terrain cells; the learner schedules more runs and sees coverage fill in, then drives outside the ODD and watches the runtime ODD monitor trigger. | `safety-critical-autonomy/operational-design-domain` | Ground-robot world |
| `sim-perception-degradation-sweep` | Safety-critical autonomy | a simulated camera detector on a delivery robot is swept across fog, glare, night and distance; the learner reads sliced recall surfaces and finds where the system-level stopping requirement fails. *Rendered-training mode:* the detector was trained only on rendered images; the learner chooses among variants with more varied rendering or a few real images, shown through recorded detections, and sees which conditions improve. | `safety-critical-autonomy/testing-ml-perception`, `machine-learning-for-robots/crossing-the-visual-gap` | Degraded perception |
| `sim-ood-detector` | Safety-critical autonomy | the robot meets objects and scenes outside its training set; the learner sets the OOD threshold and fallback, and sees hand-offs to the safe controller in the scene and on a live ROC curve. | `safety-critical-autonomy/uncertainty-and-ood-detection` | Degraded perception |
| `sim-nn-reachability` | Safety-critical autonomy | a small neural controller steers a robot; the learner draws an initial-state region and sees the verifier's bounded reachable set over time, compared with sampled trajectories, and finds where the bound is too loose to prove safety. | `safety-critical-autonomy/formal-verification-of-networks` | Ground-robot world |
| `sim-sensor-degradation-sweep` | Safety-critical autonomy | the learner sweeps rain, fog, lens dirt and calibration error over a robot's camera and LiDAR and watches detection and localisation performance surfaces, then picks the operating limits. | `safety-critical-autonomy/distribution-shift-and-corruption` | Degraded perception |
| `sim-adversarial-robustness-eval` | Safety-critical autonomy | a toy classifier of invented floor symbols, resembling no real road or safety sign, is evaluated inside the 3-D scene by the sim's built-in evaluator at growing perturbation budgets; the learner reads the robustness curve and compares defended and undefended models. | `safety-critical-autonomy/adversarial-robustness-evaluation` | Degraded perception |
| `sim-randomized-smoothing` | Safety-critical autonomy | the learner sets the smoothing noise on the toy classifier and sees certified radii, clean accuracy and certified accuracy trade off, alongside a system-level plausibility check that catches what the model misses. | `safety-critical-autonomy/certified-and-empirical-defences` | Degraded perception |
| `sim-sensor-cross-check` | Safety-critical autonomy | a robot fuses camera, LiDAR and wheel odometry; the learner picks a phantom object in one sensor and a frozen frame in another from the fault menu and tunes the cross-checks that reject them. | `safety-critical-autonomy/sensor-redundancy-and-cross-checks` | Degraded perception |
| `sim-threat-model-map` | Safety-critical autonomy | an inspection drone, its ground station and cloud service are shown with data flows and trust boundaries in 3-D; the learner marks threats and places mitigations and sees residual-risk shading update. | `safety-critical-autonomy/threat-modelling-robots` | Evidence viewer |
| `sim-secure-boot-chain` | Safety-critical autonomy | a robot's boot stages are drawn as a chain beside the robot; the learner introduces a corrupted image or an old signed version and sees the chain refuse it and fall back to the recovery partition. | `safety-critical-autonomy/secure-boot-and-firmware` | Evidence viewer |
| `sim-secure-link` | Safety-critical autonomy | a drone and its ground station exchange commands drawn as packets; the learner enables authentication and replay protection, injects corrupted and replayed frames from the sim's fault menu, and sees them rejected and logged. | `safety-critical-autonomy/link-security` | Operator and link console |
| `sim-tamper-detection` | Safety-critical autonomy | a delivery robot returns from a shift with an opened panel, a changed speed limit and a knocked camera; the learner configures integrity checks until every preset event is caught and the robot refuses to start its next mission. | `safety-critical-autonomy/tamper-detection` | Evidence viewer |
| `sim-gnss-spoof-detection` | Safety-critical autonomy | a survey drone flies a mission while one of the sim's fixed fault presets causes a GNSS signal loss or a false position; the learner builds detectors on receiver metrics and inertial consistency, reads their false-alarm rate and detection delay on the presets, and checks that the drone detects the fault, switches to inertial and visual navigation and returns safely. | `safety-critical-autonomy/gnss-interference-detection` | GNSS world |
| `sim-intrusion-monitor` | Safety-critical autonomy | a small fleet of warehouse robots streams telemetry to a monitoring console; the learner investigates injected anomalies (an unauthorised parameter change, a burst of rejected commands) and runs the response playbook. | `safety-critical-autonomy/security-monitoring-and-response` | Evidence viewer |
| `sim-assurance-lifecycle` | Safety-critical autonomy | a robot product moves through lifecycle stages in a 3-D "factory floor" view; the learner attaches artefacts at each gate and sees which gates block for missing evidence. | `safety-critical-autonomy/assurance-frameworks` | Evidence viewer |
| `sim-scenario-falsification` | Safety-critical autonomy | a mobile robot crossing a corridor with people; the learner sets scenario parameter ranges and runs random and falsification searches, watching the worst cases replay in 3-D. | `safety-critical-autonomy/simulation-based-testing` | Ground-robot world |
| `sim-test-range-plan` | Safety-critical autonomy | a 3-D test site with zones, observers and a road-crossing course for a delivery robot; the learner lays out exclusion zones and stages, then runs the plan and sees where safety rules would be broken. | `safety-critical-autonomy/range-and-field-testing` | Ground-robot world |
| `sim-rare-event-estimation` | Safety-critical autonomy | thousands of seeded robot runs are sampled plainly and with importance sampling toward risky scenarios; the learner watches both estimates and their confidence intervals converge. *Few-trials mode:* robots with hidden success rates are run a few times each; the learner sets the number of trials, repeats the experiment hundreds of times and sees how often the interval covers the truth and, with two robots, how often the worse one wins. | `safety-critical-autonomy/statistical-evidence`, `machine-learning-for-robots/success-rate-intervals`, `machine-learning-for-robots/comparing-two-policies` | Ground-robot world |
| `sim-supervisory-control` | Safety-critical autonomy | the learner supervises three inspection drones from a ground-station view; automation level, alert design and takeover requests can be changed, and missed or late interventions are measured. | `safety-critical-autonomy/human-machine-teaming` | Operator and link console |
| `sim-human-control-loop` | Safety-critical autonomy | a search-and-rescue robot works in a collapsed building with a remote operator; the learner varies link latency, autonomy bounds and display information and sees when the operator's ability to predict and stop the robot breaks down. | `safety-critical-autonomy/meaningful-human-control` | Operator and link console |
| `sim-incident-replay` | Safety-critical autonomy | the learner replays recorded incidents from civilian robots (a delivery robot blocking a wheelchair user, a camera drone over gardens) with their decision logs, and records the ethical issues and the design changes that address them. | `safety-critical-autonomy/ethics-of-autonomous-systems` | Evidence viewer |
| `sim-accountability-log-replay` | Safety-critical autonomy | a recorded mission of a civilian autonomous inspection robot is replayed with its decision log; the learner checks that every autonomous action has a traceable record, a responsible operator and an abort point, the kind of evidence any review depends on. | `safety-critical-autonomy/international-humanitarian-law` | Evidence viewer |
| `sim-release-review` | Safety-critical autonomy | before publishing a civilian drone project, the learner walks its 3-D bill of materials, software modules, models and datasets and marks which items need a classification check by a compliance team. | `safety-critical-autonomy/export-controls-and-responsible-release` | Evidence viewer |
| `sim-capstone-assurance` | Safety-critical autonomy | a hospital delivery robot with learned perception; the learner adds monitors, safety filters, fault detectors and security controls, runs the hidden test campaign, and links every claim in their case to passing evidence. | `safety-critical-autonomy/capstone-assurance-case` | Evidence viewer |
| `sim-grasp-bench` | Machine learning for robots | the shared table scene with a cluttered bin, a peg and a socket. *Camera mode:* the learner places a fixed and a wrist camera and compares how well each view locates an object through a pick. *Grasp mode:* candidate grasps are coloured by score; the learner changes friction, gripper width and depth noise, filters by collision and reach, and executes the choice. *Contact mode:* a plug goes into a socket the gripper hides; the learner enables vision, force and touch in turn and sees jams, slips and clean insertions. | `machine-learning-for-robots/visual-representations-for-control`, `machine-learning-for-robots/grasp-detection`, `machine-learning-for-robots/force-and-tactile-sensing` | Robot arm |
| `sim-imitation-table` | Machine learning for robots | the shared table scene with cups, a rack and a box to push. *Demonstrate mode:* the learner teleoperates the arm under speed and force limits, with a coverage map and an episode checker. *Policy mode:* a policy is cloned from those demonstrations, or loaded as shipped weights; the learner changes data, chunk settings or policy class (a two-strategy preset) and compares action loss with success. *Remote-policy mode:* action chunks arrive from a simulated policy server; the learner sets inference time, jitter, chunk length and overlap and sees the arm stall, jerk or run smoothly. | `machine-learning-for-robots/collecting-demonstrations-safely`, `machine-learning-for-robots/behaviour-cloning-on-robots`, `machine-learning-for-robots/action-chunking`, `machine-learning-for-robots/expressive-policy-classes`, `machine-learning-for-robots/adapting-a-vla-to-a-robot` | Robot arm |
| `sim-tabletop-arm` | Machine learning for robots | the shared table scene as a whole household task. *Baseline mode:* a scripted pick and a small learned one sort objects into bins while the learner adds clutter, new shapes and moved bins. *Instruction mode:* recorded, scripted rollouts follow a fixed set of instructions; a multi-step preset adds candidate plans that the learner checks for feasibility and success. *Trial-bench mode:* the learner schedules and scores two policies while lighting and gripper friction drift unseen. *Capstone mode:* the learner demonstrates, trains, corrects and wraps a policy that a hidden set of seeded trials then scores. | `machine-learning-for-robots/when-a-robot-should-learn`, `machine-learning-for-robots/inside-a-vla`, `machine-learning-for-robots/language-and-long-tasks`, `machine-learning-for-robots/designing-real-robot-trials`, `machine-learning-for-robots/capstone-learned-skill` | Robot arm |
| `sim-policy-trainer` | Machine learning for robots | a small policy learns cart-pole balance or arm reaching in the browser with live reward curves; the learner edits observations, control rate, termination and resets. *Hidden-state mode:* velocities are removed and the learner adds stacked frames, a memory or an estimator. *Fixed-dataset mode:* plain, filtered and advantage-weighted cloning on a mixed-quality dataset. *Reward-editor mode:* the learner composes reward terms and spots policies that score well while failing. *Parallel mode:* a grid of cart-poles trades copies against rollout length. *Planning mode:* cart-pole is balanced by planning through a learned model. *Offline-evaluation mode:* policies are ranked by action error, importance sampling and true rollouts. | `machine-learning-for-robots/partial-observability-on-robots`, `machine-learning-for-robots/learning-from-mixed-quality-data`, `machine-learning-for-robots/posing-a-control-task`, `machine-learning-for-robots/reward-design-and-its-failures`, `machine-learning-for-robots/training-in-parallel-simulation`, `machine-learning-for-robots/planning-with-learned-models`, `machine-learning-for-robots/offline-evaluation-and-its-limits` | Policy trainer |
| `sim-reality-gap` | Machine learning for robots | two copies of an arm sliding a parcel, one the simulator and one a "real" twin with hidden friction, mass, delay and sensor offset; the learner replays the same commands on both and attributes the gap to its sources. *Identification mode:* the learner designs a motion, fits the simulator to the twin's log and sees which parameters stay uncertain. *Randomisation mode:* policies trained at chosen ranges run on both copies. *Adaptation mode:* parcel mass and floor friction change mid-run, and a fixed policy is compared with one that estimates the change from its history. | `machine-learning-for-robots/measuring-the-reality-gap`, `machine-learning-for-robots/identifying-the-simulator`, `machine-learning-for-robots/domain-randomisation-in-practice`, `machine-learning-for-robots/privileged-training-and-adaptation` | Robot arm |

<!-- prettier-ignore-end -->
