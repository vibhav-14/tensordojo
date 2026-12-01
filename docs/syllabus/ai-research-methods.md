# AI Research Methods

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Learn · Slug: `ai-research-methods`

## Summary

How to read, reproduce, run and write machine-learning research. The course teaches a reliable method for reading papers, a systematic way to decode the mathematics in them (types, shapes, operator scope, plain-language translation, tiny numeric examples), and the experimental discipline that separates real results from noise: baselines, ablations, seeds, statistics and honest benchmarks. Learners reproduce a published result at small scale, then write it up and release it. A final module surveys the active research frontier; those lessons are written around durable questions rather than specific systems and are reviewed every year.

## Prerequisites

- `mathematics-for-machine-learning`, modules 1, 2, 9 and 11-13 at least; the notation library is used throughout.
- `deep-learning-foundations` modules 1-3, and `transformers-and-language-models` modules 1-4 for the frontier module.
- The `ml-engineering-and-mlops` lessons on version control and experiment tracking are helpful but not required.

## Modules

1. Reading papers (5 lessons)
2. Decoding the mathematics of papers (6)
3. Designing experiments (6)
4. Reproducing results (3)
5. Writing and sharing research (3)
6. The research frontier (7)

---

## Module 1: Reading papers

Module slug: `reading-papers`. Goal: read a paper efficiently and judge what it actually shows.

#### 1.1 `anatomy-of-a-paper` — How an ML paper is put together
- **Objective:** Identify the job of each part of a typical ML paper, from abstract and introduction through method, experiments and appendix, and know where to look for the claim, the evidence and the caveats.
- **Concepts:** abstract and contribution list; related work; method and its notation section; experimental setup; results tables; ablations; limitations; appendices and supplementary code; workshop, conference, journal and preprint differences.
- **Prerequisites:** `mathematics-for-machine-learning/how-to-read-maths`
- **Practice:** none (orientation lesson)
- **Labs:** idea: an annotated skeleton paper where each section explains its purpose on hover
- **Notation:** none new
- **Length:** 15 min

#### 1.2 `three-pass-reading` — Reading a paper in passes
- **Objective:** Apply a multi-pass reading strategy that moves from a quick survey to a full understanding, and produce a one-paragraph summary, a list of questions and a decision on whether to go deeper.
- **Concepts:** first pass (title, abstract, figures, conclusions); second pass (method and results, skipping proofs); third pass (re-derive and re-implement mentally); note-taking templates; when to stop.
- **Prerequisites:** `anatomy-of-a-paper`
- **Practice:** none
- **Labs:** idea: a reading tracker that records each pass's summary and open questions
- **Notation:** none new
- **Length:** 15 min

#### 1.3 `finding-and-triaging-papers` — Finding and triaging papers
- **Objective:** Find relevant work through preprint servers, citation graphs, surveys and code repositories, and triage a large reading list into what to skim, read and reproduce.
- **Concepts:** preprint servers and listing feeds; search engines for papers; forward and backward citation chasing; survey papers; benchmark leaderboards with linked code; reading groups; signal versus hype; maintaining a personal paper library.
- **Prerequisites:** `three-pass-reading`
- **Practice:** none
- **Labs:** idea: a small citation graph the learner expands from a seed paper, marking nodes to read
- **Notation:** none new
- **Length:** 15 min

#### 1.4 `reading-results` — Reading figures, tables and results
- **Objective:** Extract what a results table or figure really supports, checking axes, baselines, units, error bars and the number of runs, and spot common presentation choices that exaggerate gains.
- **Concepts:** log versus linear axes; truncated axes; error bars and what they represent; bold-the-best conventions; compute-matched comparisons; cherry-picked qualitative samples; scaling plots; per-benchmark versus averaged results.
- **Prerequisites:** `finding-and-triaging-papers`, `mathematics-for-machine-learning/confidence-intervals`
- **Practice:** none
- **Labs:** `eval-confidence` (is this table difference real?)
- **Notation:** $\pm$, $\sigma$, SEM
- **Length:** 20 min

#### 1.5 `critical-reading` — Reading critically
- **Objective:** Evaluate whether a paper's evidence supports its claims, identifying confounds, missing baselines, untuned comparisons, leakage and over-generalisation, and write a constructive review.
- **Concepts:** claim-evidence mapping; strong baselines and tuning parity; confounded comparisons; test-set reuse and contamination; statistical significance; scope of claims; reviewer checklists; constructive critique.
- **Prerequisites:** `reading-results`, `machine-learning-fundamentals/evaluation-pitfalls`
- **Practice:** none
- **Labs:** idea: a short fictional paper with planted flaws for the learner to find
- **Notation:** none new
- **Length:** 25 min

