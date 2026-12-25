# Safety-Critical and Defence-Relevant Autonomy

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Robotics and autonomous systems · Slug: `safety-critical-autonomy`

## Scope

Copied verbatim from `workflow.md` (Phase C additions, item 2):

> Scope line for the last course: TensorDojo teaches the engineering that makes autonomous systems reliable, secure, verifiable and lawful. It does not teach weapon targeting, munition guidance, lethality, evading detection or countermeasures, or attack tactics, and content batches for this section get an extra review against that line.

How this syllabus keeps to it:

- **Example systems are civilian or generic**: warehouse robots, delivery and inspection drones, agricultural vehicles, search-and-rescue robots, robot arms beside people. No lesson, lab, sim or practice problem models a weapon, a munition, a target or an engagement.
- **Defence relevance comes only through assurance, security, human control and law**: how to show a system is safe, keep it under meaningful human control, protect it from interference, review it legally and control its export.
- **Spoofing and jamming appear only as threats to detect and defend against.** Sims inject them as fixed fault presets (a false position, a lost signal, a clock inconsistency) whose parameters are neither shown nor adjustable; no lesson explains how to generate, transmit or tune an interfering signal.
- **Detectors of deliberate interference or tampering are reported by false-alarm rate and detection delay on the sim's presets, and nothing else.** No lesson, sim or problem shows what would slip past one: no tables or plots of undetected drift rates, signals, tamper events or message patterns, and no search for an input that stays under a threshold. Missed-detection rates are taught only for ordinary faults (a stuck IMU, fog, an unfamiliar object).
- **Security is taught from the defender's side of the learner's own simulated system.** Attack categories are named so that they can be mitigated. No lesson gives exploitation steps, attack tools, or methods for getting past a protection on a real device, link, enclosure or fence.
- **Adversarial robustness is taught as evaluation and defence of the learner's own models**, on toy models inside the sim. The perturbations come from the sim's built-in evaluator, and learners never write or tune one. No lesson provides a working attack on a fielded system, and no lesson covers evading detection.
- Lessons that touch the line carry an extra **Scope** bullet saying what they leave out. It binds the lesson text, sim, problems, worked examples and links alike, and where an entry could be read two ways the narrower reading applies. Content batches for this course get the extra review the scope line requires.

## Summary

The engineering that lets autonomous systems be trusted around people: system safety (hazard analysis, FMEA, fault trees, safety cases), runtime assurance that catches unsafe commands and failing sensors, verification and validation of machine-learning components, robustness, cyber-security of robots, assurance frameworks and certification, testing in simulation and on ranges, and the human, ethical and legal side, including meaningful human control, international humanitarian law and export controls. Learners build monitors, safety filters and fault detectors in Python and watch them act in live 3-D scenes, then assemble the evidence into a safety case.

## Prerequisites

- `robotics-foundations/robot-safety`, `robotics-foundations/feedback-control-and-pid`, `robotics-foundations/state-space-control`.
- `state-estimation-and-sensor-fusion` modules 1-3 (consistency tests, gating, GNSS-inertial fusion) for the fault-detection and interference-detection lessons.
- `sensors-and-calibration` module 3 (GNSS quality) and module 6 (validating a calibration and watching it in service) for the degradation, tamper-detection and interference-detection lessons.
- `aerial-robotics-drones` modules 6 and 7 (failsafes, safe testing, simulation) for the link-security and testing lessons.
- `deep-learning-foundations/adversarial-examples`, `machine-learning-fundamentals/calibration`, `machine-learning-fundamentals/evaluation-pitfalls`, `production-ai-systems/red-teaming` for the ML assurance modules.
- `mathematics-for-machine-learning`: `conditional-probability`, `discrete-distributions`, `concentration-inequalities`, `hypothesis-testing`, `confidence-intervals`, `monte-carlo`, `convexity`. Individual lessons list exactly what they need.

## Conventions

Frames, transforms and quaternions follow the other robotics courses: $z$-up world, forward-left-up body, Hamilton scalar-first quaternions from body to world (see the robotics conventions in [notation.md](notation.md)).

## Modules

1. System safety engineering (6 lessons)
2. Runtime assurance (4)
3. Verification and validation of ML components (5)
4. Robustness and adversarial defence (4)
5. Security of robotic systems (6)
6. Assurance frameworks and testing (4)
7. Humans, ethics and law (6)

Simulations: every lesson embeds a live 3-D simulation (three.js, seeded and replayable), listed under **Labs** by its `sim-` key. All of them are defensive: they inject faults, degradations and interference as fixed presets and let the learner detect, contain and document them.

---

## Module 1: System safety engineering

Module slug: `system-safety-engineering`. Goal: find what can go wrong with an autonomous system and argue convincingly that it has been handled.

**Readings:**
- Leveson (2011), *Engineering a Safer World: Systems Thinking Applied to Safety*, MIT Press; open access from the publisher. Core. Safety as a control problem, and the basis of STPA.
- Leveson and Thomas (2018), *STPA Handbook*, MIT Partnership for Systems Approaches to Safety and Security; free for non-commercial use in unaltered form under its copyright notice (confirm the MIT-hosted link before a lesson cites it). Core. Step-by-step system-theoretic hazard analysis.
- Ericson (2015), *Hazard Analysis Techniques for System Safety*, 2nd edition, Wiley. Core. FMEA, fault trees and the other classical techniques in one place.
- Assurance Case Working Group (2021), *Goal Structuring Notation Community Standard*, version 3, document SCSC-141C, Safety-Critical Systems Club; free from scsc.uk. Core. The notation used for the safety-case lessons.

#### 1.1 `safety-and-autonomy` — Why autonomy changes safety engineering
- **Objective:** Explain what makes autonomous and learning-enabled systems harder to make safe than conventional machines, and map the course's disciplines (safety, V&V, security, human factors, law) onto one system.
- **Concepts:** safety, reliability and security as distinct properties; accidents from component failure versus unsafe interactions; open-world environments; learned components without full specifications; emergent behaviour; the scope of this course and why it stops where it does.
- **Prerequisites:** `robotics-foundations/robot-safety`
- **Practice:** none (orientation lesson)
- **Labs:** `sim-hazard-scenario-tour`: a warehouse with an autonomous forklift, people and racking; the learner replays short incidents (a sensor blind spot, a software timeout, a confused handover) and tags each as failure, interaction or human-factors problem.
- **Notation:** none new
- **Length:** 20 min

