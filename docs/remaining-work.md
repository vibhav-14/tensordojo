# Everything left to build, by name

<!-- prettier-ignore-start -->

**Counted on 2026-12-26** from the syllabi and what is on `main`. Who does what, and in which order, is in [`maintainer-queue.md`](maintainer-queue.md) and [`collab-next.md`](collab-next.md).

## The totals

| | Done | Left | Maintainer | Collaborator |
|---|---|---|---|---|
| Lessons | 177 | **524** | 307 | 217 |
| Practice problems | 82 | **419** | 196 | 223 |
| Labs | 12 (4 more in PR #38) | **50** | 14 | 36 |
| System design simulators | 0 | **7** | 0 | 7 |
| Shared 3-D robotics scenes | 0 (3 trial simulations on a branch) | **14**, plus 5 small ones | all | 0 |
| Roadmaps | 1 | **7** | 4 | 3 |
| App work | see below | **7 jobs**, plus launch | all | 0 |

## App work (maintainer)

1. **Judge security:** time limits and isolation (PR #39), then its follow-ups. No rated contest runs before this.
2. **Four maths labs** (PR #38): vectors, eigenvectors, SVD and Bayes. Built; review fixes left.
3. **Library page** with book and paper readings (PR #28). Built; review fixes left.
4. **Locked contest editor** (PR #27). Built; review fixes and browser tests left.
5. **3-D simulation engine:** needs a PR and a review, then the simulation file format, the lesson embed and learner code in Python.
6. **The Tensor redesign,** in 5 parts: colours, header and home page; Problems page; course, lesson and roadmap pages; the solving page; labs, contests, profile and sign-in.
7. **Contests:** similarity-check fixes, editor replay and the review queue, flags and appeals, ratings, virtual contests, editorials, the practice archive. Proctoring is undecided.

**Launch, only when the owner says to start:** password reset, email verification, sandbox hardening, production database, deployment, domain, licence, contributor and security documents, a secret scan of the history.

**Later ideas, not specified yet and not counted:** SQL and GPU problem tracks, assessments, GitHub sync.

## Lessons

### Maintainer

#### Inference Engineering: 45 left

- **2. Running a first model** (4): Choosing, downloading and loading an open model; Generating and streaming tokens; GPU telemetry during inference; A first HTTP model server
- **3. Inside generation** (5): Tracing the forward pass; A generation loop with no shortcuts; Prefill and decode phases; The key-value cache; KV-cache memory arithmetic
- **4. Measuring and profiling** (6): Latency and throughput metrics; SLOs, goodput and percentiles; Benchmarking an inference server; Roofline analysis: which limit binds; Profiling GPU workloads; Capacity planning for inference
- **5. Making one request cheaper** (5): Number formats for inference; Weight quantisation methods; Activation and KV-cache quantisation; Graph compilation and kernel fusion; Capturing and replaying GPU graphs
- **6. Kernels** (4): The GPU programming model; Writing kernels in a block-level language; Streaming softmax and attention in tiles; Fused, IO-aware attention kernels
- **7. Decoding acceleration** (2): Guess, then verify: speculative decoding; Extra heads, feature-level drafting and multi-token prediction
- **8. Serving many requests at once** (4): From static to continuous batching; Paged KV-cache memory; Scheduling, preemption and chunked prefill; Prefix caching
- **9. Multi-GPU and distributed inference** (5): Collective communication; Splitting each layer across GPUs; Pipeline and context parallelism; Serving mixture-of-experts models; Disaggregating prefill and decode
- **10. Serving runtimes** (3): Inside open serving engines; Hardware-specific runtimes; Edge, CPU and on-device inference
- **11. Production inference** (5): Autoscaling and cold starts; Routing requests across model replicas; Serving many adapters on one base model; Serving long-context and multimodal models; Reliability and cost of inference services
- **12. Capstone** (2): Building a minimal serving engine; An inference research project

#### Production AI Systems: 46 left

- **2. Serving and scaling model-backed services** (5): Architecture of an LLM-backed service; Self-hosting models versus hosted APIs; Model gateways and routing; Streaming and perceived latency; Rate limits, quotas and multi-provider failover
- **3. Retrieval and RAG** (9): Representing text as search vectors; Document processing and chunking; Approximate nearest-neighbour indexes; Shrinking vector indexes; Vector databases and storage choices; Hybrid search and reranking; Designing a RAG pipeline; Evaluating retrieval and RAG; Advanced retrieval patterns
- **4. Agents and tool use** (7): Tool calling; Agents as observe-decide-act loops; Standard tool and context protocols; Memory for agents; Planning and verifiable plans; Multi-agent systems; Agent harnesses and sandboxes
- **5. Evaluation and monitoring** (6): An evaluation strategy for AI products; Building evaluation datasets; Model-graded evaluation; Online evaluation and experiments; Observability for LLM applications; Drift, regressions and model updates
- **6. Cost and latency engineering** (4): Token economics; Caching for LLM applications; Latency engineering for AI applications; Batch and offline inference
- **7. Reliability and failure modes** (4): How AI systems fail; Guardrails and output validation; Fallbacks and graceful degradation; Testing AI systems
- **8. Data pipelines and feedback loops** (4): Data pipelines for AI systems; Feedback loops and data flywheels; Synthetic data; Fine-tuning in a production system
- **9. Safety, privacy and governance** (5): Prompt injection and AI security; Red-teaming AI systems; Privacy and sensitive data; Governance, documentation and regulation; Fairness and responsible deployment
- **10. Delivering AI with customers** (2): Scoping AI projects with customers; Deploying in customer environments

#### ML Engineering and MLOps: 18 left

- **1. Engineering foundations** (4): What MLOps is and why it exists; Version control for ML projects; Structuring an ML codebase; Testing ML code
- **2. Data, pipelines and experiments** (4): Versioning data and models; Reproducible ML pipelines; Experiment tracking and model registries; Data validation and ingestion components
- **3. Packaging and delivery** (4): Containers for ML; Serving a model through a web API; Automated checks on every change; Continuous delivery to the cloud
- **4. Orchestration and operations** (5): Container orchestration fundamentals; Deploying models on an orchestrator; Metrics collection and dashboards; Model monitoring and retraining; Feature stores and data platforms
- **5. Capstone** (1): Capstone: an end-to-end ML service

#### Robotics Foundations: 25 left

- **2. Kinematics** (4): Forward kinematics; Inverse kinematics; Velocity kinematics and singularities; Mobile robot kinematics
- **3. Actuation, dynamics and control** (5): Motors, gears and drives; Robot dynamics; Feedback control and PID; State-space models and LQR; Model predictive control
- **4. Perception and state estimation** (5): Robot sensors and their noise; Camera models and calibration; Bayes filters and the Kalman filter; Particle filters; Mapping and simultaneous localisation and mapping
- **5. Motion planning** (4): Configuration space and collision checking; Planning with graph search; Sampling-based planning; Trajectory generation
- **6. Robot learning** (4): Learning from demonstrations; Reinforcement learning and sim-to-real transfer; Vision-language-action models; Simulators and robot datasets
- **7. Building a robot** (3): Robot software and middleware; Safety for physical robots; Building and programming a robot arm

#### Sensors and Calibration: 33 left

- **1. Sensor models and noise** (6): What calibration is and why it matters; Measurement models: bias, scale, misalignment and noise; Characterising noise with the Allan variance; Signals, spectra and frequency response; Quantisation, saturation and sampling; Estimating calibration parameters
- **2. Inertial and magnetic sensors** (6): What an accelerometer measures; Six-position accelerometer calibration; Gyroscope bias and scale; Temperature dependence and long-term drift; Magnetometer hard- and soft-iron calibration; Heading from a magnetometer in practice
- **3. Altitude and global position** (4): Barometric altitude; How GNSS positioning works; GNSS error sources and fix quality; Lever arms and antenna offsets
- **4. Cameras** (6): The pinhole model and camera intrinsics; Lens distortion models; Checkerboard calibration; Collecting good calibration data; Stereo calibration and rectification; Multi-camera rigs
- **5. Extrinsic and kinematic calibration** (6): The extrinsic calibration problem; Camera-LiDAR extrinsics; Camera-IMU extrinsics; Hand-eye calibration; Robot kinematic calibration; Calibrating wheel odometry
- **6. Time and validation** (5): Clocks and timestamps; Synchronising clocks; Estimating time offsets from data; Validating a calibration; Calibration over a robot's life, and a capstone

#### State Estimation and Sensor Fusion: 37 left

- **1. Probabilistic state estimation** (5): The state estimation problem; The Bayes filter; Probabilistic motion and measurement models; Gaussian beliefs and how they propagate; Evaluating an estimator
- **2. Kalman filters** (6): The Kalman filter in one dimension; The multivariate Kalman filter; Tuning process and measurement noise; Smoothing with the Rauch-Tung-Striebel smoother; Numerical robustness: Joseph form, square-root and information filters; Outliers, gating and missing data
- **3. Nonlinear filters and fusion architectures** (7): The extended Kalman filter; EKF localisation against landmarks; Estimating rotations and poses; The unscented Kalman filter; Strapdown inertial navigation; Fusing many sensors; Fusing estimates that share information
- **4. Attitude estimation** (3): Complementary filters; Nonlinear attitude observers; The attitude EKF, and choosing a filter
- **5. Particle filters** (4): Importance sampling and the bootstrap filter; Monte Carlo localisation; Resampling and sample degeneracy; Rao-Blackwellised particle filters
- **6. Factor graphs and smoothing** (5): Estimation as optimisation; Factor graphs; Pose-graph optimisation; Sparsity, ordering and incremental smoothing; Robust costs and bad loop closures
- **7. Visual-inertial odometry and SLAM** (7): Feature matching and RANSAC; Visual odometry; IMU preintegration; Visual-inertial odometry; SLAM: front end and back end; Map representations; Evaluating SLAM and VIO, and a capstone

#### Aerial Robotics: Drones: 32 left

- **1. Multirotor fundamentals** (4): How a multirotor flies; Rigid-body dynamics of a multirotor; Mixing and control allocation; Aerodynamic effects beyond hover
- **2. Propulsion and power** (4): Motors and propellers; ESCs and motor response; ESC and motor thrust-curve calibration; Batteries, power and endurance
- **3. The flight controller** (5): Flight-controller architecture; Onboard state estimation; Flight modes and commands; Loop rates, latency and scheduling; Sensor filtering and vibration
- **4. Flight control and tuning** (6): PID control for rate loops; Cascaded control loops; Tuning rate and attitude loops; Position and velocity control; Geometric and model-based control; Disturbance and wind rejection
- **5. Trajectories and missions** (3): Trajectories for multirotors; Waypoint missions; Obstacle awareness and collision avoidance
- **6. Safe operations** (6): Pre-flight checks; Failsafes; Geofencing and return-to-home; Motor failure and degraded flight; Airspace rules and responsible operation; Safe testing practice
- **7. Simulation, testing and flight logs** (4): Simulation and software-in-the-loop; Hardware-in-the-loop testing; Flight-log analysis; Capstone: tune, test and fly a mission

#### Machine Learning for Robots: 36 left

- **1. The robot learning problem** (4): When a robot should learn; Partial observability and observation design; Action representations; Policy rates, latency and the loops underneath
- **2. Perception for manipulation and navigation** (5): Visual representations for control; Object pose estimation; Grasp detection; Traversability and semantic maps for navigation; Force and tactile sensing
- **3. Imitation learning** (6): Collecting demonstrations safely; Behaviour cloning on robots; Distribution shift and human corrections; Action chunking; Policies for multimodal demonstrations; Learning from mixed-quality data
- **4. Reinforcement learning and learned dynamics** (6): Posing a control task for reinforcement learning; Reward design and its failure modes; Training at scale in parallel simulation; Learning on real hardware safely; Learning dynamics from logs; Planning with learned models
- **5. Sim-to-real transfer** (5): Measuring the reality gap; Identifying simulator parameters; Domain randomisation in practice; Privileged training and online adaptation; Crossing the visual gap
- **6. Vision-language-action models** (4): Inside a vision-language-action model; Cross-embodiment datasets; Adapting a VLA to a new robot; Language, planning and long tasks
- **7. Evaluating and deploying robot policies** (6): Offline evaluation and its limits; Designing real-robot trials; Honest success rates from few trials; Comparing two policies; Deploying a learned policy behind a runtime monitor; Capstone: a learned skill, from data to deployment

#### Safety-Critical and Defence-Relevant Autonomy: 35 left

- **1. System safety engineering** (6): Why autonomy changes safety engineering; Hazard analysis, including STPA; FMEA and fault-tree analysis; Risk assessment and safety requirements; Safety architectures; Safety cases
- **2. Runtime assurance** (4): Runtime monitors; Safety envelopes and safety filters; Sensor fault detection and fallback; Graceful degradation and minimal-risk conditions
- **3. Verification and validation of ML components** (5): Verification and validation fundamentals; Operational design domains and data coverage; Testing learned perception; Uncertainty and out-of-distribution detection; Formal verification of neural networks
- **4. Robustness and adversarial defence** (4): Distribution shift and sensor degradation; Evaluating adversarial robustness; Certified and empirical defences; Sensor redundancy and plausibility checks
- **5. Security of robotic systems** (6): Threat modelling for robots; Secure boot and firmware integrity; Securing command and telemetry links; Tamper detection and physical security; Detecting GNSS spoofing and jamming; Security monitoring and incident response
- **6. Assurance frameworks and testing** (4): Assurance and certification frameworks; Simulation-based testing and falsification; Range and field testing; Statistical evidence for rare failures
- **7. Humans, ethics and law** (6): Human-machine teaming; Meaningful human control; Ethics of autonomous systems; International humanitarian law and autonomy; Export controls and responsible release; Capstone: an assurance case for an autonomous robot

### Collaborator

#### Deep Learning Foundations: 44 left

- **1. Tensors and frameworks** (7): Creating and inspecting tensors; Indexing, reshaping and joining tensors; Vectorised tensor code; Automatic differentiation in a framework; The anatomy of a training loop; Efficient data input pipelines; Devices, checkpoints and reproducibility
- **2. Building networks by hand** (7): A single artificial neuron; Activation functions; Layers and multilayer perceptrons; Loss functions for neural networks; Backpropagation; Implementing backpropagation in NumPy; Training a network end to end
- **3. Making training work** (7): Weight initialisation; Batch, layer and RMS normalisation; Choosing and tuning optimisers; Learning-rate schedules and warmup; Regularising deep networks; Gradient flow and residual connections; Debugging neural network training
- **4. Convolutional networks and vision** (8): The convolution operation; Padding, stride, pooling and receptive fields; A history of CNN architectures; Training an image classifier; Transfer learning and fine-tuning; Visualising what networks learn; Fooling networks on purpose; Detection, segmentation and video
- **5. Sequence models** (5): Word embeddings; Recurrent neural networks; Gated recurrent units and LSTMs; Encoder-decoder models and the origin of attention; Classic language tasks and pipelines
- **6. Generative models** (8): What it means to model a distribution; Autoencoders; Variational autoencoders; Generative adversarial networks; Normalising flows; Diffusion models: adding noise; Diffusion models: learning to denoise; Guidance, latent diffusion and flow matching
- **7. Representation learning beyond supervision** (2): Self-supervised and contrastive learning; Graph neural networks

#### Transformers and Language Models: 45 left

- **1. Text as data** (4): Tokenisation; Counting-based language models; Neural next-token prediction; Token embeddings and the output head
- **2. Attention in depth** (6): Attention as a soft lookup table; Scaled dot-product attention; Implementing self-attention; Causal masks and padding masks; Many heads in parallel; Telling attention about order
- **3. Assembling the transformer** (5): Anatomy of a transformer block; Feed-forward layers and gated linear units; Encoders, decoders and encoder-decoders; Tracing shapes and counting parameters; Building a small GPT from scratch
- **4. Pretraining at scale** (7): Pretraining data; Pretraining objectives; Scaling laws; Compute and memory budgets for training; Mixed-precision training; Distributed training; Keeping large runs stable
- **5. Modern architectures** (7): Multi-query and grouped-query attention; Compressing keys and values with latent attention; Sparse experts and routing; Long context; Linear attention and state-space models; Reading a modern open-weight model; Looped and recursive models
- **6. Generation** (3): Decoding strategies; Structured output and constrained decoding; Prompting and in-context learning
- **7. Adaptation and alignment** (8): Prompt, retrieve or fine-tune; Supervised fine-tuning and instruction data; LoRA, QLoRA and adapters; Fine-tuning hyperparameters, evaluation and release; Knowledge distillation; Reward models and reinforcement learning from human feedback; Direct preference optimisation; Reasoning models and test-time compute
- **8. Beyond text** (3): Vision transformers; Vision-language models; Speech and audio models
- **9. Understanding and evaluating models** (2): Interpretability of language models; Evaluating language models

#### System Design Fundamentals: 79 left

- **2. Servers, networks and APIs** (5): Concurrency inside one server; Vertical and horizontal scaling; Networking essentials for system design; API design and service communication; Load balancers and API gateways
- **3. Resilient request paths** (5): Timeouts, retries and idempotency; Batching and backpressure; Why the slowest requests matter; Load shedding and circuit breakers; Rate limiting
- **4. Caching** (3): Where caches belong and how they are filled; Distributed caches, eviction and expiry; Cache consistency, stampedes and failure
- **5. Background work, queues and logs** (4): Queues versus logs; Job schedulers and database-backed queues; Workflow orchestration and rule engines; Fan-out patterns and contended resources
- **6. Relational data** (8): Relational schema design; Indexes and B-trees; How queries are planned and executed; Transactions, isolation levels and locking; Multi-version concurrency control; Write-ahead logging and recovery; Scaling relational databases; Schema evolution and online index builds
- **7. Beyond relational storage** (6): Choosing a data store; Partitioning and hot keys; Hash rings and minimal reshuffling; Generating unique identifiers; Probably present, definitely absent: Bloom filters; Hot, warm and cold storage
- **8. Agreement and coordination across machines** (6): Partial failure and the order of events; Replication strategies; Consistency models, CAP and PACELC; Consensus and leader election; Distributed locks, leases and fencing tokens; Membership, gossip and service discovery
- **9. How databases lay data on disk** (5): Storage engine constraints and simple engines; Log-structured storage with hash indexes; Log-structured merge trees; Inside an object store; Durability, erasure coding and checksums
- **10. Running systems in production** (5): Observability: logs, metrics and traces; SLOs, error budgets and incident response; Shipping change without outages; Backups and disaster recovery; Security, privacy and multi-tenancy
- **11. Keyword search** (5): Inverted indexes; Ranking with TF-IDF and BM25; Query understanding, feedback and evaluation; Crawling, indexing pipelines and index sharding; Autocomplete, spelling correction and related searches
- **12. Analytics and probabilistic data structures** (3): Counting views, impressions and reactions; HyperLogLog and count-min sketches; Reservoir sampling and quantile sketches
- **13. Domain patterns** (5): Realtime connections at scale; Social graphs and feeds; Geospatial indexing; Media uploads, processing and delivery; File sync and content addressing
- **14. Design builds** (14): Build: a short-link service; Build: multi-channel notifications; Build: a messaging app; Build: a photo-sharing feed; Build: ticket booking and product listings; Build: payments and a ledger; Build: catalogue search; Build: a recommendation service; Build: nearby search and ride matching; Build: video upload and streaming; Build: cross-device file sync; Build: real-time co-editing; Build: a distributed log; Build: a metrics and observability platform
- **15. Case studies** (5): Case study: a highly available leaderless key-value store; Case study: idempotency keys in a payments API; Case study: storing trillions of chat messages; Case study: how a startup's architecture grows; Case study: a production database deletion and failed backups

#### Reinforcement Learning: 19 left

- **1. Foundations of sequential decisions** (5): Agents, environments and rewards; Bandits and the exploration problem; Markov decision processes; Bellman equations; Policy and value iteration
- **2. Learning from experience** (4): Monte Carlo prediction and control; Temporal-difference learning; Q-learning and SARSA; Value function approximation
- **3. Reinforcement learning with neural networks** (7): Deep Q-networks; Learning a policy directly with score-function gradients; Actor-critic methods and advantage estimation; Trust regions and proximal policy optimisation; Continuous control; Model-based reinforcement learning; Imitation learning and offline RL
- **4. Reinforcement learning for language models** (3): Language models as policies; Group-relative policy optimisation; Verifiable rewards and reward hacking

#### AI Research Methods: 30 left

- **1. Reading papers** (5): How an ML paper is put together; Reading a paper in passes; Finding and triaging papers; Reading figures, tables and results; Reading critically
- **2. Decoding the mathematics of papers** (6): A method for decoding an equation; Notation conventions in ML papers; Types and tensor shapes of every term; Sums, expectations and what they bind; A casebook of decoded equations; From equation to code
- **3. Designing experiments** (6): Research questions and hypotheses; Baselines and ablations; Controls, confounders and fair comparisons; Random seeds, variance and statistical significance; Benchmarks and evaluation design; Managing compute and experiments
- **4. Reproducing results** (3): Reproducing a paper end to end; When the numbers do not match; Small-scale proxies for large experiments
- **5. Writing and sharing research** (3): Drafting the paper; Figures, tables and talks; Releasing code and models and getting published
- **6. The research frontier** (7): Scaling: what keeps working and what may not; Efficient training research; Reinforcement learning and reasoning; Multimodal and world models; Alignment and safety research; Agents research; Staying current and building a research practice

## Practice problems

### Collaborator: system design

- **Scale and storage basics** (4): `context-window-fit`, `max-concurrent-requests`, `hotspot-zones`, `fare-calculator`
- **Cloud storage** (8): `multipart-upload-assemble`, `object-placement`, `erasure-code-overhead`, `xor-parity-rebuild`, `lifecycle-transitions`, `snapshot-cow`, `block-diff`, `versioned-get`
- **Cloud networking** (10): `lb-round-robin-weighted`, `lb-least-connections`, `health-check-ejection`, `dns-resolve-cache`, `cdn-edge-cache`, `cidr-allocate`, `cidr-contains`, `nat-port-alloc`, `firewall-rule-match`, `anycast-route`
- **Cloud compute** (8): `bin-pack-scheduler`, `pod-scheduler-filters`, `autoscaler-replicas`, `autoscaler-sim`, `rolling-update-plan`, `spot-preemption-sim`, `cold-start-latency`, `job-dag-schedule`
- **Observability** (7): `metrics-rollup`, `histogram-quantile`, `error-budget-burn`, `burn-rate-alert`, `log-sampling`, `trace-critical-path`, `cardinality-guard`
- **Data pipelines** (7): `consumer-lag`, `partition-rebalance`, `exactly-once-dedupe`, `tumbling-window-agg`, `watermark-late-events`, `dead-letter-routing`, `backpressure-sim`
- **Cloud platform** (8): `tiered-rate-limit`, `sliding-window-limit`, `quota-enforce`, `billing-metering`, `multi-region-failover`, `feature-flag-rollout`, `canary-analysis`, `config-rollout-waves`
- **Distributed systems** (8): `raft-leader-election`, `quorum-overlap`, `vector-clock-compare`, `lease-fencing`, `gossip-rounds`, `two-phase-commit`, `lww-register-merge`, `snowflake-decode`
- **E-commerce** (4): `inventory-reserve`, `flash-sale-queue`, `cart-price`, `recommend-co-purchase`
- **Social feeds** (4): `feed-fan-out-cost`, `merge-feeds`, `like-counter-shards`, `notification-digest`
- **Messaging** (4): `message-ordering`, `read-receipts`, `presence-heartbeat`, `offline-sync`
- **Video streaming** (3): `abr-bitrate`, `transcode-queue`, `segment-cache-tiers`
- **Payments** (4): `idempotent-charge`, `ledger-balance`, `velocity-fraud-check`, `settlement-batches`
- **Search** (4): `inverted-index`, `posting-intersect`, `bm25-score`, `autocomplete-topk`
- **Maps** (3): `tile-coordinates`, `point-in-polygon`, `route-matrix`

### Collaborator: databases (20)

`btree-page-split`, `wal-replay`, `mvcc-visibility`, `isolation-anomaly`, `deadlock-detect`, `strict-2pl-schedule`, `hash-join`, `sort-merge-join`, `query-plan-cost`, `cardinality-estimate`, `connection-pool-sim`, `replication-lag`, `resharding-moves`, `bloom-filter`, `log-kv-compact`, `sstable-merge`, `keyset-page`, `binary-record-lookup`, `partition-map-route`, `crc-verify`

### Collaborator: maths (53)

`unique-labels`, `points-in-region`, `mask-combine`, `hyperparameter-grid`, `compose-pipeline`, `row-argmax`, `truth-table`, `linear-combination`, `l2-normalize-rows`, `matvec`, `matmul-naive`, `trace-and-frobenius`, `einsum-batched-matmul`, `rref`, `rotate-points`, `determinant-by-elimination`, `inverse-2x2`, `triangular-solve`, `affine-layer`, `matrix-rank`, `is-orthogonal`, `project-onto-line`, `gram-schmidt`, `eigen-2x2`, `power-iteration`, `stationary-distribution`, `rank-k-approx`, `pca-project`, `cholesky`, `condition-number`, `finite-difference`, `taylor-exp`, `trapezoid-integral`, `ema`, `scalar-autodiff`, `momentum-step`, `adam-step`, `newton-root`, `soft-threshold`, `n-choose-k`, `posterior-update`, `inverse-cdf-sample`, `marginals-from-joint`, `importance-sampling-estimate`, `metropolis-step`, `wilson-interval`, `bootstrap-ci`, `permutation-test`, `entropy`, `kl-divergence`, `mutual-information`, `perplexity`, `wasserstein-1d`

### From the courses

Built with the module that uses them. A problem already listed above is not repeated.

- **Deep Learning Foundations** (collaborator, 17): `gather-rows`, `mlp-forward`, `linear-layer-backward`, `he-init-std`, `rmsnorm`, `clip-grad-norm`, `cosine-schedule`, `inverted-dropout`, `conv2d-valid`, `conv-output-shape`, `fgsm-perturb`, `box-iou`, `rnn-forward`, `lstm-cell`, `gaussian-kl`, `diffusion-noise-sample`, `gcn-layer`
- **Transformers and Language Models** (collaborator, 24): `bpe-merge-step`, `bigram-perplexity`, `masked-token-loss`, `scaled-dot-attention`, `self-attention-layer`, `causal-mask`, `split-heads`, `apply-rope`, `swiglu`, `transformer-param-count`, `minhash-signature`, `power-law-fit`, `training-memory-estimate`, `gqa-repeat-kv`, `topk-routing`, `top-p-filter`, `allowed-token-mask`, `lora-forward`, `distillation-loss`, `bradley-terry-loss`, `dpo-loss`, `majority-vote-answers`, `patchify`, `pass-at-k`
- **System Design Fundamentals** (collaborator, 10): `pool-size`, `scatter-gather-tail`, `dag-order`, `fencing-check`, `mean-reciprocal-rank`, `edit-distance`, `window-counts`, `count-min`, `reservoir-sample`, `base62-encode`
- **Reinforcement Learning** (collaborator, 13): `ucb-select`, `discounted-returns`, `value-iteration`, `mc-value-estimate`, `td0-update`, `q-learning-update`, `dqn-targets`, `reinforce-loss`, `gae`, `ppo-clip-loss`, `kl-penalised-rewards`, `group-advantages`, `math-answer-verifier`
- **Robotics Foundations** (maintainer, 15): `quat-to-matrix`, `compose-transforms`, `planar-arm-fk`, `two-link-ik`, `diff-drive-odometry`, `joint-torque`, `pendulum-step`, `pid-step`, `project-points`, `kalman-1d`, `systematic-resample`, `log-odds-update`, `segment-circle-collision`, `grid-astar`, `cubic-trajectory`
- **Sensors and Calibration** (maintainer, 39): `error-budget-rss`, `apply-sensor-model`, `allan-deviation`, `dft-magnitude`, `first-order-response`, `alias-frequency`, `quantise-adc`, `gauss-newton-step`, `levenberg-marquardt-step`, `tilt-from-accel`, `six-position-accel-calib`, `gyro-bias-from-still`, `gyro-scale-from-turns`, `thermal-bias-fit`, `ellipsoid-fit-hard-soft-iron`, `tilt-compensated-heading`, `pressure-to-altitude`, `gnss-dop`, `pseudorange-fix`, `gnss-fix-filter`, `lever-arm-correction`, `undistort-radial`, `homography-dlt`, `reprojection-rmse`, `image-coverage-grid`, `stereo-depth-from-disparity`, `transform-loop-error`, `rigid-align-svd`, `plane-fit-lidar`, `rotation-from-angular-velocities`, `hand-eye-ax-xb`, `joint-offset-identification`, `odometry-calibration`, `timing-error-to-position`, `clock-offset-two-way`, `cross-correlation-lag`, `residual-whiteness`, `nees`, `cusum-detector`
- **State Estimation and Sensor Fusion** (maintainer, 39): `dead-reckoning`, `bayes-filter-step`, `range-bearing-model`, `covariance-ellipse`, `fuse-two-gaussians`, `nis-check`, `kalman-predict-update`, `discrete-white-accel-q`, `rts-smoother`, `joseph-update`, `mahalanobis-gate`, `ekf-range-bearing-jacobian`, `nearest-neighbour-association`, `so3-exp-log`, `sigma-points`, `strapdown-step`, `delayed-update`, `covariance-intersection`, `complementary-filter-step`, `quat-integrate-gyro`, `attitude-error-angle`, `importance-weights`, `likelihood-field-score`, `effective-sample-size`, `fastslam-landmark-update`, `weighted-residual-cost`, `factor-graph-information`, `pose-graph-1d`, `relative-pose-residual`, `schur-marginalise`, `huber-weight`, `ransac-line`, `ransac-iterations`, `triangulate-point`, `preintegrate-imu`, `gravity-alignment`, `loop-closure-verify`, `occupancy-ray-update`, `ate-rmse`
- **Aerial Robotics: Drones** (maintainer, 32): `hover-throttle`, `quadrotor-step`, `quad-mixer`, `ground-effect-thrust`, `hover-power-momentum`, `first-order-motor-lag`, `thrust-curve-fit`, `flight-time-estimate`, `topic-rate-check`, `chi-square-fault-test`, `stick-to-setpoint`, `phase-lag-from-delay`, `phase-margin`, `dominant-frequency`, `pid-step-anti-windup`, `attitude-to-rate-setpoint`, `step-response-metrics`, `thrust-vector-to-attitude`, `geometric-attitude-error`, `wind-from-tilt`, `min-jerk-segment`, `lawnmower-survey`, `braking-distance`, `arming-check`, `failsafe-state-machine`, `point-in-geofence`, `motor-fault-detect`, `flight-plan-compliance`, `test-card-abort`, `scenario-pass-fail`, `latency-from-timestamps`, `saturation-episodes`
- **Machine Learning for Robots** (maintainer, 37): `cheapest-controller`, `stack-observation-history`, `rotation-from-6d`, `delta-to-absolute-actions`, `interpolate-policy-setpoints`, `stale-action-index`, `spatial-softmax-keypoints`, `symmetric-pose-error`, `antipodal-grasp-check`, `semantic-cost-grid`, `gripper-contact-onset`, `episode-quality-filter`, `quantile-action-normaliser`, `aggregate-interventions`, `temporal-ensemble`, `flow-action-sampler`, `advantage-weights`, `timeout-aware-targets`, `potential-based-shaping`, `terrain-curriculum-levels`, `constraint-multiplier-update`, `open-loop-rollout-error`, `cem-refit`, `mean-max-rank-violation`, `friction-and-delay-fit`, `expand-randomisation-range`, `parcel-mass-from-history`, `mix-domain-batches`, `bin-action-tokens`, `align-embodiment-actions`, `async-chunk-gaps`, `skill-plan-check`, `off-policy-value-estimate`, `balanced-trial-order`, `exact-binomial-interval`, `exact-two-policy-test`, `chunk-disagreement-alarm`
- **Safety-Critical and Defence-Relevant Autonomy** (maintainer, 34): `unsafe-control-actions`, `fault-tree-probability`, `minimal-cut-sets`, `risk-class`, `majority-voter`, `undeveloped-goals`, `trace-monitor`, `cbf-filter-1d`, `degradation-mode`, `untested-requirements`, `odd-coverage`, `sliced-recall`, `ood-threshold`, `interval-bound-propagation`, `robustness-curve-area`, `robust-accuracy`, `smoothing-certified-radius`, `cross-sensor-consistency`, `threats-per-boundary`, `boot-chain-verify`, `replay-window-check`, `verify-frame-mac`, `config-drift-check`, `cn0-anomaly-flag`, `alert-correlation`, `lifecycle-gaps`, `falsify-grid`, `test-plan-order`, `zero-failure-bound`, `importance-sampling-rare-event`, `takeover-feasible`, `intervention-windows`, `review-record-completeness`, `release-review-flags`

## Labs

- **Mathematics** (collaborator, 12): Set-builder explorer; Span and independence; Matrix as a transformation; Row-reduction stepper; Quadratic form surface; Gradient field; Optimiser race; Distribution zoo; CLT sampler; Confidence-interval coverage; Entropy and KL; Monte Carlo estimator
- **Deep learning** (collaborator, 5): Backprop tracer; Tiny MLP trainer; Initialisation and normalisation; Convolution explorer; Diffusion noising
- **Transformers** (collaborator, 6): Tokenizer workbench; Attention heatmap; Positional encoding viewer; Sampling controls; Shape tracer; Scaling-law fitter
- **Reinforcement learning** (collaborator, 2): Gridworld values; Bandit arena
- **Research methods** (collaborator, 2): Paper equation decoder; Evaluation confidence
- **Inference engineering** (maintainer, 6): KV-cache calculator; Roofline plotter; Batching simulator; Quantisation explorer; Speculative decoding simulator; Parallelism planner
- **Robotics** (maintainer, 3): Two-link arm; PID tuner; Kalman filter tracker
- **System design** (collaborator, 9): Latency ladder; Capacity estimator; Consistent-hash ring; Cache simulator; Timeout and retry designer; Replication quorum; LSM-tree visualiser; Sketch lab; Geohash grid
- **Production AI** (maintainer, 5): Chunking and retrieval; ANN index explorer; Agent trace viewer; Model router Pareto; Prompt-injection sandbox

## System design simulators (collaborator)

`sd-queueing-simulator`, `sd-llm-serving-simulator`, `sd-dispatch-map`, `sd-load-balancer`, `sd-autoscaler`, `sd-raft-election`, `sd-cdn-cache`

## 3-D robotics scenes (maintainer)

Together they provide the 133 simulations that the robotics lessons embed.

1. Quadrotor bench (18 simulations)
2. Ground-robot world (18 simulations)
3. IMU and magnetometer bench (12 simulations)
4. Linear-filter bench (9 simulations)
5. Evidence viewer (15 simulations)
6. Robot arm (7 simulations)
7. Drone mission world (12 simulations)
8. Virtual camera (7 simulations)
9. Multi-sensor rig (8 simulations)
10. Pose-graph editor (7 simulations)
11. Degraded perception (6 simulations)
12. GNSS world (5 simulations)
13. Policy trainer (1 simulation)
14. Operator and link console (3 simulations)

Plus 5 small ones: calibration fit bench, clock sync, propeller thrust stand, motor thrust curve, pre-flight checklist.

## Roadmaps

- **Maintainer:** Inference engineer; Production AI engineer; Machine learning engineer; Robotics engineer.
- **Collaborator:** From NumPy to transformers; Language model engineer; Research engineer.

## Readings

Every lesson, finished or not, also gets a "Go deeper" list of books and papers once PR #28 merges. Whoever writes a course does its readings; the collaborator also does the two finished courses.

<!-- prettier-ignore-end -->