---

## Module 2: Decoding the mathematics of papers

Module slug: `paper-mathematics`. Goal: turn any equation in an ML paper into understanding and code.

#### 2.1 `decoding-an-equation` — A method for decoding an equation
- **Objective:** Decode an unfamiliar equation step by step: say it aloud, identify every symbol's type and shape, find the scope of each operator, translate it into plain language, work a tiny numeric example and state the equation's role in the paper.
- **Concepts:** pronunciation; symbol inventory; types (scalar, vector, matrix, set, function, distribution); shapes; operator scope; plain-language translation; a two-number example; role in the paper (definition, objective, update rule, bound, assumption).
- **Prerequisites:** `critical-reading`, `mathematics-for-machine-learning/sums-and-products`
- **Practice:** none
- **Labs:** `paper-equation-decoder`
- **Notation:** uses the full notation library
- **Length:** 25 min

#### 2.2 `notation-conventions` — Notation conventions in ML papers
- **Objective:** Recognise the typographic and naming conventions ML papers use, including bold, calligraphic and blackboard letters, hats, bars, tildes, stars and primes, and conventional meanings of Greek letters.
- **Concepts:** typographic classes and what they signal; decorations (estimate, mean, perturbed, optimal, next); conventional Greek letters (learning rate, regularisation weight, parameters, discount, noise); index conventions; overloaded and inconsistent notation across papers.
- **Prerequisites:** `decoding-an-equation`
- **Practice:** none
- **Labs:** `paper-equation-decoder` (symbol quiz mode)
- **Notation:** $\hat{x}$, $\bar{x}$, $\tilde{x}$, $x^*$, $x'$, $\mathbf{x}$, $\mathcal{X}$, $\mathbb{E}$, $\theta$, $\eta$, $\lambda$, $\gamma$, $\epsilon$
- **Length:** 20 min

#### 2.3 `types-and-shapes` — Types and tensor shapes of every term
- **Objective:** Annotate every term of an equation with its type and tensor shape, use shape consistency to catch misreadings, and resolve implicit batch and broadcast conventions.
- **Concepts:** shape annotation; implicit batch dimensions; broadcasting in equations; row versus column vector conventions; transposes that only make sense one way; shape-checking as a proof-reading tool.
- **Prerequisites:** `notation-conventions`, `mathematics-for-machine-learning/tensors-and-shapes`
- **Practice:** `cosine-similarity-matrix`
- **Labs:** `paper-equation-decoder` (shape annotation); `shape-tracer`
- **Notation:** $\mathbb{R}^{B \times T \times d}$
- **Length:** 20 min

#### 2.4 `operator-scope` — Sums, expectations and what they bind
- **Objective:** Determine the scope of sums, products, expectations, maxima and gradients in an equation, including subscripted distributions and nested expectations, and rewrite ambiguous expressions unambiguously.
- **Concepts:** bound and free variables; scope of $\sum$, $\prod$, $\mathbb{E}$, $\max$, $\nabla$; subscripted expectations and sampling distributions; nested expectations; conditioning bars; stop-gradient and what is held fixed.
- **Prerequisites:** `types-and-shapes`, `mathematics-for-machine-learning/expectation`
- **Practice:** none
- **Labs:** `paper-equation-decoder` (scope highlighting)
- **Notation:** $\mathbb{E}_{x \sim p}[\cdot]$, $\mathbb{E}_{x}\mathbb{E}_{y \mid x}[\cdot]$, $\nabla_\theta$, $\operatorname{sg}$
- **Length:** 20 min

#### 2.5 `classic-equations-decoded` — A casebook of decoded equations
- **Objective:** Apply the decoding method to a set of equations every ML engineer meets, such as attention, Bayes' rule, KL divergence, the Adam update, the ELBO, the PPO and DPO objectives, rotary embeddings, the roofline bound and ring all-reduce cost.
- **Concepts:** full decodings with types, shapes, scope, translation, a tiny example and role; recognising families of equations; reusing decodings to read new papers faster.
- **Prerequisites:** `operator-scope`, `mathematics-for-machine-learning/kl-divergence`, `mathematics-for-machine-learning/adaptive-optimisers`
- **Practice:** `stable-softmax`
- **Labs:** `paper-equation-decoder` (casebook)
- **Notation:** cross-references to notation categories for each equation
- **Length:** 40 min

