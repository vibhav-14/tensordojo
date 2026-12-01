# Reinforcement Learning

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Learn · Slug: `reinforcement-learning`

## Summary

How agents learn to act from reward. The course builds from bandits and Markov decision processes through dynamic programming, Monte Carlo and temporal-difference learning to deep value-based and policy-gradient methods, actor-critic algorithms and proximal policy optimisation. It then covers model-based, offline and imitation learning, which robotics relies on, and finishes with reinforcement learning for language models: KL-regularised policy optimisation, group-relative methods and verifiable rewards. Learners implement each core algorithm on small environments where its behaviour can be seen.

## Prerequisites

- `mathematics-for-machine-learning`: expectation, conditional expectation, Markov chains, Monte Carlo estimation and importance sampling, gradients and stochastic gradient descent.
- `deep-learning-foundations`, modules 1-3, for the deep RL module.
- `transformers-and-language-models`, modules 1-3 and lesson `supervised-fine-tuning`, for module 4.

## Modules

1. Foundations of sequential decisions (5 lessons)
2. Learning from experience (4)
3. Reinforcement learning with neural networks (7)
4. Reinforcement learning for language models (3)

---

## Module 1: Foundations of sequential decisions

Module slug: `rl-foundations`. Goal: formalise sequential decision-making and solve small problems exactly.

#### 1.1 `the-rl-problem` — Agents, environments and rewards
- **Objective:** Describe reinforcement learning as an agent interacting with an environment through states, actions and rewards, and distinguish it from supervised learning. Use a standard environment interface to run episodes.
- **Concepts:** agent-environment loop; observations, actions, rewards; episodes and continuing tasks; returns; policies; exploration versus exploitation; delayed credit assignment; environment interfaces (reset, step) and RL tooling in frameworks.
- **Prerequisites:** `machine-learning-fundamentals/what-is-machine-learning`, `mathematics-for-machine-learning/expectation`
- **Practice:** none (orientation lesson)
- **Labs:** `gridworld-values` (manual-play mode)
- **Notation:** $s_t$, $a_t$, $r_{t+1}$, $\pi(a \mid s)$, $G_t$
- **Length:** 20 min

#### 1.2 `multi-armed-bandits` — Bandits and the exploration problem
- **Objective:** Balance exploration and exploitation in multi-armed bandits with epsilon-greedy, upper confidence bounds and Thompson sampling, and compare them by regret.
- **Concepts:** action-value estimates; incremental means; epsilon-greedy; optimistic initialisation; UCB; Thompson sampling with beta posteriors; regret; contextual bandits in outline (recommendation, A/B testing).
- **Prerequisites:** `the-rl-problem`, `mathematics-for-machine-learning/bayesian-inference`
- **Practice:** new problem idea: `ucb-select` (choose an arm by the UCB1 rule)
- **Labs:** `bandit-arena`
- **Notation:** $Q(a)$, $N(a)$, $a_t = \arg\max_a\left[Q(a) + c\sqrt{\frac{\ln t}{N(a)}}\right]$
- **Length:** 25 min

#### 1.3 `markov-decision-processes` — Markov decision processes
- **Objective:** Model environments as Markov decision processes with transition and reward functions and a discount factor, and define returns, policies and value functions.
- **Concepts:** Markov property; transition probabilities; reward functions; discounting and its interpretation; finite and infinite horizons; deterministic and stochastic policies; state-value and action-value functions; partial observability in outline.
- **Prerequisites:** `multi-armed-bandits`, `mathematics-for-machine-learning/markov-chains`
- **Practice:** new problem idea: `discounted-returns` (returns at every step of an episode)
- **Labs:** `gridworld-values` (MDP editor)
- **Notation:** $(\mathcal{S}, \mathcal{A}, P, R, \gamma)$, $V^\pi(s)$, $Q^\pi(s, a)$, $G_t = \sum_k\gamma^k r_{t+k+1}$
- **Length:** 25 min

