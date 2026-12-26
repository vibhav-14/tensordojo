# Notation library plan

> The searchable notation page was later replaced by inline "Symbols used here" explainers on the lessons and problems that use each entry; the entries and categories planned here still feed them.

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

The notation library is a searchable reference of the mathematical notation used in machine-learning papers and in TensorDojo lessons. This document fixes the categories, the symbols each category must cover, and the conventions every lesson follows. Content lives in `content/notation/<category>.yaml` (format defined by slice C1).

## Entry format

Every entry has:

| Field | Content |
| --- | --- |
| symbol | the rendered symbol or pattern, for example $\nabla_\theta L$ |
| reading | how to say it aloud ("the gradient of L with respect to theta") |
| meaning | one or two plain sentences |
| type and shape | what kind of object it is and its shape where relevant (scalar, vector in $\mathbb{R}^d$, matrix $m \times n$, set, function, distribution) |
| latex | the LaTeX source |
| example | a tiny worked example with numbers |
| pitfalls | common misreadings or conflicting conventions (optional) |
| lessons | the lessons that introduce it (course/slug), taken from each lesson's `notation` field |

Each lesson's syllabus entry lists the notation it introduces. The library is the union of those lists; when a lesson introduces a symbol that is not yet in the library, the content coder adds the entry in the same batch.

## House conventions

Lessons, labs and the library use one consistent style, and the library notes where papers commonly differ.

- Scalars are italic lower case ($x$, $\eta$); vectors are bold lower case ($\mathbf{x}$); matrices are bold upper case ($\mathbf{W}$); tensors of order three or more are calligraphic or named by shape; sets and spaces are calligraphic or blackboard bold ($\mathcal{D}$, $\mathbb{R}^n$).
- Vectors are column vectors. A batch of examples is a matrix with one example per row, $\mathbf{X} \in \mathbb{R}^{n \times d}$, so a linear layer on a batch is $\mathbf{X}\mathbf{W}^\top + \mathbf{b}$.
- Superscripts in parentheses index examples ($\mathbf{x}^{(i)}$) or layers ($\mathbf{h}^{(l)}$); subscripts index components or time steps ($x_j$, $\mathbf{h}_t$).
- $\log$ is the natural logarithm unless a base is written.
- Gradients use denominator layout: $\nabla_\mathbf{x} f$ has the same shape as $\mathbf{x}$.
- Robotics frames are right-handed. The world (navigation) frame has $z$ up (east-north-up) and body frames are forward-left-up; camera frames are $x$ right, $y$ down, $z$ forward. ${}^A\mathbf{T}_B$ and ${}^A\mathbf{R}_B$ take coordinates in $B$ to $A$, and an unlabelled $\mathbf{R}$ or $\mathbf{q}$ takes body to world. The library notes the north-east-down and forward-right-down frames that flight software uses.
- Quaternions are Hamilton and scalar first, $\mathbf{q} = (w, x, y, z)$, and small attitude errors multiply on the right, $\mathbf{R} = \hat{\mathbf{R}}\operatorname{Exp}(\delta\boldsymbol{\theta})$. The library notes the JPL and scalar-last conventions.
- Probability uses $p(\cdot)$ for densities and mass functions and $P(\cdot)$ or $\Pr(\cdot)$ for probabilities of events.

## Categories

### 1. Relations and definitions
$=$, $:=$ and $\triangleq$ (definition), $\equiv$ (identically equal, congruent), $\approx$, $\simeq$, $\propto$, $\neq$, $<$, $\le$, $\ll$, $\gg$, $\to$ (tends to, maps to), $\mapsto$, $\Rightarrow$, $\iff$, $\sim$ (distributed as), $\stackrel{\text{i.i.d.}}{\sim}$.

### 2. Typography and decorations
Bold vectors and matrices, calligraphic and blackboard letters, $\hat{x}$ (estimate or prediction), $\bar{x}$ (mean or complement), $\tilde{x}$ (perturbed, approximate or unnormalised), $x^*$ (optimal), $x'$ (another instance or next state), $\dot{x}$ and $\ddot{x}$ (time derivatives), $x^\top$, $x^{(i)}$, $x_i$, $x_{1:T}$, $x_{<t}$, $x_{-i}$ (all but $i$).