#### 1.2 `hazard-analysis` — Hazard analysis, including STPA
- **Objective:** Identify hazards of an autonomous system with preliminary hazard analysis and system-theoretic process analysis, and turn unsafe control actions into safety constraints.
- **Concepts:** losses, hazards and system boundaries; preliminary hazard lists; HAZOP guide words in outline; control structures; unsafe control actions (not given, given, wrong timing, wrong duration); loss scenarios; safety constraints and requirements.
- **Prerequisites:** `safety-and-autonomy`
- **Practice:** new problem idea: `unsafe-control-actions` (enumerate the four unsafe-control-action types for each control action and context in a table)
- **Labs:** `sim-stpa-control-loop`: the forklift's control structure is drawn above the 3-D warehouse; the learner selects a control action and context and sees each unsafe variant played out, then writes the constraint that prevents it.
- **Notation:** none new
- **Length:** 30 min

#### 1.3 `fmea-and-fault-trees` — FMEA and fault-tree analysis
- **Objective:** Analyse component failures bottom-up with FMEA and top-down with fault trees, compute top-event probabilities, and find minimal cut sets.
- **Concepts:** failure modes, effects and detection; severity, occurrence and detection ratings; risk priority and its limits; fault trees with AND and OR gates; minimal cut sets; common-cause failures; independence assumptions.
- **Prerequisites:** `hazard-analysis`, `mathematics-for-machine-learning/conditional-probability`
- **Practice:** new problem idea: `fault-tree-probability` (top-event probability of an AND/OR fault tree with independent basic events); new problem idea: `minimal-cut-sets` (minimal cut sets of a small fault tree)
- **Labs:** `sim-fault-tree`: a delivery drone's subsystems are highlighted in 3-D as the learner builds a fault tree for "uncontrolled descent"; toggling basic events shows which combinations reach the top event.
- **Notation:** $P(A \cup B) = P(A) + P(B) - P(A)P(B)$ (independent events)
- **Length:** 30 min

#### 1.4 `risk-and-safety-requirements` — Risk assessment and safety requirements
- **Objective:** Assess risk from severity and likelihood, decide what is acceptable, and allocate safety requirements and integrity levels to functions and components.
- **Concepts:** risk matrices and their pitfalls; tolerable risk and ALARP; integrity levels in outline; allocating requirements to hardware, software and procedures; derived requirements; traceability from hazard to requirement to test.
- **Prerequisites:** `fmea-and-fault-trees`
- **Practice:** new problem idea: `risk-class` (risk class for each hazard from a severity-likelihood matrix, and the hazards that need mitigation)
- **Labs:** `sim-risk-matrix`: hazards from the warehouse scenario sit on a risk matrix beside the 3-D scene; applying a mitigation (speed limit, light curtain, zone separation) moves the hazard and changes the replayed scenario.
- **Notation:** none new
- **Length:** 25 min

#### 1.5 `safety-architectures` — Safety architectures
- **Objective:** Design architectures that stay safe when a component fails: redundancy, diversity, monitors, watchdogs and a simple verified controller that can take over from a complex one.
- **Concepts:** redundancy and voting; diversity against common-cause faults; monitor-actuator patterns; watchdogs and heartbeats; the simplex architecture; fail-safe and fail-operational designs; emergency stops.
- **Prerequisites:** `risk-and-safety-requirements`, `robotics-foundations/feedback-control-and-pid`
- **Practice:** new problem idea: `majority-voter` (two-out-of-three voter with disagreement flags over sensor streams)
- **Labs:** `sim-simplex-switch`: a mobile robot driven by a complex (learned) controller with a simple safe controller and a switching rule; the learner injects controller faults and sees when and how smoothly the switch happens.
- **Notation:** none new
- **Length:** 30 min

#### 1.6 `safety-cases` — Safety cases
- **Objective:** Write a structured argument, backed by evidence, that a system is acceptably safe in a defined context, and critique weak arguments.
- **Concepts:** claims, arguments, evidence and context; goal structuring notation; assumptions and justifications; confidence arguments; common fallacies in safety arguments; keeping the case current as the system changes.
- **Prerequisites:** `safety-architectures`
- **Practice:** new problem idea: `undeveloped-goals` (find claims in a safety-case tree that have no supporting evidence or sub-argument)
- **Labs:** `sim-safety-case-evidence`: a delivery robot's safety case is shown as a tree beside its 3-D test runs; selecting a claim replays the test runs that support it, and removing evidence marks the branches it leaves unsupported.
- **Notation:** none new
- **Length:** 30 min

---

## Module 2: Runtime assurance

Module slug: `runtime-assurance`. Goal: catch unsafe behaviour while the system runs and recover from it.

**Readings:**
- Sha (2001), "Using simplicity to control complexity", *IEEE Software*. Core. The simplex idea behind runtime assurance.
- Ames, Coogan, Egerstedt, Notomista, Sreenath and Tabuada (2019), "Control barrier functions: theory and applications", European Control Conference, arXiv:1903.11199. Core. Safety filters that minimally modify a command.
- Alshiekh, Bloem, Ehlers, Könighofer, Niekum and Topcu (2018), "Safe reinforcement learning via shielding", AAAI, arXiv:1708.08611. Advanced. Shields that block unsafe actions of a learned policy.
- Isermann (2006), *Fault-Diagnosis Systems: An Introduction from Fault Detection to Fault Tolerance*, Springer, doi:10.1007/3-540-30368-5. Core. Residual-based fault detection.

#### 2.1 `runtime-monitors` — Runtime monitors
- **Objective:** Specify safety properties as checkable rules over signals, and build a runtime monitor that detects violations early enough to act.
- **Concepts:** invariants and safety properties; temporal properties in outline (always, eventually, within); monitors over signal traces; robustness margins; detection latency; monitor independence from what it monitors; logging monitor verdicts.
- **Prerequisites:** `safety-architectures`
- **Practice:** new problem idea: `trace-monitor` (first violation index of "always within bounds" and "respond within N steps" properties over a signal trace)
- **Labs:** `sim-runtime-monitor`: a robot arm works beside a person; the learner writes monitor rules for speed, separation distance and response time and sees violations flagged on the timeline and in the 3-D scene.
- **Notation:** $\square\,\varphi$ (always), $\lozenge_{[0,T]}\,\varphi$ (within $T$)
- **Length:** 30 min