#### 1.4 `bellman-equations` — Bellman equations
- **Objective:** Derive the Bellman expectation and optimality equations, and use them to evaluate a policy and characterise optimal policies.
- **Concepts:** recursive decomposition of value; Bellman expectation equations for $V$ and $Q$; Bellman optimality equations; optimal value functions and greedy policies; policy evaluation as a linear system; advantage function.
- **Prerequisites:** `markov-decision-processes`, `mathematics-for-machine-learning/conditional-expectation`
- **Practice:** none
- **Labs:** `gridworld-values` (one Bellman backup at a time)
- **Notation:** $V^\pi(s) = \sum_a\pi(a \mid s)\sum_{s'}P(s' \mid s, a)[R + \gamma V^\pi(s')]$, $A^\pi(s, a) = Q^\pi - V^\pi$, $V^*$, $Q^*$
- **Length:** 25 min

#### 1.5 `dynamic-programming` — Policy and value iteration
- **Objective:** Solve known MDPs with iterative policy evaluation, policy iteration and value iteration, and understand why they converge.
- **Concepts:** iterative policy evaluation; policy improvement theorem; policy iteration; value iteration; contraction and convergence; generalised policy iteration; the curse of dimensionality.
- **Prerequisites:** `bellman-equations`
- **Practice:** new problem idea: `value-iteration` (optimal values for a small tabular MDP)
- **Labs:** `gridworld-values`
- **Notation:** $V_{k+1}(s) = \max_a\sum_{s'}P(s' \mid s, a)[R + \gamma V_k(s')]$
- **Length:** 25 min

---

## Module 2: Learning from experience

Module slug: `learning-from-experience`. Goal: learn values and policies from sampled interaction without a model of the environment.

#### 2.1 `monte-carlo-methods` — Monte Carlo prediction and control
- **Objective:** Estimate value functions by averaging sampled returns, and improve policies with Monte Carlo control under epsilon-soft exploration and off-policy importance sampling.
- **Concepts:** first-visit and every-visit estimation; Monte Carlo control; exploring starts and epsilon-soft policies; on-policy versus off-policy; importance sampling ratios; high variance of returns.
- **Prerequisites:** `dynamic-programming`, `mathematics-for-machine-learning/monte-carlo`
- **Practice:** new problem idea: `mc-value-estimate` (first-visit value estimates from episodes)
- **Labs:** `gridworld-values` (sampled-episode mode)
- **Notation:** $\rho_{t:T} = \prod_k\frac{\pi(a_k \mid s_k)}{b(a_k \mid s_k)}$
- **Length:** 25 min

#### 2.2 `temporal-difference-learning` — Temporal-difference learning
- **Objective:** Update value estimates from single transitions by bootstrapping, compare TD with Monte Carlo in bias and variance, and extend to multi-step returns and eligibility traces.
- **Concepts:** TD(0) update; TD error; bootstrapping; bias-variance trade-off; n-step returns; lambda-returns and eligibility traces in outline.
- **Prerequisites:** `monte-carlo-methods`
- **Practice:** new problem idea: `td0-update` (apply TD(0) updates over a list of transitions)
- **Labs:** `gridworld-values` (TD mode)
- **Notation:** $\delta_t = r_{t+1} + \gamma V(s_{t+1}) - V(s_t)$, $G_t^{(n)}$, $G_t^\lambda$
- **Length:** 25 min

#### 2.3 `q-learning-and-sarsa` — Q-learning and SARSA
- **Objective:** Learn action values with on-policy SARSA and off-policy Q-learning, explain their different behaviour near risky states, and recognise maximisation bias and double learning.
- **Concepts:** SARSA update; Q-learning update; on-policy versus off-policy control; behaviour versus target policy; maximisation bias and double Q-learning; expected SARSA; convergence conditions in outline.
- **Prerequisites:** `temporal-difference-learning`
- **Practice:** new problem idea: `q-learning-update` (one tabular Q-learning update)
- **Labs:** `gridworld-values` (cliff-walk preset comparing SARSA and Q-learning)
- **Notation:** $Q(s, a) \leftarrow Q(s, a) + \alpha[r + \gamma\max_{a'}Q(s', a') - Q(s, a)]$
- **Length:** 25 min

#### 2.4 `function-approximation` — Value function approximation
- **Objective:** Replace tables with parameterised value functions, train them with semi-gradient methods, and understand the instability that arises when bootstrapping, off-policy learning and function approximation combine.
- **Concepts:** feature-based linear value functions; semi-gradient TD; generalisation across states; tile coding in outline; the deadly triad; target networks preview.
- **Prerequisites:** `q-learning-and-sarsa`, `machine-learning-fundamentals/linear-regression-gradient-descent`
- **Practice:** `linear-regression-gd-step`
- **Labs:** idea: a continuous 1D state space where a linear value estimate is fitted from TD targets, with divergence shown in an off-policy setting
- **Notation:** $\hat{V}(s; \mathbf{w}) = \mathbf{w}^\top\boldsymbol{\phi}(s)$
- **Length:** 25 min

---

## Module 3: Reinforcement learning with neural networks

Module slug: `deep-rl`. Goal: combine neural networks with RL to solve high-dimensional problems.

#### 3.1 `deep-q-networks` — Deep Q-networks
- **Objective:** Train a neural network to approximate action values from raw observations, stabilised with experience replay and target networks, and apply standard improvements.
- **Concepts:** Q-network; experience replay buffers; target networks; Huber loss on TD errors; epsilon schedules; double DQN; duelling architectures and prioritised replay in outline.
- **Prerequisites:** `function-approximation`, `deep-learning-foundations/training-loop-anatomy`
- **Practice:** new problem idea: `dqn-targets` (TD targets for a batch with terminal flags)
- **Labs:** idea: a replay buffer visualisation sampling transitions while a small Q-network's values update on a gridworld
- **Notation:** $y = r + \gamma\max_{a'}Q(s', a'; \theta^-)$, $\theta^-$
- **Length:** 30 min

#### 3.2 `policy-gradients` — Learning a policy directly with score-function gradients
- **Objective:** Derive the policy gradient theorem with the log-derivative trick, implement REINFORCE, and reduce its variance with baselines and reward-to-go.
- **Concepts:** parameterised stochastic policies; log-derivative (score function) trick; REINFORCE; reward-to-go; baselines; variance reduction; softmax and Gaussian policies.
- **Prerequisites:** `deep-q-networks`, `mathematics-for-machine-learning/monte-carlo`
- **Practice:** `stable-softmax`; new problem idea: `reinforce-loss` (policy-gradient surrogate loss from log-probabilities and returns)
- **Labs:** idea: a two-action policy whose probabilities shift after each sampled episode, with and without a baseline
- **Notation:** $\nabla_\theta J(\theta) = \mathbb{E}_\pi[\nabla_\theta\log\pi_\theta(a_t \mid s_t)\,G_t]$
- **Length:** 30 min

#### 3.3 `actor-critic` — Actor-critic methods and advantage estimation
- **Objective:** Combine a policy (actor) with a learned value function (critic), estimate advantages with TD errors and generalised advantage estimation, and run synchronous parallel actors.
- **Concepts:** actor and critic; advantage estimates; generalised advantage estimation and its lambda trade-off; entropy bonuses; synchronous advantage actor-critic; shared versus separate networks.
- **Prerequisites:** `policy-gradients`, `temporal-difference-learning`
- **Practice:** new problem idea: `gae` (generalised advantage estimates for a trajectory)
- **Labs:** idea: an advantage timeline along a trajectory with a lambda slider showing bias and variance
- **Notation:** $\hat{A}_t^{\text{GAE}} = \sum_l(\gamma\lambda)^l\delta_{t+l}$, $\mathcal{H}(\pi)$
- **Length:** 30 min

#### 3.4 `proximal-policy-optimisation` — Trust regions and proximal policy optimisation
- **Objective:** Explain why large policy updates are destructive, derive trust-region and clipped surrogate objectives with importance ratios, and implement proximal policy optimisation with its practical details.
- **Concepts:** importance ratio between new and old policies; surrogate objective; trust regions and KL constraints; clipped objective; multiple epochs per batch; value loss and entropy terms; advantage normalisation; common implementation details.
- **Prerequisites:** `actor-critic`, `mathematics-for-machine-learning/kl-divergence`
- **Practice:** new problem idea: `ppo-clip-loss` (clipped surrogate loss from ratios and advantages)
- **Labs:** idea: plot the clipped objective as a function of the ratio for positive and negative advantages
- **Notation:** $r_t(\theta) = \frac{\pi_\theta(a_t \mid s_t)}{\pi_{\theta_{\text{old}}}(a_t \mid s_t)}$, $L^{\text{CLIP}} = \mathbb{E}[\min(r_t\hat{A}_t, \operatorname{clip}(r_t, 1 - \epsilon, 1 + \epsilon)\hat{A}_t)]$
- **Length:** 35 min

#### 3.5 `continuous-control` — Continuous control
- **Objective:** Act in continuous action spaces with Gaussian policies and deterministic or entropy-regularised off-policy actor-critics, and choose an algorithm for a control task.
- **Concepts:** Gaussian policies and squashing; deterministic policy gradients; twin critics and target smoothing; maximum-entropy RL and automatic temperature tuning; sample efficiency of off-policy methods; reward shaping for control.
- **Prerequisites:** `proximal-policy-optimisation`
- **Practice:** none
- **Labs:** idea: a pendulum swing-up with a learned policy, comparing on-policy and off-policy learning curves
- **Notation:** $\mu_\theta(s)$, $J = \mathbb{E}[\sum_t r_t + \alpha\mathcal{H}(\pi(\cdot \mid s_t))]$
- **Length:** 25 min

#### 3.6 `model-based-rl` — Model-based reinforcement learning
- **Objective:** Learn a model of environment dynamics and use it to plan or to generate imagined experience, and understand how model errors compound.
- **Concepts:** learned dynamics and reward models; planning with a model (random shooting, cross-entropy method, tree search); imagined rollouts; latent world models; compounding errors; search with learned models for games.
- **Prerequisites:** `continuous-control`
- **Practice:** none
- **Labs:** idea: a learned dynamics model whose predicted rollout drifts from the true trajectory as horizon grows
- **Notation:** $\hat{s}_{t+1} = f_\phi(s_t, a_t)$
- **Length:** 25 min

#### 3.7 `imitation-and-offline-rl` — Imitation learning and offline RL
- **Objective:** Learn policies from demonstrations with behaviour cloning and interactive correction, and from fixed datasets with offline RL, handling distribution shift and out-of-distribution actions.
- **Concepts:** behaviour cloning as supervised learning; compounding errors and covariate shift; dataset aggregation with expert relabelling; inverse RL in outline; offline RL and extrapolation error; conservative and constrained value estimates.
- **Prerequisites:** `model-based-rl`
- **Practice:** none
- **Labs:** idea: a driving track where a cloned policy drifts off the demonstrated path, then recovers after corrective data is added
- **Notation:** $\mathcal{D} = \{(s, a^*)\}$, $\pi_\beta$
- **Length:** 25 min

---

## Module 4: Reinforcement learning for language models

Module slug: `rl-for-language-models`. Goal: understand and implement the policy-optimisation methods used to align and train reasoning in language models.

#### 4.1 `language-models-as-policies` — Language models as policies
- **Objective:** Frame text generation as a sequential decision process with tokens as actions, define sequence-level rewards with a KL penalty to a reference model, and implement token-level PPO for a language model.
- **Concepts:** states as prefixes and actions as tokens; sparse sequence-level rewards; per-token KL penalty; reference and value models; token-level advantages; memory cost of policy, reference, reward and value models; KL estimators.
- **Prerequisites:** `proximal-policy-optimisation`, `transformers-and-language-models/supervised-fine-tuning`
- **Practice:** new problem idea: `kl-penalised-rewards` (per-token rewards with a KL penalty and final score)
- **Labs:** idea: a generated response with per-token KL and reward contributions coloured
- **Notation:** $r_t = -\beta\log\frac{\pi_\theta(y_t \mid x, y_{<t})}{\pi_{\text{ref}}(y_t \mid x, y_{<t})} + \mathbb{1}[t = T]\,r(x, y)$
- **Length:** 30 min

#### 4.2 `group-relative-policy-optimisation` — Group-relative policy optimisation
- **Objective:** Replace a learned value function with advantages computed relative to a group of sampled responses per prompt, compare token-level and sequence-level importance ratios, and implement the loss.
- **Concepts:** group sampling per prompt; normalised group advantages; removing the critic; token-level versus sequence-level ratios and clipping; length normalisation biases; KL handling; stability at scale and for mixture-of-experts models.
- **Prerequisites:** `language-models-as-policies`, `transformers-and-language-models/rlhf`
- **Practice:** new problem idea: `group-advantages` (normalised advantages for groups of rewards)
- **Labs:** idea: a group of sampled answers with rewards, showing each answer's advantage and the resulting probability updates
- **Notation:** $\hat{A}_i = \frac{r_i - \operatorname{mean}(\mathbf{r})}{\operatorname{std}(\mathbf{r})}$, $G$ (group size)
- **Length:** 30 min

#### 4.3 `verifiable-rewards` — Verifiable rewards and reward hacking
- **Objective:** Design rewards from automatic verifiers such as answer checkers and unit tests, build curricula of tasks, and detect and prevent reward hacking and degenerate behaviours.
- **Concepts:** outcome verifiers (exact match, numeric tolerance, unit tests); format rewards; partial credit; difficulty filtering and curricula; reward hacking examples (test tampering, format gaming); monitoring response length and entropy; process supervision in outline.
- **Prerequisites:** `group-relative-policy-optimisation`
- **Practice:** new problem idea: `math-answer-verifier` (normalise and compare final numeric answers with tolerance)
- **Labs:** idea: a set of candidate responses where the learner tightens a verifier and sees which hacks still score
- **Notation:** $r(x, y) \in \{0, 1\}$
- **Length:** 25 min

<!-- prettier-ignore-end -->