### 3. Greek letters and their conventional meanings
$\alpha$ (step size, significance level, weights), $\beta$ (momentum, KL weight, noise schedule), $\gamma$ (discount, scale parameter), $\delta$ (small change, TD error, error signal), $\epsilon$ and $\varepsilon$ (noise, tolerance, clip range), $\eta$ (learning rate), $\theta$ and $\phi$ (parameters), $\kappa$ (condition number), $\lambda$ (eigenvalue, regularisation weight, GAE parameter), $\mu$ (mean), $\nu$ (shrinkage), $\pi$ (policy, mixture weight, the constant), $\rho$ (correlation, spectral radius, importance ratio), $\sigma$ (standard deviation, sigmoid, singular value), $\tau$ (temperature, trajectory, torque), $\omega$ (angular velocity), $\Sigma$, $\Lambda$, $\Phi$, $\Omega$.

### 4. Number systems and spaces
$\mathbb{N}$, $\mathbb{Z}$, $\mathbb{Q}$, $\mathbb{R}$, $\mathbb{C}$, $\mathbb{R}_{\ge 0}$, $\mathbb{R}^n$, $\mathbb{R}^{m \times n}$, intervals $[a, b]$, $(a, b]$, the probability simplex $\Delta^{K-1}$, $SO(3)$, $SE(3)$.

### 5. Sets
$\{a, b\}$, $\{x \in A : P(x)\}$, $\in$, $\notin$, $\subseteq$, $\subset$, $\supseteq$, $\cup$, $\cap$, $\setminus$, $A^c$, $\triangle$, $\emptyset$, $|A|$, $A \times B$, $A^n$, $2^A$ and $\mathcal{P}(A)$, $\bigcup_i$, $\bigcap_i$, $\sup$, $\inf$, $\operatorname{int} A$, $\partial A$, $\bar{A}$, $B_\varepsilon(x)$.

### 6. Logic and proof
$\neg$, $\land$, $\lor$, $\oplus$, $\Rightarrow$, $\Leftarrow$, $\Leftrightarrow$, $\forall$, $\exists$, $\exists!$, $\nexists$, $\therefore$, $\because$, $\models$, $\top$, $\bot$, $\blacksquare$ and $\square$ (end of proof); the words theorem, lemma, proposition, corollary, definition, w.l.o.g., iff; necessary and sufficient conditions; proof techniques (direct, contrapositive, contradiction, cases, induction, construction, counterexample).

### 7. Functions and maps
$f: A \to B$, $x \mapsto f(x)$, $g \circ f$, $f^{-1}$, $f(S)$, $f^{-1}(T)$, $f_\theta$, $f(\cdot\,; \theta)$, $\mathbb{1}_A$, $\mathbb{1}[\cdot]$, $[P]$ (Iverson bracket), $\lfloor x \rfloor$, $\lceil x \rceil$, $|x|$, $\operatorname{sign}(x)$, $\operatorname{clip}(x, a, b)$, $\max(0, x)$.

### 8. Sums, products and big operators
$\sum_{i=1}^n$, $\sum_{i \in S}$, $\prod_{i=1}^n$, $\max_x$, $\min_x$, $\arg\max_x$, $\arg\min_x$, $\lim_{x \to a}$, $\int_a^b$, $\iint$, $\operatorname{TopK}$; scope rules for each operator.

### 9. Linear algebra: objects and operations
$\mathbf{v}$, $v_i$, $\mathbf{A}$, $A_{ij}$, $\mathbf{a}_j$ (column), $\mathbf{I}_n$, $\mathbf{0}$, $\mathbf{1}$, $\mathbf{e}_i$, $\operatorname{diag}(\mathbf{d})$, $\mathbf{A}^\top$, $\mathbf{A}^{-1}$, $\mathbf{A}^{+}$, $\mathbf{u} \cdot \mathbf{v}$, $\langle\mathbf{u}, \mathbf{v}\rangle$, $\mathbf{u}^\top\mathbf{v}$, $\mathbf{u}\mathbf{v}^\top$, $\mathbf{A}\mathbf{B}$, $\odot$, $\otimes$ (outer and Kronecker), $[\mathbf{A}; \mathbf{B}]$ (concatenation), $\|\mathbf{x}\|_1$, $\|\mathbf{x}\|_2$, $\|\mathbf{x}\|_\infty$, $\|\mathbf{x}\|_p$, $\|\mathbf{A}\|_F$, $\|\mathbf{A}\|_2$, $\|\mathbf{A}\|_*$, $\perp$, $\operatorname{span}$, $\operatorname{col}$, $\operatorname{null}$ and $\ker$, $\operatorname{rank}$, $\dim$, $W^\perp$, $\operatorname{proj}_W$, einsum strings, shape annotations such as $\mathbb{R}^{B \times T \times d}$.