#### 2.2 `safety-filters` — Safety envelopes and safety filters
- **Objective:** Keep a system inside a safe set by filtering commands from any controller, using safety envelopes, control barrier functions and shields, and measure what the filter costs in performance.
- **Concepts:** safe sets and envelopes; control barrier functions; minimally invasive filtering as a small optimisation; shields for discrete actions; feasibility and conflicting constraints; interaction with learned controllers; testing the filter itself.
- **Prerequisites:** `runtime-monitors`, `robotics-foundations/state-space-control`, `mathematics-for-machine-learning/convexity`
- **Practice:** new problem idea: `cbf-filter-1d` (minimally modify a velocity command so a 1-D barrier condition holds)
- **Labs:** `sim-safety-filter`: a learned controller drives a mobile robot through a crowd; the learner switches on a barrier-function filter, adjusts its margin and sees overridden commands highlighted and minimum separation plotted.
- **Notation:** $h(\mathbf{x}) \ge 0$, $\dot{h}(\mathbf{x}, \mathbf{u}) \ge -\alpha\,h(\mathbf{x})$, $\mathbf{u}^* = \arg\min_\mathbf{u}\|\mathbf{u} - \mathbf{u}_{\text{nom}}\|^2$
- **Length:** 35 min

#### 2.3 `fault-detection-and-fallback` — Sensor fault detection and fallback
- **Objective:** Detect failing sensors from residuals and statistical tests, isolate the faulty one, and fall back to a degraded but safe estimate.
- **Concepts:** residuals and innovations; chi-square and cumulative-sum tests; false-alarm and missed-detection trade-off; fault isolation with redundant or analytical redundancy; IMU stuck, bias-jump and noise faults; fallback estimators and modes.
- **Prerequisites:** `runtime-monitors`, `state-estimation-and-sensor-fusion/outliers-and-gating`, `mathematics-for-machine-learning/hypothesis-testing`
- **Practice:** existing problem idea: `chi-square-fault-test` (from `aerial-robotics-drones/onboard-state-estimation`); existing problem idea: `cusum-detector` (from `sensors-and-calibration/calibration-in-operation`)
- **Labs:** `sim-imu-fault-detection`: a drone with dual IMUs; the learner injects stuck, bias-jump and noise faults into one IMU and tunes the detector so it isolates the bad unit and switches before the attitude estimate is corrupted.
- **Notation:** $S_k^{+} = \max(0, S_{k-1}^{+} + r_k - \kappa)$, $S_k^{-} = \max(0, S_{k-1}^{-} - r_k - \kappa)$ (two-sided CUSUM), $P_{\text{FA}}$, $P_{\text{MD}}$
- **Length:** 30 min

#### 2.4 `graceful-degradation` — Graceful degradation and minimal-risk conditions
- **Objective:** Define degraded operating modes and a minimal-risk condition for each failure, and design the transitions so the system always has a safe way out.
- **Concepts:** degraded modes; minimal-risk conditions (stop, pull over, land, hold); mode-transition logic; time and capability budgets for reaching a safe state; notifying people nearby and operators; testing every transition.
- **Prerequisites:** `fault-detection-and-fallback`, `safety-filters`
- **Practice:** new problem idea: `degradation-mode` (operating mode from a set of active faults using a priority table)
- **Labs:** `sim-minimal-risk-manoeuvre`: an agricultural vehicle loses sensors one by one in a field near a road; the learner designs the mode table and checks the vehicle reaches a minimal-risk condition in every fault combination.
- **Notation:** none new
- **Length:** 25 min

---

## Module 3: Verification and validation of ML components

Module slug: `ml-verification-and-validation`. Goal: produce evidence that a learned component does its job within a defined domain.

**Readings:**
- Ashmore, Calinescu and Paterson (2021), "Assuring the machine learning lifecycle: desiderata, methods, and challenges", *ACM Computing Surveys*, arXiv:1905.04223. Core. Assurance activities across data, training, verification and deployment.
- Hawkins, Paterson, Picardi, Jia, Calinescu and Habli (2021), *Guidance on the Assurance of Machine Learning in Autonomous Systems (AMLAS)*, University of York Assuring Autonomy International Programme, arXiv:2102.01564. Core. A step-by-step process for an ML safety case.
- Hendrycks and Gimpel (2017), "A baseline for detecting misclassified and out-of-distribution examples in neural networks", ICLR, arXiv:1610.02136. Core.
- Katz, Barrett, Dill, Julian and Kochenderfer (2017), "Reluplex: An efficient SMT solver for verifying deep neural networks", Computer Aided Verification (CAV), arXiv:1702.01135. Advanced.

#### 3.1 `vv-fundamentals` — Verification and validation fundamentals
- **Objective:** Distinguish verification from validation, trace requirements to tests, and explain why ML components break the usual assumption of a complete specification.
- **Concepts:** verification versus validation; requirements and acceptance criteria; the V-model; traceability; coverage of code versus coverage of behaviour; why ML specifications are partial; component versus system-level evidence.
- **Prerequisites:** `safety-cases`, `machine-learning-fundamentals/evaluation-pitfalls`
- **Practice:** new problem idea: `untested-requirements` (requirements with no linked passing test in a traceability table)
- **Labs:** `sim-vv-requirements-trace`: a pedestrian-detection component on a delivery robot; the learner links requirements to scenario tests and sees untested requirements light up as gaps in the 3-D test campaign.
- **Notation:** none new
- **Length:** 25 min

#### 3.2 `operational-design-domain` — Operational design domains and data coverage
- **Objective:** Define the operational design domain a component is validated for, measure how well training and test data cover it, and detect operation outside it.
- **Concepts:** operational design domain dimensions (weather, lighting, terrain, speed, actors); ODD specification; data coverage over ODD cells; rare but important conditions; ODD monitoring at runtime; changing the ODD.
- **Prerequisites:** `vv-fundamentals`
- **Practice:** new problem idea: `odd-coverage` (fraction of ODD grid cells with at least k test samples, and the empty cells)
- **Labs:** `sim-odd-coverage`: a test campaign for a field robot is shown as a 3-D grid of weather, light and terrain cells; the learner schedules more runs and sees coverage fill in, then drives outside the ODD and watches the runtime ODD monitor trigger.
- **Notation:** none new
- **Length:** 25 min