#### 2.6 `equation-to-code` — From equation to code
- **Objective:** Translate an equation into vectorised NumPy or framework code, test the implementation against a slow literal version and hand-computed values, and handle numerical stability.
- **Concepts:** literal loop implementation as a reference; vectorisation; einsum translation; numerical stability rewrites (log-space, max-shift); unit tests with tiny inputs; property tests (symmetry, normalisation).
- **Prerequisites:** `classic-equations-decoded`, `deep-learning-foundations/vectorisation-and-einsum`
- **Practice:** `stable-softmax`; `binary-cross-entropy`; `cosine-similarity-matrix`
- **Labs:** idea: an equation on one side and code on the other, with linked highlighting between terms and lines
- **Notation:** none new
- **Length:** 30 min

---

## Module 3: Designing experiments

Module slug: `experiment-design`. Goal: run experiments whose conclusions survive scrutiny.

#### 3.1 `research-questions` — Research questions and hypotheses
- **Objective:** Turn a vague idea into a falsifiable hypothesis with a predicted outcome, identify what result would change your mind, and scope a project to available compute.
- **Concepts:** questions versus hypotheses; falsifiability; predicted effect sizes; scoping to compute and time; prior work search; kill criteria; research logs.
- **Prerequisites:** `equation-to-code`
- **Practice:** none
- **Labs:** idea: a hypothesis worksheet that checks for a measurable outcome and a falsifying result
- **Notation:** none new
- **Length:** 15 min

#### 3.2 `baselines-and-ablations` — Baselines and ablations
- **Objective:** Choose strong, fairly tuned baselines and design ablations that isolate the contribution of each component of a method.
- **Concepts:** trivial, standard and strong baselines; tuning parity; compute-matched comparisons; component ablations; add-one-in versus leave-one-out; interaction effects; reporting negative results.
- **Prerequisites:** `research-questions`
- **Practice:** none
- **Labs:** idea: a method with four components where the learner chooses ablation runs within a budget and sees which conclusions are supported
- **Notation:** none new
- **Length:** 20 min

#### 3.3 `experimental-controls` — Controls, confounders and fair comparisons
- **Objective:** Control everything except the variable under study, including data order, hyperparameters, compute and code paths, and recognise hidden confounders in ML experiments.
- **Concepts:** independent and dependent variables; controlled factors; hidden confounders (data order, tokenisation, evaluation prompts, hardware non-determinism); hyperparameter sensitivity sweeps; pre-registration of analysis plans.
- **Prerequisites:** `baselines-and-ablations`, `mathematics-for-machine-learning/confounding-and-causality`
- **Practice:** none
- **Labs:** idea: two training curves that look different until the learner aligns a hidden confounder
- **Notation:** none new
- **Length:** 20 min

#### 3.4 `seeds-and-significance` — Random seeds, variance and statistical significance
- **Objective:** Measure run-to-run variance across seeds, report means with uncertainty, and use appropriate statistical tests to decide whether an improvement is real.
- **Concepts:** sources of randomness; seed variance; number of runs; confidence intervals across seeds; paired comparisons; bootstrap over evaluation items; multiple comparisons in sweeps; reporting standards.
- **Prerequisites:** `experimental-controls`, `mathematics-for-machine-learning/comparing-models`
- **Practice:** `accuracy-score`
- **Labs:** `eval-confidence` (seed-variance mode)
- **Notation:** $\bar{x} \pm t_{n-1}\frac{s}{\sqrt{n}}$
- **Length:** 25 min

#### 3.5 `benchmarks-and-evaluation-design` — Benchmarks and evaluation design
- **Objective:** Choose or build evaluations that measure the capability in question, avoid contamination and saturation, and report results with enough detail to be reproduced.
- **Concepts:** construct validity; benchmark saturation; contamination and its detection; held-out and private test sets; prompt and format sensitivity; evaluation harness choices; human evaluation design; reporting evaluation settings.
- **Prerequisites:** `seeds-and-significance`, `transformers-and-language-models/evaluating-language-models`
- **Practice:** none
- **Labs:** `eval-confidence` (benchmark size planner)
- **Notation:** none new
- **Length:** 25 min