### 10. Linear algebra: decompositions and matrix properties
$\det$, $\operatorname{tr}$, $\lambda_i$, $\sigma_i$, $\rho(\mathbf{A})$, $\kappa(\mathbf{A})$, $\mathbf{A} \succ 0$, $\mathbf{A} \succeq 0$, $\mathbf{A} = \mathbf{P}\mathbf{D}\mathbf{P}^{-1}$, $\mathbf{A} = \mathbf{Q}\boldsymbol{\Lambda}\mathbf{Q}^\top$, $\mathbf{A} = \mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top$, $\mathbf{A} = \mathbf{Q}\mathbf{R}$, $\mathbf{P}\mathbf{A} = \mathbf{L}\mathbf{U}$, $\mathbf{A} = \mathbf{L}\mathbf{L}^\top$, $\mathbf{A}_k$ (rank-$k$ truncation), orthogonal and symmetric matrices, $e^{\mathbf{A}}$.

### 11. Calculus
$f'(x)$, $\frac{df}{dx}$, $\frac{d}{dx}$, $f''$, $\frac{\partial f}{\partial x}$, $\partial_i f$, $\nabla f$, $\nabla_\theta L$, $\nabla^2 f$ and $\mathbf{H}$, $\mathbf{J}_f$ and $\frac{\partial \mathbf{f}}{\partial \mathbf{x}}$, $D_\mathbf{u}f$, $df$ (differential), total versus partial derivatives, $\int f\,dx$, $dA$, $|\det\mathbf{J}|$, Taylor expansions with $O(\cdot)$ remainders, finite differences, JVP $\mathbf{J}\mathbf{v}$ and VJP $\mathbf{v}^\top\mathbf{J}$, adjoints $\bar{x}$, $\operatorname{sg}(\cdot)$ (stop-gradient).

### 12. Optimisation
$\min_{x \in \mathcal{X}}$, "s.t.", $x^*$, $\mathcal{L}(x, \lambda)$ (Lagrangian), KKT conditions, $\mu_i g_i(x) = 0$, dual function $g(\lambda)$, $\eta$, $\eta_t$, $\boldsymbol{\theta}_{t+1} = \boldsymbol{\theta}_t - \eta\nabla L$, momentum $\mathbf{v}_t$, Adam moments $m_t$, $v_t$, $\hat{m}_t$, $\hat{v}_t$, $\beta_1$, $\beta_2$, $L_1$ and $L_2$ penalties $\lambda\|\theta\|_1$, $\lambda\|\theta\|_2^2$, convexity inequality, Jensen's inequality.

### 13. Probability
$\Omega$, $P(A)$, $\Pr(A)$, $P(A \mid B)$, $A \perp B$, $A \perp B \mid C$, $X$, $p_X(x)$, $f_X(x)$, $F_X(x)$, $F^{-1}(q)$, $X \sim P$, i.i.d., $\mathbb{E}[X]$, $\mathbb{E}_{x \sim p}[\cdot]$, $\mathbb{E}[X \mid Y]$, $\operatorname{Var}(X)$, $\operatorname{Cov}(X, Y)$, $\rho_{XY}$, $\boldsymbol{\Sigma}$, $M_X(t)$, $p(x, y)$, $p(x \mid y)$, $\binom{n}{k}$, distribution names ($\operatorname{Bern}$, $\operatorname{Bin}$, $\operatorname{Geom}$, $\operatorname{Pois}$, $\operatorname{Cat}$, $\operatorname{Mult}$, $\mathcal{U}$, $\mathcal{N}$, $\operatorname{Exp}$, $\operatorname{Laplace}$, $\operatorname{Beta}$, $\operatorname{Gamma}$, $t_\nu$), $\phi$ and $\Phi$, convergence $\xrightarrow{p}$ and $\xrightarrow{d}$, Monte Carlo estimates $\hat{\mu}$, importance weights $w(x) = p(x)/q(x)$, $\operatorname{do}(\cdot)$.