#### 3.3 `testing-ml-perception` — Testing learned perception
- **Objective:** Evaluate a perception component by condition, distance and object type rather than one average score, and relate perception errors to system-level hazards.
- **Concepts:** stratified and sliced metrics; recall at safety-relevant distances; confidence calibration; metamorphic testing; failure-case mining; perception error to hazard analysis; regression suites.
- **Prerequisites:** `operational-design-domain`, `machine-learning-fundamentals/calibration`
- **Practice:** new problem idea: `sliced-recall` (recall per slice of a detection log and the worst slice); existing problem: `expected-calibration-error`
- **Labs:** `sim-perception-degradation-sweep`: a simulated camera detector on a delivery robot is swept across fog, glare, night and distance; the learner reads sliced recall surfaces and finds where the system-level stopping requirement fails.
- **Notation:** none new
- **Length:** 30 min

#### 3.4 `uncertainty-and-ood-detection` — Uncertainty and out-of-distribution detection
- **Objective:** Estimate when a learned component should not be trusted, using predictive uncertainty and out-of-distribution scores, and route low-confidence cases to a safe fallback.
- **Concepts:** aleatoric and epistemic uncertainty; ensembles and other uncertainty estimates in outline; maximum-softmax and distance-based OOD scores; threshold choice from false-alarm budgets; evaluating detectors with ROC curves; fallback on low confidence.
- **Prerequisites:** `testing-ml-perception`, `machine-learning-fundamentals/roc-and-pr-curves`
- **Practice:** new problem idea: `ood-threshold` (score threshold meeting a target false-alarm rate on in-distribution scores, and the resulting detection rate); existing problem: `roc-auc`
- **Labs:** `sim-ood-detector`: the robot meets objects and scenes outside its training set; the learner sets the OOD threshold and fallback, and sees hand-offs to the safe controller in the scene and on a live ROC curve.
- **Notation:** $s(\mathbf{x})$ (OOD score), $\tau$
- **Length:** 30 min

#### 3.5 `formal-verification-of-networks` — Formal verification of neural networks
- **Objective:** Explain what formal verification can prove about a small neural network, bound its outputs over an input region, and know the method's scaling limits.
- **Concepts:** specifications as input-output properties; interval bound propagation; linear relaxations in outline; complete versus incomplete verifiers; local robustness properties; scaling limits; verifying a controller network over a state region.
- **Prerequisites:** `uncertainty-and-ood-detection`, `deep-learning-foundations/adversarial-examples`
- **Practice:** new problem idea: `interval-bound-propagation` (output bounds of a small ReLU network for an input box)
- **Labs:** `sim-nn-reachability`: a small neural controller steers a robot; the learner draws an initial-state region and sees the verifier's bounded reachable set over time, compared with sampled trajectories, and finds where the bound is too loose to prove safety.
- **Notation:** $[\underline{\mathbf{z}}, \overline{\mathbf{z}}]$
- **Length:** 35 min

---

## Module 4: Robustness and adversarial defence

Module slug: `robustness`. Goal: measure and improve how learned components behave under shift, corruption and deliberate manipulation.

**Readings:**
- Hendrycks and Dietterich (2019), "Benchmarking neural network robustness to common corruptions and perturbations", ICLR, arXiv:1903.12261. Core. Corruption benchmarks and how to report robustness.
- Carlini, Athalye, Papernot, Brendel, Rauber, Tsipras, Goodfellow, Madry and Kurakin (2019), "On evaluating adversarial robustness", arXiv:1902.06705. Core. How to evaluate a defence honestly; the lessons use its principles and reporting checklist, not its attack recommendations.
- Madry, Makelov, Schmidt, Tsipras and Vladu (2018), "Towards deep learning models resistant to adversarial attacks", ICLR, arXiv:1706.06083. Core. Adversarial training as robust optimisation; the lessons use the training objective and results.
- Cohen, Rosenfeld and Kolter (2019), "Certified adversarial robustness via randomized smoothing", ICML, arXiv:1902.02918. Advanced.

#### 4.1 `distribution-shift-and-corruption` — Distribution shift and sensor degradation
- **Objective:** Measure how performance falls under natural shift and sensor degradation (noise, blur, weather, dirt, miscalibration), and design a degradation sweep as validation evidence.
- **Concepts:** covariate and label shift; corruption families and severities; sensor-specific degradation (lens dirt, LiDAR rain returns, IMU vibration); robustness curves; augmentation as mitigation; reporting robustness with uncertainty.
- **Prerequisites:** `testing-ml-perception`, `sensors-and-calibration/calibration-in-operation`
- **Practice:** new problem idea: `robustness-curve-area` (area under accuracy versus corruption severity, normalised against clean accuracy)
- **Labs:** `sim-sensor-degradation-sweep`: the learner sweeps rain, fog, lens dirt and calibration error over a robot's camera and LiDAR and watches detection and localisation performance surfaces, then picks the operating limits.
- **Notation:** none new
- **Length:** 30 min

#### 4.2 `adversarial-robustness-evaluation` — Evaluating adversarial robustness
- **Objective:** Treat deliberate input manipulation as a threat to one's own model, read a robustness evaluation against a stated threat model, and recognise the common mistakes that make defences look stronger than they are.
- **Concepts:** threat models (what an adversary controls and knows) as a statement of what a claim covers; perturbation budgets; robust accuracy; adaptive evaluation as a principle (a defence must be tested by an evaluator that knows about it); gradient masking as a false sense of security; natural physical variation (wear, dirt, lighting) as a validation concern; reporting results.
- **Prerequisites:** `distribution-shift-and-corruption`, `deep-learning-foundations/adversarial-examples`, `production-ai-systems/red-teaming`
- **Practice:** new problem idea: `robust-accuracy` (robust accuracy at each budget from per-example minimum successful perturbation sizes)
- **Labs:** `sim-adversarial-robustness-eval`: a toy classifier of invented floor symbols, resembling no real road or safety sign, is evaluated inside the 3-D scene by the sim's built-in evaluator at growing perturbation budgets; the learner reads the robustness curve and compares defended and undefended models.
- **Scope:** evaluation of the learner's own toy model only. Adaptive evaluation is explained as a principle and run only by the sim's built-in evaluator: the lesson gives no steps for constructing, optimising or adapting a perturbation, against a defence or otherwise. No attacks on fielded systems, no methods for physical attacks on real sensors or signs, and no evasion of detection.
- **Notation:** $\|\boldsymbol{\delta}\|_p \le \epsilon$, robust accuracy $\mathrm{acc}_\epsilon$
- **Length:** 30 min