#### 3.6 `research-compute-and-tracking` — Managing compute and experiments
- **Objective:** Budget compute for a research project, organise sweeps, track every run's code, configuration, data and results, and keep a project reproducible as it grows.
- **Concepts:** compute budgets and GPU-hour estimates; small-scale first; sweep design; experiment tracking tools; configuration management; versioning code and data per run; naming and tagging runs; research notebooks versus scripts.
- **Prerequisites:** `benchmarks-and-evaluation-design`, `transformers-and-language-models/training-compute-and-memory`
- **Practice:** none
- **Labs:** idea: a sweep planner estimating total GPU-hours from grid size, model size and tokens per run
- **Notation:** none new
- **Length:** 20 min

---

## Module 4: Reproducing results

Module slug: `reproducing-results`. Goal: reproduce a published result and learn from where it differs.

#### 4.1 `reproducing-a-paper` — Reproducing a paper end to end
- **Objective:** Plan and execute a reproduction: extract every detail needed from the paper and its code, choose a feasible scale, implement, run, and compare results against the reported numbers.
- **Concepts:** reproduction versus replication; extracting hyperparameters, data processing and evaluation details; reading reference code; planning at reduced scale; defining success criteria in advance; documenting deviations.
- **Prerequisites:** `research-compute-and-tracking`
- **Practice:** none
- **Labs:** idea: a reproduction checklist that flags missing details as the learner fills it in from a paper
- **Notation:** none new
- **Length:** 30 min

#### 4.2 `debugging-a-reproduction` — When the numbers do not match
- **Objective:** Systematically find why a reproduction underperforms, by checking data, preprocessing, initialisation, optimisation, evaluation and unreported tricks, and decide when a gap is acceptable.
- **Concepts:** differential debugging against reference code; checking intermediate activations; unit-testing components; evaluation mismatches; unreported details (warmup, augmentation, tokenisation); variance versus real gaps; contacting authors.
- **Prerequisites:** `reproducing-a-paper`, `deep-learning-foundations/debugging-training`
- **Practice:** none
- **Labs:** idea: a reproduction gap with a list of candidate causes, where each check reveals evidence for or against
- **Notation:** none new
- **Length:** 25 min

#### 4.3 `small-scale-proxies` — Small-scale proxies for large experiments
- **Objective:** Design small experiments that predict large-scale behaviour, using tiny models, scaling sweeps and synthetic tasks, and know when small-scale results fail to transfer.
- **Concepts:** tiny model sweeps; hyperparameter transfer across width; scaling-law extrapolation; synthetic and toy tasks; compute-efficient ablations; failure of transfer at scale.
- **Prerequisites:** `debugging-a-reproduction`, `transformers-and-language-models/scaling-laws`
- **Practice:** none
- **Labs:** `scaling-law-fitter` (extrapolation confidence)
- **Notation:** none new
- **Length:** 20 min

---

## Module 5: Writing and sharing research

Module slug: `writing-and-sharing`. Goal: communicate research clearly and release it responsibly.

#### 5.1 `writing-a-paper` — Drafting the paper
- **Objective:** Write a clear ML paper: a precise contribution statement, a readable method section with consistent notation, experiments that answer the stated questions, and an honest limitations section.
- **Concepts:** story and contribution; outline first; notation sections; writing the method so it can be implemented; experiments organised by question; related work positioning; limitations and broader impact; revision and feedback.
- **Prerequisites:** `small-scale-proxies`
- **Practice:** none
- **Labs:** idea: a paper outline builder that checks each claim in the introduction has a matching experiment
- **Notation:** none new
- **Length:** 30 min

#### 5.2 `presenting-results` — Figures, tables and talks
- **Objective:** Present results with figures and tables that are accurate and readable, choosing chart types, axes, error bars and highlighting deliberately, and turn a paper into a short talk or poster.
- **Concepts:** one message per figure; appropriate chart types; honest axes and scales; error bars and run counts; accessible colour; table formatting; talk and poster structure.
- **Prerequisites:** `writing-a-paper`
- **Practice:** none
- **Labs:** idea: a misleading chart that the learner fixes step by step
- **Notation:** none new
- **Length:** 20 min

#### 5.3 `releasing-and-publishing` — Releasing code and models and getting published
- **Objective:** Release reproducible code, data and model weights with appropriate licences and documentation, and navigate preprints, venues, peer review and rebuttals.
- **Concepts:** clean research code releases; environment pinning; model and dataset cards; licences for code, data and weights; responsible release decisions; preprints; conference and journal venues; peer review and rebuttals; open review.
- **Prerequisites:** `presenting-results`
- **Practice:** none
- **Labs:** idea: a release checklist with a licence chooser and a model-card template
- **Notation:** none new
- **Length:** 25 min