### 14. Statistics and estimation
$\bar{x}$, $s^2$, $\tilde{x}$ (median), $Q_1$, $Q_3$, $z$-scores, $\hat{\theta}$, $\operatorname{Bias}$, $\operatorname{MSE}$, $\operatorname{SE}$, $\mathcal{L}(\theta; \mathcal{D})$, $\ell(\theta)$, NLL, $\hat{\theta}_{\text{MLE}}$, $\hat{\theta}_{\text{MAP}}$, $p(\theta \mid \mathcal{D})$, confidence intervals $\bar{x} \pm z_{\alpha/2}\,s/\sqrt{n}$, $H_0$, $H_1$, $\alpha$, $\beta$, $p$-values, bootstrap replicates $\hat{\theta}^{*b}$, Cohen's $\kappa$, FDR.

### 15. Information theory
$I(x) = -\log p(x)$, $H(X)$, $H(p)$, $H(X, Y)$, $H(Y \mid X)$, $H(p, q)$, $D_{\text{KL}}(p \,\|\, q)$, $I(X; Y)$, $D_{\text{JS}}$, $\delta_{\text{TV}}$, $D_f$, $W_1$, perplexity, bits and nats, bits per byte.

### 16. Asymptotics and complexity
$O(\cdot)$, $\Omega(\cdot)$, $\Theta(\cdot)$, $o(\cdot)$, $\omega(\cdot)$, $\tilde{O}(\cdot)$, $\log n$, polynomial versus exponential growth.

### 17. Common ML functions
$\sigma(x)$, $\tanh$, $\operatorname{ReLU}$, $\operatorname{LeakyReLU}_\alpha$, $\operatorname{GELU}$, $\operatorname{SiLU}$, $\operatorname{softplus}$, $\operatorname{softmax}(\mathbf{z})_i$, $\operatorname{softmax}(\mathbf{z}/T)$, $\operatorname{LSE}(\mathbf{x})$, $\exp$, $\log$, $\operatorname{sign}$, logits $\mathbf{z}$, one-hot $\mathbf{y}$.

### 18. Neural networks and training
$\mathbf{W}^{(l)}$, $\mathbf{b}^{(l)}$, $\mathbf{z}^{(l)}$, $\mathbf{h}^{(l)}$, $g(\cdot)$, $\boldsymbol{\delta}^{(l)}$, $\mathcal{L}$, $\mathcal{L}_{\text{CE}}$, $\mathcal{L}_{\text{BCE}}$, $\mathcal{L}_{\text{MSE}}$, Huber $\mathcal{L}_\delta$, focal loss, batch and layer normalisation $\hat{x} = (x - \mu)/\sqrt{\sigma^2 + \epsilon}$ with $\gamma$, $\beta$, $\operatorname{RMS}(\mathbf{x})$, dropout masks $\mathbf{m}$, initialisation variances, convolution $\star$, $C_{\text{in}}$, $C_{\text{out}}$, stride $s$, padding $p$, dilation $d$, Gram matrices for style, $\operatorname{IoU}$, InfoNCE with $\tau$, graph matrices $\mathbf{A}$, $\mathbf{D}$, $\tilde{\mathbf{A}}$.

### 19. Attention and transformers
$\mathbf{Q}$, $\mathbf{K}$, $\mathbf{V}$, $\mathbf{W}_Q$, $\mathbf{W}_K$, $\mathbf{W}_V$, $\mathbf{W}_O$, $d_{\text{model}}$, $d_k$, $d_{\text{ff}}$, $h$ (heads), $n_{kv}$, $L$ (layers), $n_{\text{ctx}}$, $|V|$, $\operatorname{Attention}(\mathbf{Q}, \mathbf{K}, \mathbf{V})$, mask $\mathbf{M}$, $\operatorname{MHA}$, grouped-query ratio $g$, latent KV $\mathbf{c}^{KV}$, sinusoidal $PE$, rotary $\mathbf{R}_{\Theta, p}$, $\operatorname{FFN}$, $\operatorname{SwiGLU}$, residual stream $\mathbf{x}^{(l)}$, unembedding $\mathbf{W}_U$, MoE gates $g_i(\mathbf{x})$ and $\operatorname{TopK}$, temperature $T$, top-$k$, top-$p$, pass@$k$, PPL, scaling laws $L(N, D)$, $C \approx 6ND$, LoRA $\mathbf{B}\mathbf{A}$ with $r$ and $\alpha$, linear-attention state $\mathbf{S}_t$, state-space $\bar{\mathbf{A}}$, $\bar{\mathbf{B}}$.