#### 4.3 `certified-and-empirical-defences` — Certified and empirical defences
- **Objective:** Compare adversarial training, input preprocessing, certified methods and system-level mitigations, and choose defences that hold up under adaptive evaluation.
- **Concepts:** adversarial training as robust optimisation; randomised smoothing and certified radii; certified bounds from verification; why a defence can look stronger than it is; system-level defences (sensor redundancy, plausibility checks, runtime monitors); cost in accuracy and compute.
- **Prerequisites:** `adversarial-robustness-evaluation`, `formal-verification-of-networks`, `mathematics-for-machine-learning/concentration-inequalities`
- **Practice:** new problem idea: `smoothing-certified-radius` (certified radius from a lower bound on the top-class probability and noise level)
- **Labs:** `sim-randomized-smoothing`: the learner sets the smoothing noise on the toy classifier and sees certified radii, clean accuracy and certified accuracy trade off, alongside a system-level plausibility check that catches what the model misses.
- **Scope:** defences are compared by robust, certified and clean accuracy on the toy classifier, all measured by the sim's built-in evaluator. A defence that fails is reported as failing; the lesson does not say how to break it.
- **Notation:** $R = \sigma\,\Phi^{-1}(\underline{p_A})$ (certified $\ell_2$ radius)
- **Length:** 30 min

#### 4.4 `sensor-redundancy-and-cross-checks` — Sensor redundancy and plausibility checks
- **Objective:** Defend perception and navigation against single-sensor failure or manipulation by cross-checking independent sensors and physical plausibility.
- **Concepts:** independent sensing modalities; cross-sensor consistency (camera, LiDAR, radar, odometry); kinematic plausibility checks; voting and arbitration; diagnosing which sensor is wrong; cost and coverage of redundancy.
- **Prerequisites:** `certified-and-empirical-defences`, `fault-detection-and-fallback`
- **Practice:** new problem idea: `cross-sensor-consistency` (flag frames where object positions from two sensors disagree beyond a tolerance after alignment)
- **Labs:** `sim-sensor-cross-check`: a robot fuses camera, LiDAR and wheel odometry; the learner picks a phantom object in one sensor and a frozen frame in another from the fault menu and tunes the cross-checks that reject them.
- **Scope:** faults come only from the sim's fixed fault menu and are described by their effect on the data, never by how someone could cause them. No content on fooling a sensor, or on what a false reading would need to look like to pass the cross-checks.
- **Notation:** none new
- **Length:** 25 min

---

## Module 5: Security of robotic systems

Module slug: `robot-security`. Goal: protect robots and their links from tampering and interference, and detect it when protection fails.

**Readings:**
- Shostack (2014), *Threat Modeling: Designing for Security*, Wiley. Core. A practical method for finding threats in a design.
- NIST (2018), SP 800-193, *Platform Firmware Resiliency Guidelines*. Core. Protect, detect and recover for firmware, the basis of the secure-boot lesson.
- NIST (2023), SP 800-82 Revision 3, *Guide to Operational Technology (OT) Security*. Core. Security for systems that control physical processes.
- US Department of Homeland Security, Science and Technology Directorate, and CISA (2022), *Resilient Positioning, Navigation, and Timing (PNT) Conformance Framework*, version 2.0; free from dhs.gov. Core. What resilient equipment should do when its position or time source cannot be trusted (prevent, respond, recover), stated as expected behaviour. Lesson 5.5 uses the key concepts and resilience levels and cites no work that describes how spoofing is carried out.