---

## Module 6: The research frontier

Module slug: `research-frontier`. Goal: understand the open questions in current ML research and keep up to date. These lessons are organised around durable questions and are reviewed every year.

#### 6.1 `frontier-scaling` — Scaling: what keeps working and what may not
- **Objective:** Summarise the evidence on scaling model size, data and compute, the open questions about data limits, synthetic data and inference-time scaling, and how to read new scaling claims critically.
- **Concepts:** pretraining scaling evidence; data constraints and repetition; synthetic data and its risks; inference-time compute as a new axis; measuring emergent capabilities; economic and energy constraints.
- **Prerequisites:** `releasing-and-publishing`, `transformers-and-language-models/scaling-laws`
- **Practice:** none
- **Labs:** `scaling-law-fitter`
- **Notation:** none new
- **Length:** 25 min

#### 6.2 `frontier-efficient-training` — Efficient training research
- **Objective:** Survey research that reduces the cost of training: low-precision formats, new optimisers, better data selection, architecture efficiency and distributed-systems advances.
- **Concepts:** low-precision training; optimiser research (second-order approximations, orthogonalised updates); data selection and curricula; mixture-of-experts efficiency; communication-efficient training; measuring efficiency fairly (wall-clock, FLOPs, tokens).
- **Prerequisites:** `frontier-scaling`, `transformers-and-language-models/distributed-training`
- **Practice:** none
- **Labs:** idea: a comparison chart where the learner switches the efficiency metric and sees rankings change
- **Notation:** none new
- **Length:** 25 min

#### 6.3 `frontier-rl-and-reasoning` — Reinforcement learning and reasoning
- **Objective:** Survey how reinforcement learning is used to train reasoning and agentic behaviour in language models, the role of verifiers and reward models, and open problems such as reward hacking, credit assignment and generalisation beyond verifiable domains.
- **Concepts:** RL with verifiable rewards; process versus outcome supervision; exploration in language space; long-horizon credit assignment; generalisation to unverifiable tasks; evaluation of reasoning faithfulness.
- **Prerequisites:** `frontier-efficient-training`, `reinforcement-learning/verifiable-rewards`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 6.4 `frontier-multimodal-and-world-models` — Multimodal and world models
- **Objective:** Survey models that perceive and generate across text, images, audio and video, and world models that predict how environments evolve, including their use in robotics and simulation.
- **Concepts:** unified multimodal tokenisation; native multimodal generation; video generation; world models for planning and simulation; embodied foundation models; evaluation challenges.
- **Prerequisites:** `frontier-rl-and-reasoning`, `transformers-and-language-models/multimodal-models`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 6.5 `frontier-alignment-and-safety` — Alignment and safety research
- **Objective:** Survey research on making models helpful, honest and harmless, including scalable oversight, interpretability, robustness to misuse, dangerous-capability evaluation and governance-relevant research.
- **Concepts:** specification and reward misspecification; scalable oversight; interpretability for safety; adversarial robustness and jailbreaks; deception and evaluation awareness; dangerous-capability evaluations; model welfare and other open questions in outline.
- **Prerequisites:** `frontier-multimodal-and-world-models`, `transformers-and-language-models/interpretability`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 25 min

#### 6.6 `frontier-agents` — Agents research
- **Objective:** Survey research on agents that plan, use tools and act over long horizons, including benchmarks, memory, multi-agent systems and the evaluation of autonomy.
- **Concepts:** tool-use and computer-use agents; long-horizon task benchmarks; memory architectures; self-improvement and learning from experience; multi-agent collaboration; measuring autonomy and reliability.
- **Prerequisites:** `frontier-alignment-and-safety`
- **Practice:** none
- **Labs:** `agent-trace-viewer`
- **Notation:** none new
- **Length:** 25 min

#### 6.7 `staying-current` — Staying current and building a research practice
- **Objective:** Build a sustainable habit for following research, with a curated set of sources, a reading cadence, a personal self-study plan and ways to contribute back.
- **Concepts:** curating sources (preprint feeds, newsletters, reading groups, researcher talks, code releases); reading cadence and triage; spaced re-reading; a self-study plan for language models; writing summaries; contributing to open source and reproductions.
- **Prerequisites:** `frontier-agents`
- **Practice:** none
- **Labs:** idea: a personal research-radar board grouping saved papers by theme and status
- **Notation:** none new
- **Length:** 15 min

<!-- prettier-ignore-end -->