### 20. Generative models
$p_\theta(\mathbf{x})$, $p_{\text{data}}$, $q_\phi(\mathbf{z} \mid \mathbf{x})$, ELBO, reparameterisation $\mathbf{z} = \boldsymbol{\mu} + \boldsymbol{\sigma} \odot \boldsymbol{\epsilon}$, GAN minimax $\min_G\max_D$, flow log-likelihood with $\log|\det\mathbf{J}_f|$, diffusion $\beta_t$, $\alpha_t$, $\bar{\alpha}_t$, $\mathbf{x}_t$, $q(\mathbf{x}_t \mid \mathbf{x}_0)$, $\boldsymbol{\epsilon}_\theta(\mathbf{x}_t, t)$, score $\nabla_\mathbf{x}\log p(\mathbf{x})$, guidance weight $w$, velocity $\mathbf{v}_\theta$.

### 21. Reinforcement learning and alignment
$(\mathcal{S}, \mathcal{A}, P, R, \gamma)$, $s_t$, $a_t$, $r_{t+1}$, $\pi(a \mid s)$, $\pi_\theta$, $G_t$, $V^\pi$, $Q^\pi$, $V^*$, $Q^*$, $A^\pi$, Bellman equations, $\delta_t$ (TD error), $G_t^{(n)}$, $G_t^\lambda$, $\hat{A}_t^{\text{GAE}}$, $\nabla_\theta J(\theta)$, importance ratio $r_t(\theta)$ and $\rho$, $L^{\text{CLIP}}$, $\operatorname{clip}(\cdot, 1 - \epsilon, 1 + \epsilon)$, $\theta^-$ (target network), $\mathcal{H}(\pi)$, $\pi_{\text{ref}}$, reward model $r(x, y)$, Bradley-Terry $P(y_w \succ y_l)$, KL penalty $\beta D_{\text{KL}}(\pi \,\|\, \pi_{\text{ref}})$, $\mathcal{L}_{\text{DPO}}$, group advantages, UCB.

### 22. Systems and hardware performance
FLOPs, FLOP/s, TFLOP/s, bytes, GB/s, arithmetic intensity $I$, roofline $P = \min(\pi, \beta I)$, MFU, HBM, SRAM, SM, TTFT, TPOT, ITL, E2E, goodput, $p_{50}$, $p_{99}$, KV-cache size $M_{\text{KV}}$, number formats (FP32, BF16, FP16, FP8 E4M3 and E5M2, INT8, INT4), quantisation scale $s$ and zero-point $z$, parallel degrees (DP, TP, PP, CP, EP), pipeline bubble fraction, ring all-reduce time, speculative acceptance rate $\alpha$ and draft length $\gamma$, Little's law $L = \lambda W$, utilisation $\rho = \lambda/\mu$.