#### 5.1 `threat-modelling-robots` — Threat modelling for robots
- **Objective:** Model the assets, trust boundaries, entry points and threats of a robotic system, and prioritise defences by safety impact.
- **Concepts:** assets (control, data, keys, people's safety); trust boundaries (radio links, maintenance ports, cloud, supply chain); threat categories (spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege); safety-security interaction; defence in depth.
- **Prerequisites:** `hazard-analysis`
- **Practice:** new problem idea: `threats-per-boundary` (list unmitigated threats for each data flow crossing a trust boundary in a model)
- **Labs:** `sim-threat-model-map`: an inspection drone, its ground station and cloud service are shown with data flows and trust boundaries in 3-D; the learner marks threats and places mitigations and sees residual-risk shading update.
- **Scope:** the learner models the simulated system as its owner and designer. Threats are named by category, asset and safety impact and are always paired with a mitigation; no exploitation steps, attack tools, attack paths against real products, or reconnaissance of anyone else's system.
- **Notation:** none new
- **Length:** 30 min

#### 5.2 `secure-boot-and-firmware` — Secure boot and firmware integrity
- **Objective:** Explain how a chain of trust from immutable boot code verifies each software stage, how updates are signed and rolled back safely, and how a robot recovers from corrupted firmware.
- **Concepts:** roots of trust; measured and verified boot; signature verification; signed updates and anti-rollback counters; A/B partitions and recovery; protecting keys; supply-chain risks.
- **Prerequisites:** `threat-modelling-robots`
- **Practice:** new problem idea: `boot-chain-verify` (verify a chain of stage hashes against signed manifests and report the first failing stage)
- **Labs:** `sim-secure-boot-chain`: a robot's boot stages are drawn as a chain beside the robot; the learner introduces a corrupted image or an old signed version and sees the chain refuse it and fall back to the recovery partition.
- **Scope:** how verification, update and recovery protect a robot. No content on bypassing secure boot, extracting keys, glitching hardware, reading out or modifying firmware on a device the learner does not own, or defeating anti-rollback.
- **Notation:** $H(\cdot)$ (hash)
- **Length:** 25 min

#### 5.3 `link-security` — Securing command and telemetry links
- **Objective:** Protect command and telemetry links with authenticated encryption, key management and replay protection, and design what the robot does when the link is lost or untrusted.
- **Concepts:** confidentiality, integrity and authenticity; authenticated encryption; message authentication codes; nonces, counters and replay windows; key provisioning and rotation; latency and bandwidth cost; link-loss behaviour as a safety function.
- **Prerequisites:** `secure-boot-and-firmware`, `aerial-robotics-drones/failsafes`
- **Practice:** new problem idea: `replay-window-check` (accept or reject frames by sequence number against a sliding replay window); new problem idea: `verify-frame-mac` (verify message authentication tags on frames with a given key using the standard library)
- **Labs:** `sim-secure-link`: a drone and its ground station exchange commands drawn as packets; the learner enables authentication and replay protection, injects corrupted and replayed frames from the sim's fault menu, and sees them rejected and logged.
- **Scope:** protecting and monitoring the learner's own link. Corrupted, replayed and missing frames are fixed presets in the fault menu. No content on intercepting, jamming, decoding, injecting into or taking over a link, on weaknesses of named radios or protocols, or on causing link loss in someone else's robot.
- **Notation:** none new
- **Length:** 30 min

#### 5.4 `tamper-detection` — Tamper detection and physical security
- **Objective:** Detect physical tampering and unexpected configuration changes on a robot, and respond in a way that is safe for people nearby.
- **Concepts:** tamper-evident enclosures and switches; configuration and parameter integrity checks; sensor-mount integrity via calibration residuals; debug-port protection; secure logging; safe responses (refuse to arm, degrade, alert).
- **Prerequisites:** `secure-boot-and-firmware`, `sensors-and-calibration/validating-a-calibration`
- **Practice:** new problem idea: `config-drift-check` (differences between a deployed parameter set and a signed baseline, ranked by safety criticality)
- **Labs:** `sim-tamper-detection`: a delivery robot returns from a shift with an opened panel, a changed speed limit and a knocked camera; the learner configures integrity checks until every preset event is caught and the robot refuses to start its next mission.
- **Scope:** detecting tampering and responding safely. Tamper events are fixed presets. No content on defeating seals, switches, enclosures or logging, on gaining access through a debug port, or on hiding a change from the checks.
- **Notation:** none new
- **Length:** 25 min

#### 5.5 `gnss-interference-detection` — Detecting GNSS spoofing and jamming
- **Objective:** Detect loss or manipulation of satellite navigation from receiver metrics and consistency with inertial, odometry and other sensors, and fall back to safe navigation.
- **Concepts:** interference and spoofing as threats to navigation integrity; receiver indicators (signal strength, satellite count, fix quality); consistency checks against inertial prediction and odometry; clock and position-jump checks; innovation monitoring; multi-source navigation; fallback modes and alerting; reporting interference to authorities.
- **Prerequisites:** `link-security`, `state-estimation-and-sensor-fusion/multi-sensor-fusion-architectures`, `sensors-and-calibration/gnss-errors-and-quality`
- **Practice:** existing problem idea: `chi-square-fault-test` (from `aerial-robotics-drones/onboard-state-estimation`); new problem idea: `cn0-anomaly-flag` (flag epochs whose reported signal strengths fail a plausibility check supplied with the problem)
- **Labs:** `sim-gnss-spoof-detection`: a survey drone flies a mission while one of the sim's fixed fault presets causes a GNSS signal loss or a false position; the learner builds detectors on receiver metrics and inertial consistency, reads their false-alarm rate and detection delay on the presets, and checks that the drone detects the fault, switches to inertial and visual navigation and returns safely.
- **Scope:** detection and fallback only. Presets are fixed, and their parameters are neither shown nor adjustable. Detectors are reported only by false-alarm rate and detection delay on those presets; no undetected-drift profiles, and no table, plot or exercise relating a drift or signal to whether it is caught. No lesson content on generating, transmitting or tuning interfering signals, on equipment that does so, on taking over a receiver, or on avoiding detection.
- **Notation:** none new
- **Length:** 35 min

#### 5.6 `security-monitoring-and-response` — Security monitoring and incident response
- **Objective:** Monitor a fleet of robots for security events, triage alerts, and run an incident response that keeps people safe while preserving evidence.
- **Concepts:** security logging on robots; anomaly detection on telemetry and commands; alert triage; incident response steps (contain, preserve evidence, recover, learn); coordinating safety and security responses; responsible vulnerability disclosure.
- **Prerequisites:** `gnss-interference-detection`, `tamper-detection`
- **Practice:** new problem idea: `alert-correlation` (group security events from several robots into incidents by time window and type)
- **Labs:** `sim-intrusion-monitor`: a small fleet of warehouse robots streams telemetry to a monitoring console; the learner investigates injected anomalies (an unauthorised parameter change, a burst of rejected commands) and runs the response playbook.
- **Scope:** the defender's console only: anomalies are fixed presets seen through logs and alerts. No intrusion techniques, no content on avoiding or silencing monitoring, and disclosure is taught as a process for reporting to an owner or vendor.
- **Notation:** none new
- **Length:** 25 min

---

## Module 6: Assurance frameworks and testing

Module slug: `assurance-and-testing`. Goal: know the frameworks that govern safety-critical systems, and gather test evidence that would satisfy them.

**Readings:**
- Koopman and Wagner (2016), "Challenges in autonomous vehicle testing and validation", *SAE International Journal of Transportation Safety*. Core. Why testing alone cannot validate autonomy, and what to do instead.
- Kalra and Paddock (2016), "Driving to safety: how many miles of driving would it take to demonstrate autonomous vehicle reliability?", *Transportation Research Part A*. Core. The statistics of rare-event evidence.
- Fremont, Dreossi, Ghosh, Yue, Sangiovanni-Vincentelli and Seshia (2019), "Scenic: a language for scenario specification and scene generation", PLDI, pp. 63-78, arXiv:1809.09310. Advanced. Scenario description for simulation-based testing.
- Standards to know by scope (publishers' pages; paid documents): IEC 61508 (functional safety, 2010), ISO 26262 (road vehicles, 2018), ISO 21448 (safety of the intended functionality, 2022), UL 4600 (evaluation of autonomous products, 3rd edition, 2023), RTCA DO-178C (airborne software, 2011) and SAE ARP4754B (development of civil aircraft and systems, 2023). Core. For ground robots, arms and machinery: ISO 10218-1 and ISO 10218-2 (industrial robots, and robot applications and cells, both 2025), ISO 13482 (personal care robots, 2014), ISO 3691-4 (driverless industrial trucks, 2023), ISO 13849-1 (safety-related parts of control systems, 2023) and the IEC 62443 series (security of industrial automation and control systems). The lesson explains what each covers; it does not reproduce their contents, and it checks each edition against the publisher's page because several are being revised.
- European Union, Regulation (EU) 2024/1689 (the Artificial Intelligence Act) and Regulation (EU) 2023/1230 (machinery), both as amended; free on EUR-Lex. Core. Law that applies to AI components and to machines, including robots, placed on the EU market.

#### 6.1 `assurance-frameworks` — Assurance and certification frameworks
- **Objective:** Explain what the main functional-safety, robot and machinery, intended-functionality, autonomy and aviation frameworks require, how they fit together, and where ML components sit in them today.
- **Concepts:** functional safety and integrity levels; performance levels for machine controls; industrial, personal-care and driverless-truck robot standards, and which one a given robot falls under; safety of the intended functionality; autonomy-specific safety-case standards; airborne software and system development assurance; control-system security standards; voluntary standards versus law (machinery and AI regulation); certification versus self-assessment; choosing applicable frameworks for a product.
- **Prerequisites:** `safety-cases`, `vv-fundamentals`
- **Practice:** new problem idea: `lifecycle-gaps` (artefacts required by a simplified lifecycle checklist that a project has not produced)
- **Labs:** `sim-assurance-lifecycle`: a robot product moves through lifecycle stages in a 3-D "factory floor" view; the learner attaches artefacts at each gate and sees which gates block for missing evidence.
- **Notation:** none new
- **Length:** 35 min

#### 6.2 `simulation-based-testing` — Simulation-based testing and falsification
- **Objective:** Generate test scenarios systematically, search for failures with falsification and adaptive sampling, and measure scenario coverage.
- **Concepts:** scenario descriptions and parameters; combinatorial and random testing; falsification by optimisation over scenario parameters; adaptive stress testing in outline; scenario coverage metrics; validating the simulator itself.
- **Prerequisites:** `assurance-frameworks`, `operational-design-domain`, `aerial-robotics-drones/simulation-for-drones`
- **Practice:** new problem idea: `falsify-grid` (search a scenario parameter grid for the smallest safety margin and return the worst case)
- **Labs:** `sim-scenario-falsification`: a mobile robot crossing a corridor with people; the learner sets scenario parameter ranges and runs random and falsification searches, watching the worst cases replay in 3-D.
- **Scope:** falsification runs only on the learner's own simulated robot, to find and fix unsafe behaviour before deployment. Search parameters are ordinary scenario conditions (positions, speeds, timing, lighting, faults), never the actions of an attacker, and the method is not applied to someone else's system or to a detector or defence.
- **Notation:** $\boldsymbol{\xi}^* = \arg\min_{\boldsymbol{\xi}} \rho(\boldsymbol{\xi})$ (smallest safety margin)
- **Length:** 30 min

#### 6.3 `range-and-field-testing` — Range and field testing
- **Objective:** Plan controlled tests on a test range or field site: test cards, safety officers, exclusion zones, staged complexity, data capture, and how field results feed back into simulation.
- **Concepts:** test ranges and controlled sites; test plans and cards; safety officers and stop authority; exclusion zones and spectators; staged complexity from closed course to public environments; data capture and labelling; correlating field results with simulation.
- **Prerequisites:** `simulation-based-testing`, `aerial-robotics-drones/safe-testing-practice`
- **Practice:** new problem idea: `test-plan-order` (order test cards so each card's prerequisites are completed first, or report a cycle)
- **Labs:** `sim-test-range-plan`: a 3-D test site with zones, observers and a road-crossing course for a delivery robot; the learner lays out exclusion zones and stages, then runs the plan and sees where safety rules would be broken.
- **Scope:** test ranges here are closed sites for civilian robots and drones. No weapons ranges, weapon trials, live-fire procedures or effects testing.
- **Notation:** none new
- **Length:** 25 min

#### 6.4 `statistical-evidence` — Statistical evidence for rare failures
- **Objective:** Estimate how much testing is needed to support a failure-rate claim, and use importance sampling and scenario weighting to estimate rare-event rates efficiently.
- **Concepts:** failure rates and exposure; zero-failure bounds and the rule of three; confidence intervals for rates; why miles alone are not enough; importance sampling for rare events; combining simulation and field evidence carefully.
- **Prerequisites:** `simulation-based-testing`, `mathematics-for-machine-learning/confidence-intervals`, `mathematics-for-machine-learning/monte-carlo`
- **Practice:** new problem idea: `zero-failure-bound` (exposure needed to bound a failure rate at a given confidence with no failures observed); new problem idea: `importance-sampling-rare-event` (rare-event probability estimate and its standard error from weighted samples)
- **Labs:** `sim-rare-event-estimation`: thousands of seeded robot runs are sampled plainly and with importance sampling toward risky scenarios; the learner watches both estimates and their confidence intervals converge.
- **Notation:** $\lambda \le -\ln(1 - c)/T$, $\hat{p} = \frac{1}{N}\sum_i w_i\,\mathbb{1}[\text{fail}_i]$
- **Length:** 30 min

---

## Module 7: Humans, ethics and law

Module slug: `humans-ethics-and-law`. Goal: keep humans meaningfully in control of autonomous systems and operate them ethically and lawfully.

**Readings:**
- Parasuraman, Sheridan and Wickens (2000), "A model for types and levels of human interaction with automation", *IEEE Transactions on Systems, Man, and Cybernetics, Part A*. Core.
- Bainbridge (1983), "Ironies of automation", *Automatica*. Core. Short and still the best statement of why automation makes the human's job harder.
- Lee and See (2004), "Trust in automation: designing for appropriate reliance", *Human Factors*. Core.
- Santoni de Sio and van den Hoven (2018), "Meaningful human control over autonomous systems: a philosophical account", *Frontiers in Robotics and AI*. Core.
- International Committee of the Red Cross (2006), *A Guide to the Legal Review of New Weapons, Means and Methods of Warfare*; and ICRC (2021), *ICRC Position on Autonomous Weapon Systems*. Core. The humanitarian-law framework and its application to autonomy.
- Protocol Additional to the Geneva Conventions of 12 August 1949 (Protocol I), 1977, in particular Article 36 (new weapons) and the articles on distinction, proportionality and precautions. Core. Primary source.
- United States Department of Defense (2023), Directive 3000.09, *Autonomy in Weapon Systems*. Advanced. One state's policy on review and human judgement, studied as policy.
- Regulation (EU) 2021/821 (the EU dual-use regulation) and the Wassenaar Arrangement control lists (current edition). Core. Export-control frameworks relevant to robotics, navigation and ML.
- IEEE (2019), *Ethically Aligned Design*, first edition. Intro.

#### 7.1 `human-machine-teaming` — Human-machine teaming
- **Objective:** Design how people and autonomous systems share work: levels and types of automation, situation awareness, trust calibration and handovers, avoiding the classic ironies of automation.
- **Concepts:** levels and types of automation; supervisory control; situation awareness; trust, over-reliance and under-reliance; handover and takeover time; mode confusion; workload; designing interfaces that show what the system knows and intends.
- **Prerequisites:** `graceful-degradation`
- **Practice:** new problem idea: `takeover-feasible` (whether a takeover request leaves enough time for a human response given speed, distance and reaction-time distribution)
- **Labs:** `sim-supervisory-control`: the learner supervises three inspection drones from a ground-station view; automation level, alert design and takeover requests can be changed, and missed or late interventions are measured.
- **Notation:** none new
- **Length:** 30 min

#### 7.2 `meaningful-human-control` — Meaningful human control
- **Objective:** Explain what meaningful human control means in theory and in engineering terms, and design a system so that a responsible person can understand, predict, intervene in and answer for its behaviour.
- **Concepts:** tracking and tracing conditions (of human reasons and responsibility, not of objects); predictability and understandability; timely intervention and abort; bounded autonomy in time, space and task; operator training; accountability chains; evidence that control is meaningful, not nominal.
- **Prerequisites:** `human-machine-teaming`
- **Practice:** new problem idea: `intervention-windows` (intervals in a mission log where no operator could have intervened in time, given link latency and reaction time)
- **Labs:** `sim-human-control-loop`: a search-and-rescue robot works in a collapsed building with a remote operator; the learner varies link latency, autonomy bounds and display information and sees when the operator's ability to predict and stop the robot breaks down.
- **Scope:** civilian operation only. The lesson does not discuss who or what a weapon may engage, or how to run an engagement; the law on that is outlined in `international-humanitarian-law`.
- **Notation:** none new
- **Length:** 30 min

#### 7.3 `ethics-of-autonomous-systems` — Ethics of autonomous systems
- **Objective:** Reason about the ethical questions autonomous systems raise (responsibility, harm, fairness, privacy, dual use) with established frameworks, and turn conclusions into design and process requirements.
- **Concepts:** responsibility gaps; harm and risk distribution; fairness in perception and service; privacy and surveillance; dual-use research and responsible release; ethics review and stakeholder engagement; professional codes.
- **Prerequisites:** `meaningful-human-control`
- **Practice:** none (discussion lesson; the lab carries the exercise)
- **Labs:** `sim-incident-replay`: the learner replays recorded incidents from civilian robots (a delivery robot blocking a wheelchair user, a camera drone over gardens) with their decision logs, and records the ethical issues and the design changes that address them.
- **Notation:** none new
- **Length:** 25 min

#### 7.4 `international-humanitarian-law` — International humanitarian law and autonomy
- **Objective:** Explain the principles of international humanitarian law that apply to autonomy in armed conflict, the legal review of new means of warfare and whom it binds, and current international positions on autonomous weapon systems, as law and policy rather than engineering.
- **Concepts:** sources of international humanitarian law; distinction, proportionality and precautions as legal obligations on people; Article 36 legal reviews, which bind parties to Additional Protocol I, and the reviews some states outside it (the United States, for example) carry out as national policy; accountability and state responsibility; positions of the ICRC and states; international discussions in outline; why an engineer's records matter to a legal review.
- **Prerequisites:** `meaningful-human-control`, `ethics-of-autonomous-systems`
- **Practice:** new problem idea: `review-record-completeness` (missing items in a system's review record against a checklist of documentation a legal reviewer requests)
- **Labs:** `sim-accountability-log-replay`: a recorded mission of a civilian autonomous inspection robot is replayed with its decision log; the learner checks that every autonomous action has a traceable record, a responsible operator and an abort point, the kind of evidence any review depends on.
- **Scope:** taught as law, policy and documentation. No content on targeting, weapons employment, lethality or engagement decisions, and no weapon-system examples in labs or problems.
- **Notation:** none new
- **Length:** 30 min

#### 7.5 `export-controls-and-responsible-release` — Export controls and responsible release
- **Objective:** Recognise when robotics, navigation and ML work may fall under export controls or dual-use rules, know whom to ask, and release code, models and data responsibly.
- **Concepts:** dual-use items and control lists; export, re-export and deemed exports in outline; technology and software controls; open-source and published-information provisions in outline; classification and licensing processes; organisational compliance roles; responsible release practices for models and datasets.
- **Prerequisites:** `ethics-of-autonomous-systems`
- **Practice:** new problem idea: `release-review-flags` (flag items in a release manifest whose tags match a provided list of review-required categories)
- **Labs:** `sim-release-review`: before publishing a civilian drone project, the learner walks its 3-D bill of materials, software modules, models and datasets and marks which items need a classification check by a compliance team.
- **Scope:** awareness of obligations only; this lesson is not legal advice and points learners to their organisation's compliance function and national authorities. No guidance on avoiding, or structuring work around, a control.
- **Notation:** none new
- **Length:** 25 min

#### 7.6 `capstone-assurance-case` — Capstone: an assurance case for an autonomous robot
- **Objective:** Assemble a complete assurance case for a civilian autonomous robot: hazard analysis, safety architecture with runtime monitors, V&V evidence for its learned perception, security controls, human-control design and a release review.
- **Concepts:** integrating the course; evidence selection and sufficiency; residual risks and assumptions; presenting a case to a reviewer; responding to challenges.
- **Prerequisites:** `export-controls-and-responsible-release`, `international-humanitarian-law`, `statistical-evidence`, `security-monitoring-and-response`, `uncertainty-and-ood-detection`, `sensor-redundancy-and-cross-checks`
- **Practice:** none (capstone)
- **Labs:** `sim-capstone-assurance`: a hospital delivery robot with learned perception; the learner adds monitors, safety filters, fault detectors and security controls, runs the hidden test campaign, and links every claim in their case to passing evidence.
- **Scope:** the limits of every lesson it draws on apply. Security evidence is that protections and detectors work on the hidden presets; nothing in the case describes how to get past them.
- **Notation:** none new
- **Length:** 120 min

<!-- prettier-ignore-end -->