### 23. Robotics and control
${}^A\mathbf{T}_B$, $\mathbf{R}$, quaternions $\mathbf{q}$, Euler angles $(\phi, \theta, \psi)$, axis-angle, DH parameters $(a, \alpha, d, \theta)$, joint vector $\mathbf{q}$, $\dot{\mathbf{q}}$, manipulator Jacobian $\mathbf{J}(\mathbf{q})$, $\boldsymbol{\tau}$, $\mathbf{M}(\mathbf{q})$, $\mathbf{C}(\mathbf{q}, \dot{\mathbf{q}})$, $\mathbf{g}(\mathbf{q})$, $K_p$, $K_i$, $K_d$, state-space $\mathbf{A}$, $\mathbf{B}$, LQR $\mathbf{Q}$, $\mathbf{R}$, $\mathbf{K}$, MPC horizon $H$, camera intrinsics $\mathbf{K}$, Kalman $\hat{\mathbf{x}}_{t \mid t-1}$, $\mathbf{P}$, $\mathbf{K}_t$, particles $\{(\mathbf{x}^{(i)}, w^{(i)})\}$, log-odds $l_t$, $\mathcal{C}_{\text{free}}$, A* $f = g + h$; specific force $\mathbf{f}$, sensor biases $\mathbf{b}_a$, $\mathbf{b}_g$, Allan deviation $\sigma_A(\tau)$, frequency response $H(f)$, phase margin $\phi_m$; belief $\operatorname{bel}(\mathbf{x})$, innovation $\boldsymbol{\nu}$ and its covariance $\mathbf{S}$, information matrix $\boldsymbol{\Lambda}$, $\operatorname{Exp}$, $\operatorname{Log}$, $[\boldsymbol{\phi}]_\times$, $(\cdot)^\vee$, attitude error $\mathbf{e}_R$, residual $\mathbf{r}_{ij}$, essential matrix $\mathbf{E}$; motor speed $\Omega_i$, collective thrust $T$, allocation matrix $\mathbf{A}$; always $\square\,\varphi$ and within $\lozenge_{[0,T]}\,\varphi$, barrier function $h(\mathbf{x}) \ge 0$, CUSUM $S_k^{\pm}$, $P_{\text{FA}}$, $P_{\text{MD}}$; observation $\mathbf{o}_t$ and history $\mathbf{o}_{t-h:t}$, belief $b(\mathbf{s}_t)$, action chunk $\mathbf{a}_{t:t+k}$ with execution horizon $k_e$, policy and controller periods $\Delta t_\pi$, $\Delta t_c$, time per predicted action $\Delta t_a$, delays $T_d$, $T_{\text{inf}}$, relative action ${}^{G}\Delta\mathbf{T}$, instruction $\ell$, demonstrations $\mathcal{D}$, state distribution $d^{\pi}(\mathbf{s})$, demonstrator policy $\pi_E$, privileged state $\mathbf{e}_t$ with encoding $\mathbf{z}_t = \mu(\mathbf{e}_t)$, flow time $\tau$ and velocity field $\mathbf{v}_\theta$, friction coefficient $\mu$, wrench $\mathbf{w}$, shaping potential $\Phi(\mathbf{s})$, constraint cost $J_C(\pi) \le d$ and multiplier $\lambda$, learned residual $g_\phi$, simulator parameters $\boldsymbol{\xi} \sim p_\psi(\boldsymbol{\xi})$, $J_{\text{sim}}$, $J_{\text{real}}$, off-policy estimate $\hat{J}_{\text{IS}}$, effective sample size $n_{\text{eff}}$, successes $k$ in $n$ trials with interval $[p_L, p_U]$. Where a letter has two meanings ($\mathbf{R}$ is a rotation or a measurement covariance, $\mathbf{q}$ a quaternion or joint vector, $\mathbf{A}$ a system, allocation or distortion matrix, $\mathbf{z}$ a measurement or a learned feature, $\mu$ a friction coefficient or an encoder, $\tau$ a torque, a flow time or a threshold, $k$ a time step, chunk length or success count, $\beta$ a temperature, an error rate or a logging policy), each lesson says which it uses.

### 24. System design and reliability
QPS, RTT, RPM and TPM, availability nines, SLI, SLO, error budget and burn rate, RPO, RTO, quorum $R + W > N$, replication factor, erasure code $(k, m)$, Bloom filter false-positive rate and $k^* = \frac{m}{n}\ln 2$, HyperLogLog standard error, count-min $(\varepsilon, \delta)$, BM25 $k_1$ and $b$, $\operatorname{idf}$, MRR, NDCG@$k$, RRF, recall@$k$, PSI, Lamport and vector clocks.

## Decoded formulas

Alongside symbol entries, the library holds full decodings of formulas learners meet repeatedly. Each uses the method of `ai-research-methods/decoding-an-equation` (reading, types and shapes, scope, plain-language translation, tiny example, role). Planned set:

1. Bayes' rule for a posterior over parameters
2. Expectation and variance identities
3. Multivariate Gaussian density
4. Least-squares normal equations
5. Gradient descent update
6. Adam update with bias correction
7. Softmax and log-sum-exp
8. Cross-entropy and its gradient with softmax
9. KL divergence and the Gaussian KL closed form
10. Mutual information
11. Backpropagation error recursion
12. Batch, layer and RMS normalisation
13. Scaled dot-product attention with a causal mask
14. Multi-head attention
15. Rotary position embedding
16. Compute-optimal scaling law
17. The evidence lower bound
18. Diffusion forward marginal and noise-prediction loss
19. Classifier-free guidance
20. Bellman optimality equation
21. Policy gradient theorem
22. Generalised advantage estimation
23. PPO clipped objective
24. KL-regularised RLHF objective
25. DPO loss
26. LoRA update
27. Roofline bound
28. KV-cache memory
29. Ring all-reduce cost
30. Speculative decoding expected tokens
31. Kalman gain and update
32. BM25 score

<!-- prettier-ignore-end -->
