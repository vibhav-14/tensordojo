# Machine Learning for Robots

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Robotics and autonomous systems · Slug: `machine-learning-for-robots`

## Scope

The scope line in `workflow.md`, quoted in full in [Safety-Critical and Defence-Relevant Autonomy](safety-critical-autonomy.md), applies here too. Every robot in this course is civilian or generic and is the learner's own, simulated or real: a warehouse picker, a household or assistive arm, an orchard or inspection robot, a delivery robot, a quadrotor carrying a camera. Learned perception finds objects to handle, ground to cross and space to keep clear; people and vehicles are only ever things to stop for or steer clear of. The one exception is a person who is taking part: demonstrating, supervising, or receiving an object at a fixed hand-over point, where the arm stops, within force and speed limits, and the person reaches for it. No lesson, sim, problem or dataset identifies, follows, approaches or predicts a person or a vehicle (noticing that one is there, so the robot can keep clear, is as far as it goes), and none covers weapon targeting, munition guidance, lethality, evading detection or countermeasures, or attack tactics.

When it refers to a place or a motion, "target" in this course means a setpoint for the learner's own robot or a spot to put an object. Failures come from ordinary causes (clutter, lighting, wear, delay, unfamiliar objects) and from fixed fault presets. Lessons near the line carry a **Scope** bullet, which binds the text, sim, problems and links alike; where an entry could be read two ways, the narrower reading applies.

## Summary

What changes when a learned model has to move something real. The learner already knows how to train a network, a policy and a transformer; this course is about the parts that break once the output is a motor command: choosing what the policy sees and what it commands, running slow networks above fast control loops, collecting data without breaking the robot or hurting anyone, surviving the states a policy drives itself into, designing rewards that mean what was intended, crossing the gap between simulator and hardware, and judging honestly what twenty trials can and cannot show about a new policy. It ends with a learned skill deployed behind a runtime monitor. `robotics-foundations` module 6 introduces imitation, reinforcement learning, sim-to-real and robot foundation models in one lesson each; this course is where they are developed in depth.

## Prerequisites

- `robotics-foundations` modules 1-6 and `robot-safety`. Module 6 is the introduction this course builds on.
- `reinforcement-learning` modules 1-3. The algorithms are taught there; this course uses them and does not derive them again.
- `deep-learning-foundations` modules 1-4, `deep-learning-foundations/recurrent-networks` and the diffusion lessons of module 6; `transformers-and-language-models/multimodal-models` and `transformers-and-language-models/parameter-efficient-fine-tuning` for module 6.
- `sensors-and-calibration` module 1 (sensor models, frequency response and parameter fitting), the pinhole and lens-distortion lessons of module 4, and the extrinsic, hand-eye and clock lessons of modules 5 and 6; `state-estimation-and-sensor-fusion/bayes-filter` for beliefs.
- `safety-critical-autonomy` modules 1-3 for the takeover, safety-filter and deployment lessons.
- `production-ai-systems/planning-and-verification` and `production-ai-systems/prompt-injection-and-ai-security` for the lesson on language and long tasks.
- `mathematics-for-machine-learning`: `least-squares`, `covariance-and-correlation`, `confidence-intervals`, `hypothesis-testing`; `ai-research-methods` module 3 for designing trials. Individual lessons list exactly what they need.

## Conventions

Frames follow the other robotics courses: the world and robot-base frames are right-handed with $z$ up, body frames are forward-left-up, and camera frames are $x$ right, $y$ down, $z$ forward (see the robotics conventions in [notation.md](notation.md)). ${}^{A}\mathbf{T}_{B}$ takes coordinates in frame $B$ to frame $A$; the frames used most are the base $B$, gripper $G$, camera $C$ and object $O$. Quaternions are Hamilton and scalar first, and a relative action is applied on the right, in gripper axes: ${}^{B}\mathbf{T}_{G'} = {}^{B}\mathbf{T}_{G}\,{}^{G}\Delta\mathbf{T}$. Simulators, datasets and robot drivers differ, scalar-last quaternions above all; lessons that load them convert once, at the boundary, and say so.

States and actions follow `reinforcement-learning`: $\mathbf{s}_t$, $\mathbf{o}_t$, $\mathbf{a}_t$, where estimation and control texts write $\mathbf{x}$, $\mathbf{z}$ and $\mathbf{u}$. Ranges include both ends, except the action chunk $\mathbf{a}_{t:t+k}$, which holds the $k$ actions $\mathbf{a}_t, \dots, \mathbf{a}_{t+k-1}$. A few letters carry two meanings, and each lesson says which it uses: $\mathbf{z}$ is a learned feature here, not a measurement; $\mu$ is a friction coefficient or an encoder; $\tau$ is a torque (bold), a flow time or an alarm threshold (with a subscript); $T$ is a horizon in steps or, with a subscript, a duration; $k$ is a chunk length or a count of successes; $J$ is a policy's return or, with a subscript, a cost; $d$ is a state distribution, a termination flag ($d_t$) or a cost limit; $h$ is a history length or a step ahead; $\alpha$ is a friction-cone angle or a significance level; $\beta$ is a temperature, a type II error rate or, as a subscript, the logging policy; $\psi$ parameterises a randomisation range, not a yaw angle; $\epsilon$ is an error probability, not noise.

## Modules

1. The robot learning problem (4 lessons)
2. Perception for manipulation and navigation (5)
3. Imitation learning (6)
4. Reinforcement learning and learned dynamics (6)
5. Sim-to-real transfer (5)
6. Vision-language-action models (4)
7. Evaluating and deploying robot policies (6)

Simulations: every lesson embeds a live 3-D simulation (three.js, seeded and replayable), listed under **Labs** by its `sim-` key. The course adds five of its own (`sim-grasp-bench`, `sim-imitation-table` and `sim-tabletop-arm`, which share one table scene, and `sim-policy-trainer` and `sim-reality-gap`) and otherwise reuses simulations from the sibling courses in a named mode. No lab calls an external model. Small policies are trained live, in every scene by the policy trainer's own training worker; each live run has a time cap and falls back to precomputed curves and weights when it is reached. Larger policies ship as precomputed weights that run live in the browser wherever the learner can change the scene, or as recorded rollouts where the choices are fixed. Each sim says on screen which of these it uses, and whether a rollout came from a trained model or a script.

---

## Module 1: The robot learning problem

Module slug: `robot-learning-problem`. Goal: decide what to learn, what the policy sees, what it commands and how often.

**Readings:**
- Kroemer, Niekum and Konidaris (2021), "A review of robot learning for manipulation: challenges, representations, and algorithms", *Journal of Machine Learning Research*, arXiv:1907.03146. Core. A map of the field organised by what is being learned.
- Kaelbling, Littman and Cassandra (1998), "Planning and acting in partially observable stochastic domains", *Artificial Intelligence*. Advanced. The formal treatment of acting on a belief instead of a state.
- Zhou, Barnes, Lu, Yang and Li (2019), "On the continuity of rotation representations in neural networks", CVPR, arXiv:1812.07035. Core. Why networks struggle to regress quaternions and Euler angles, and what to output instead.
- Martín-Martín, Lee, Gardner, Savarese, Bohg and Garg (2019), "Variable impedance control in end-effector space: an action space for reinforcement learning in contact-rich tasks", IROS, arXiv:1906.08880. Advanced. A controlled comparison of action spaces on the same tasks.

#### 1.1 `when-a-robot-should-learn` — When a robot should learn
- **Objective:** Split a robot task into parts that are better engineered and parts that are better learned, and set the scripted baseline a learned policy has to beat. Compare the options by cost per completed task, not by success rate alone.
- **Concepts:** where learning helps (contact, clutter, deformable objects, appearance) and where a model already exists; learned perception with classical control, learned residuals and end-to-end policies; the scripted baseline; robot data is scarce, slow and correlated; every mistake costs time or hardware; cost per task from success rate, cycle time and recovery; what this course adds to `robotics-foundations` module 6.
- **Prerequisites:** `robotics-foundations/robot-foundation-models`, `robotics-foundations/robot-safety`
- **Practice:** new problem idea: `cheapest-controller` (expected cost per completed task for several controllers from success rate, cycle time and recovery cost, returning the cheapest; attempts are independent and repeat until one succeeds, a success rate of 0 costs infinity, and ties go to the first)
- **Labs:** `sim-tabletop-arm` (baseline mode): an arm sorts household objects into bins with a scripted pick or a small learned policy, shipped as weights that run live; the learner adds clutter, new shapes and moved bins and sees where each approach starts to fail and what each failure costs.
- **Notation:** $c_{\text{task}} = \left(c_{\text{time}}\,T_{\text{cycle}} + (1 - p)\,c_{\text{rec}}\right)/p$ (expected cost per completed task, with success rate $p$ and recovery cost $c_{\text{rec}}$ per failed attempt)
- **Length:** 20 min

#### 1.2 `partial-observability-on-robots` — Partial observability and observation design
- **Objective:** Explain why a robot's observation is almost never its state, and choose between history, memory and an explicit estimator to fill in what is missing. Predict when adding history will hurt.
- **Concepts:** the partially observable decision process and beliefs; hidden velocity, contact, mass and occluded objects; frame stacking and stride; recurrent and attention-based memory; feeding a policy an estimator's output and its uncertainty; proprioception alongside images; training-only signals that leak into observations; history as a source of spurious shortcuts.
- **Prerequisites:** `when-a-robot-should-learn`, `reinforcement-learning/markov-decision-processes`, `deep-learning-foundations/recurrent-networks`, `state-estimation-and-sensor-fusion/bayes-filter`
- **Practice:** new problem idea: `stack-observation-history` (policy inputs from the last k observations at a given stride, padded at episode starts by repeating the first observation and never crossing an episode boundary)
- **Labs:** `sim-policy-trainer` (hidden-state mode): a cart-pole policy is trained with cart and pole velocities removed from the observation; the learner adds stacked frames, a memory or a small estimator and compares reward curves from time-capped live runs.
- **Notation:** $\mathbf{o}_t$ versus $\mathbf{s}_t$, $\mathbf{o}_{t-h:t}$ (observation history, $h + 1$ observations), $b(\mathbf{s}_t)$ (belief)
- **Length:** 25 min

#### 1.3 `action-representations` — Action representations
- **Objective:** Choose what a policy outputs (joint or end-effector targets, absolute or relative, position, velocity, torque or impedance), and encode rotations and grippers so a network can learn them. Relate each choice to the calibration error and hardware it tolerates.
- **Concepts:** joint-space and end-effector actions; absolute targets versus deltas, and the reference frame of a delta; position, velocity, torque and impedance commands over a low-level controller, with the impedance law introduced here (commanded force is stiffness times position error plus damping times velocity error); error accumulation in deltas and calibration sensitivity in absolute poses; continuous rotation outputs; gripper commands; the inverse-kinematics solver's share of failures near singularities; normalising actions.
- **Prerequisites:** `partial-observability-on-robots`, `robotics-foundations/velocity-kinematics`, `robotics-foundations/rotations-and-orientation`
- **Practice:** new problem idea: `rotation-from-6d` (rotation matrix from a six-number network output by orthonormalising two column vectors, rejecting degenerate input); new problem idea: `delta-to-absolute-actions` (compose a chunk of gripper-frame pose deltas into absolute targets, each delta applied on the right of the previous target and the first to the gripper pose at the start of the chunk)
- **Labs:** `sim-arm-kinematic-calib` (action-space mode): the arm with hidden link and joint-offset errors now follows a policy's targets; the learner switches between absolute poses, relative poses and joint targets and compares tip error and jerk as the hidden errors grow.
- **Notation:** ${}^{G}\Delta\mathbf{T}$ (gripper-frame delta), $\mathbf{r}_1, \mathbf{r}_2 \in \mathbb{R}^3$ (six-number rotation output), $\mathbf{f} = \mathbf{K}_p(\mathbf{p}_d - \mathbf{p}) + \mathbf{K}_d(\dot{\mathbf{p}}_d - \dot{\mathbf{p}})$ (impedance law)
- **Length:** 30 min

#### 1.4 `policy-rates-and-latency` — Policy rates, latency and the loops underneath
- **Objective:** Place a slow network above fast controllers, account for the time between an observation and the action it causes, and keep motion smooth between policy outputs.
- **Concepts:** a policy at a few to tens of hertz above joint loops at hundreds of hertz or more; capture, inference and actuation delay, and the phase lag it adds; acting on stale observations; discarding the part of a prediction that is already in the past; interpolation, filtering and rate limits; asynchronous inference; training with the delay the robot will have; watchdogs when an output is late.
- **Prerequisites:** `action-representations`, `robotics-foundations/trajectory-generation`, `sensors-and-calibration/signals-and-frequency-response`
- **Practice:** new problem idea: `interpolate-policy-setpoints` (upsample low-rate policy targets to a whole number of controller ticks per policy period by linear interpolation from a given start, then clamp each tick's change from the previous command to $v_{\max}\,\Delta t_c$ per joint); new problem idea: `stale-action-index` (which of $k$ predicted actions to execute now: the time since capture divided by the step length, rounded down, in integer microseconds, or a hold when that index is $k$ or more)
- **Labs:** `sim-loop-latency` (slow-policy mode): the hovering quadrotor takes its velocity setpoints from a slow policy that holds position and visits fixed waypoints; the learner sets policy rate and inference delay and toggles interpolation and delay compensation while the inner loops stay unchanged.
- **Notation:** $\Delta t_\pi$ (policy period), $\Delta t_c$ (controller period), $T_d$ (observation-to-action delay)
- **Length:** 25 min

---

## Module 2: Perception for manipulation and navigation

Module slug: `perception-for-action`. Goal: turn camera, depth, LiDAR and touch into the quantities a robot acts on, and judge perception by the actions it supports.

**Readings:**
- Tedrake, *Robotic Manipulation: Perception, Planning, and Control*, MIT course notes, free online and updated yearly, the chapters "Geometric Pose Estimation", "Bin Picking" and "Deep Perception for Manipulation". Core. Geometry, contact and learning treated together.
- Mahler, Liang, Niyaz, Laskey, Doan, Liu, Aparicio Ojea and Goldberg (2017), "Dex-Net 2.0: Deep learning to plan robust grasps with synthetic point clouds and analytic grasp metrics", Robotics: Science and Systems, arXiv:1703.09312. Core. Labels from mechanics, learning from depth images.
- Xiang, Schmidt, Narayanan and Fox (2018), "PoseCNN: A convolutional neural network for 6D object pose estimation in cluttered scenes", Robotics: Science and Systems, arXiv:1711.00199. Core. Pose from images, with an error metric that handles symmetric objects.
- Wellhausen, Dosovitskiy, Ranftl, Walas, Cadena and Hutter (2019), "Where should I walk? Predicting terrain properties from images via self-supervised learning", *IEEE Robotics and Automation Letters*. Core. The robot's own contact with the ground supplies the labels.
- Lee, Zhu, Srinivasan, Shah, Savarese, Fei-Fei, Garg and Bohg (2019), "Making sense of vision and touch: self-supervised learning of multimodal representations for contact-rich tasks", ICRA, arXiv:1810.10191. Advanced. One compact feature learned from images, force and joint sensing, then used to insert pegs.

#### 2.1 `visual-representations-for-control` — Visual representations for control
- **Objective:** Choose cameras, crops and an image encoder for a visuomotor policy, and test whether a representation keeps the spatial detail the task needs.
- **Concepts:** fixed and wrist-mounted cameras, and occlusion by the arm itself; resolution at the contact point; global pooling versus spatial features; keypoints from spatial softmax; pretrained encoders, frozen or fine-tuned; depth and point-cloud inputs; random crops as augmentation; dependence on camera pose; probing a representation before training a policy on it.
- **Prerequisites:** `action-representations`, `deep-learning-foundations/transfer-learning`, `sensors-and-calibration/pinhole-and-intrinsics`
- **Practice:** new problem idea: `spatial-softmax-keypoints` (expected image coordinates of each feature channel at a given temperature)
- **Labs:** `sim-grasp-bench` (camera mode): the learner places a fixed and a wrist camera around the arm, sees both rendered views with occluded grasp points marked, and compares how well each view locates the object through a whole pick.
- **Notation:** $\mathbf{z}_t = \phi(\mathbf{I}_t)$ (image features), $\mathbf{f}_c = \sum_{u,v}\operatorname{softmax}(\mathbf{A}_c/\beta)_{uv}\,(u, v)$ with temperature $\beta$
- **Length:** 25 min

#### 2.2 `object-pose-estimation` — Object pose estimation
- **Objective:** Estimate an object's position and orientation from an image or point cloud, refine it by registration, and predict the error that reaches the gripper.
- **Concepts:** known objects, known categories and unseen objects; detection, segmentation and pose; correspondences and direct regression; point-to-point and point-to-plane registration, and its need for a good start; symmetric objects and ambiguous poses; pose error measured on model points; chaining pose, hand-eye and kinematic error; tracking the pose of an object being handled; when a task needs no pose at all.
- **Prerequisites:** `visual-representations-for-control`, `deep-learning-foundations/dense-prediction-and-video`, `sensors-and-calibration/hand-eye-calibration`
- **Practice:** new problem idea: `symmetric-pose-error` (mean model-point distance between an estimated and a true pose; for symmetric objects, each point under the true pose is matched to the nearest point under the estimated pose)
- **Labs:** `sim-hand-eye-arm` (object-pose mode): the wrist camera estimates the pose of a box and a mug and draws them as ghosts; the learner adds pose noise, a bad initial guess and a hand-eye error and sees each one arrive at the gripper tip.
- **Scope:** the objects are household and warehouse items to be handled. No pose estimation or tracking of people or vehicles.
- **Notation:** ${}^{C}\mathbf{T}_{O}$ (object in camera), ${}^{B}\mathbf{T}_{O} = {}^{B}\mathbf{T}_{G}\,{}^{G}\mathbf{T}_{C}\,{}^{C}\mathbf{T}_{O}$
- **Length:** 30 min

#### 2.3 `grasp-detection` — Grasp detection
- **Objective:** Score and select parallel-jaw and suction grasps from depth data, using contact mechanics to understand what the network's score should mean.
- **Concepts:** grasp parameters; contacts, friction cones and antipodal grasps; force closure in outline, and why two hard point contacts in 3-D cannot resist twisting about the line that joins them, while soft fingertips can; suction seals; analytic labels and labels from trials; learned grasp quality on partial point clouds; collision and reachability filtering; choosing one grasp from many; clutter and bin picking; slip and what to do after a failed attempt.
- **Prerequisites:** `object-pose-estimation`, `robotics-foundations/configuration-space`
- **Practice:** new problem idea: `antipodal-grasp-check` (whether two contacts with given inward normals form an antipodal grasp at a friction coefficient: true if the direction from each contact to the other lies within $\arctan\mu$ of that contact's own inward normal, boundary included to a stated tolerance)
- **Labs:** `sim-grasp-bench` (grasp mode): candidate grasps are drawn on a cluttered bin of groceries and coloured by score; the learner changes friction, gripper width and depth noise, filters by collision and reach, and executes the choice, whose success is scored from friction cones and pose error.
- **Notation:** $\mu$ (friction coefficient), $\alpha = \arctan\mu$ (cone half-angle), $q(\mathbf{g})$ (grasp quality)
- **Length:** 30 min

#### 2.4 `traversability-and-semantic-maps` — Traversability and semantic maps for navigation
- **Objective:** Combine learned semantics with geometry into a cost map a planner can use, and learn traversability from the robot's own experience of the ground.
- **Concepts:** why geometry alone misjudges tall grass and mud; projecting image semantics onto the ground; fusing class probabilities over time; costs from classes, slope and step height; unknown is not free; self-supervised labels from slip, vibration and energy use; a keep-clear margin around people and vehicles that grows with the robot's own speed and delay, with no prediction of where they will go; conservative costs outside the training data.
- **Prerequisites:** `visual-representations-for-control`, `deep-learning-foundations/dense-prediction-and-video`, `robotics-foundations/localisation-and-slam`, `robotics-foundations/graph-search-planning`
- **Practice:** new problem idea: `semantic-cost-grid` (traversal cost per cell: a fixed cost if the cell is unknown, otherwise infinity if the step height is above a limit, otherwise the expected class cost plus a weight times step height)
- **Labs:** `sim-occupancy-mapping` (traversability mode): the robot and its ray-cast LiDAR move out into an orchard with grass, mud, hoses and a worker; class labels come from the scene itself with noise added, not from a camera model. The learner blends geometric and semantic costs and watches the planned route change from a blocked one to a sensible one, always leaving the worker a wide margin.
- **Scope:** ground is classified by whether the learner's robot can cross it, and people and vehicles appear in the map only as space to stay out of. No following, approaching, identifying or predicting them, and no route planning to stay unseen.
- **Notation:** $p(c \mid \text{cell})$, $J_{\text{cell}} = \sum_c p(c \mid \text{cell})\,J_c$
- **Length:** 30 min

#### 2.5 `force-and-tactile-sensing` — Force and tactile sensing
- **Objective:** Use wrist-force and tactile signals for the part of a task cameras cannot see, and combine them with vision when their rates and meanings differ.
- **Concepts:** what is hidden at the moment of contact; force-torque sensing and tool-weight compensation; tactile arrays and camera-based tactile sensors; detecting contact, slip and jamming; fusing fast force with slow images; compliance as part of the policy; force limits as a safety boundary; sensor wear and drift.
- **Prerequisites:** `grasp-detection`, `sensors-and-calibration/measurement-models`, `robotics-foundations/robot-dynamics`
- **Practice:** new problem idea: `gripper-contact-onset` (first contact time from wrist-force samples and gripper orientations: rotate the tool's weight into the sensor frame, subtract it, and return the time of the first sample in the first run of m samples whose force magnitude is above a threshold, or none)
- **Labs:** `sim-grasp-bench` (contact mode): the arm pushes a plug into a socket, in a planar contact model with Coulomb friction, with the socket hidden by the gripper; the learner enables vision, force and touch in turn, sets stiffness and force limits and sees jams, slips and clean insertions.
- **Notation:** $\mathbf{w} = (\mathbf{f}, \boldsymbol{\tau})$ (wrench), $\mathbf{K}_p, \mathbf{K}_d$ (stiffness and damping)
- **Length:** 25 min

---

## Module 3: Imitation learning

Module slug: `imitation-learning`. Goal: learn skills from people safely, and handle the states a policy gets itself into.

**Readings:**
- Osa, Pajarinen, Neumann, Bagnell, Abbeel and Peters (2018), "An algorithmic perspective on imitation learning", *Foundations and Trends in Robotics*, arXiv:1811.06711. Core. The reference survey.
- Ross, Gordon and Bagnell (2011), "A reduction of imitation learning and structured prediction to no-regret online learning", AISTATS, arXiv:1011.0686. Core. The compounding-error analysis and dataset aggregation.
- Kelly, Sidrane, Driggs-Campbell and Kochenderfer (2019), "HG-DAgger: Interactive imitation learning with human experts", ICRA, arXiv:1810.02890. Core. The person decides when to take over, which suits robots better than relabelling.
- Mandlekar, Xu, Wong, Nasiriany, Wang, Kulkarni, Fei-Fei, Savarese, Zhu and Martín-Martín (2021), "What matters in learning from offline human demonstrations for robot manipulation", CoRL, arXiv:2108.03298. Core. A careful study of data quality, observations and model selection.
- Zhao, Kumar, Levine and Finn (2023), "Learning fine-grained bimanual manipulation with low-cost hardware", Robotics: Science and Systems, arXiv:2304.13705. Core. Action chunking and temporal ensembling.
- Chi, Xu, Feng, Cousineau, Du, Burchfiel, Tedrake and Song (2023), "Diffusion policy: visuomotor policy learning via action diffusion", Robotics: Science and Systems, arXiv:2303.04137. Core. Denoising whole action chunks, compared with mixture, energy-based and discretised policies.
- de Haan, Jayaraman and Levine (2019), "Causal confusion in imitation learning", NeurIPS, arXiv:1905.11979. Advanced. How more information can make a cloned policy worse.
- Peng, Kumar, Zhang and Levine (2019), "Advantage-weighted regression: simple and scalable off-policy reinforcement learning", arXiv:1910.00177. Advanced. Behaviour cloning weighted by exponentiated advantages, the method behind lesson 3.6.

#### 3.1 `collecting-demonstrations-safely` — Collecting demonstrations safely
- **Objective:** Plan and run a demonstration campaign that keeps people and hardware safe and yields varied, consistent and correctly timed episodes.
- **Concepts:** teleoperation, hand guiding and handheld grippers; what each interface loses (force, timing, viewpoint); speed, force and workspace limits during collection, with an emergency stop in reach; operator fatigue; a coverage plan for objects, positions and lighting; consistent strategy versus variety; recording corrections as well as clean runs; synchronised, versioned episodes; automatic quality checks; consent and privacy when recording in homes.
- **Prerequisites:** `policy-rates-and-latency`, `robotics-foundations/imitation-learning-for-robots`, `robotics-foundations/robot-safety`, `sensors-and-calibration/clocks-and-timestamps`
- **Practice:** new problem idea: `episode-quality-filter` (accept or reject logged episodes, returning the first reason that applies in this order: missing success label, too many dropped frames, a timestamp gap above the limit, a speed or force limit violation)
- **Labs:** `sim-imitation-table` (demonstrate mode): the learner teleoperates the arm to put cups on a rack under speed and force limits; a coverage map shows which start positions have been demonstrated and a checker flags unusable episodes.
- **Notation:** $\mathcal{D} = \{(\mathbf{o}_{0:T}, \mathbf{a}_{0:T-1})_i\}_{i=1}^{N}$
- **Length:** 30 min

#### 3.2 `behaviour-cloning-on-robots` — Behaviour cloning on robots
- **Objective:** Train a cloned policy on robot episodes with the right splits, normalisation and checkpoint choice, and recognise when it has learned a shortcut.
- **Concepts:** splitting by episode, never by frame; normalising states and actions, and outliers that squash the range; pauses and idle frames; loss on actions versus success on the task; why the lowest validation loss is often not the best checkpoint; copying the previous action and other causal confusion; masking inputs to find shortcuts; how performance grows with varied episodes and not just more of them.
- **Prerequisites:** `collecting-demonstrations-safely`, `visual-representations-for-control`, `reinforcement-learning/imitation-and-offline-rl`
- **Practice:** new problem idea: `quantile-action-normaliser` (per-dimension scaling to [-1, 1] from low and high quantiles of the training episodes only, with its inverse; quantiles interpolate linearly between sorted values, scaled values are clipped, so the inverse is exact only inside the quantile range, and a dimension whose two quantiles are equal maps to 0 and back to that value)
- **Labs:** `sim-imitation-table` (policy mode): a small state-based policy is cloned in the browser from the learner's own demonstrations; the learner changes the number and spread of episodes and compares action loss with success on fresh starts.
- **Notation:** $\mathcal{L}_{\text{BC}} = \mathbb{E}_{(\mathbf{o}, \mathbf{a}) \sim \mathcal{D}}\left[-\log\pi_\theta(\mathbf{a} \mid \mathbf{o})\right]$
- **Length:** 30 min

#### 3.3 `distribution-shift-and-corrections` — Distribution shift and human corrections
- **Objective:** Explain how small errors carry a robot into states nobody demonstrated, and fix it with corrective data gathered safely through human takeovers.
- **Concepts:** the policy's state distribution versus the demonstrator's; worst-case error growth: if a cloned policy errs with probability at most $\epsilon$ per step on the demonstrator's states, the bound on its extra cost grows as $T^2\epsilon$, while dataset aggregation (DAgger), whose $\epsilon$ is measured on the states the learner itself visits, brings the bound to order $T\epsilon$ when mistakes are recoverable; both are upper limits, not predictions; why relabelling actions after the fact is hard for a person; human-gated takeover; deciding which part of a rollout to keep; weighting corrections; demonstrating recoveries and injecting noise during collection; measuring intervention rate over rounds; other shifts (new objects, lighting, a moved camera) that corrections will not reach.
- **Prerequisites:** `behaviour-cloning-on-robots`, `safety-critical-autonomy/safety-architectures`
- **Practice:** new problem idea: `aggregate-interventions` (split logged rollouts into kept policy steps, dropped pre-takeover steps and corrective samples, using takeover flags and a window length)
- **Labs:** `sim-simplex-switch` (takeover mode): a person takes the safe controller's place; the learner lets a cloned policy drive the mobile robot down an empty warehouse aisle, takes over when it drifts, retrains on the corrections in the policy trainer's worker and watches the time between takeovers grow.
- **Notation:** $d^{\pi}(\mathbf{s})$ versus $d^{\pi_E}(\mathbf{s})$ with $\pi_E$ the demonstrator, $\epsilon$ (per-step error probability), $T$ (task horizon in steps)
- **Length:** 30 min

#### 3.4 `action-chunking` — Action chunking
- **Objective:** Predict and execute short sequences of actions, and choose chunk length and overlap to balance smoothness, error growth and reaction time.
- **Concepts:** fewer policy decisions per task, which can reduce compounding error, although longer chunks are harder to predict; chunks as a remedy for pauses and other non-Markov habits in demonstrations; prediction horizon versus execution horizon; open-loop time and slow reactions; blending overlapping chunks, which needs a new prediction every step, and what averaging destroys; stitching a new chunk onto motion already under way; chunk length in seconds, not steps.
- **Prerequisites:** `distribution-shift-and-corrections`, `policy-rates-and-latency`
- **Practice:** new problem idea: `temporal-ensemble` (normalised exponentially weighted average of the predictions from every chunk that still covers the current step, listed oldest first and with the oldest weighted most)
- **Labs:** `sim-imitation-table` (policy mode, chunk settings): policies shipped as weights run live; the learner sets how many steps the policy predicts and how many it executes, nudges the object mid-reach and sees the trade between smooth motion and late reactions.
- **Notation:** $\mathbf{a}_{t:t+k}$, $k$ (prediction horizon), $k_e \le k$ (execution horizon), $\Delta t_a$ (time per predicted action), $w_i = \exp(-m\,i) / \sum_j \exp(-m\,j)$ with $i = 0$ the oldest prediction and $m \ge 0$ (temporal ensembling queries the policy every step, so $k_e = 1$)
- **Length:** 25 min

#### 3.5 `expressive-policy-classes` — Policies for multimodal demonstrations
- **Objective:** Show why regression fails when people solve a task in several ways, and compare mixtures, discretised actions, diffusion and flow policies on quality, speed and ease of training.
- **Concepts:** the average of two good actions as a bad action; mixture outputs; discretised and autoregressive actions; denoising an action chunk conditioned on observations; flow matching with few integration steps; sampling time inside the control budget; committing to one mode across chunks; when a plain regression policy is enough; testing multimodality before paying for it.
- **Prerequisites:** `action-chunking`, `deep-learning-foundations/guided-and-latent-diffusion`
- **Practice:** new problem idea: `flow-action-sampler` (integrate a given velocity field from noise to an action with fixed Euler steps and clip to limits)
- **Labs:** `sim-imitation-table` (policy mode, two-strategy preset): this extends the pushing task suggested in `robotics-foundations/imitation-learning-for-robots`; demonstrations push a box around an obstacle on either side, and the learner runs regression, mixture and flow policies from shipped weights, compares their success and sampling time, and sees one drive straight into the obstacle.
- **Notation:** $\mathbf{a}^{\tau + \Delta\tau} = \mathbf{a}^{\tau} + \Delta\tau\,\mathbf{v}_\theta(\mathbf{a}^{\tau}, \tau, \mathbf{o})$, $\tau \in [0, 1]$, where $\tau = 0$ is noise and $\tau = 1$ is the action
- **Length:** 30 min

#### 3.6 `learning-from-mixed-quality-data` — Learning from mixed-quality data
- **Objective:** Use slow, failed and autonomous episodes as well as expert ones, and decide between filtering, weighting and offline reinforcement learning.
- **Concepts:** real robot datasets are mixtures; filtering by outcome and by return; weighted behaviour cloning; advantage weights and their temperature; what offline reinforcement learning can stitch together and what it needs (rewards, coverage); overestimated values for actions never tried; failures as training data for a success classifier; when more filtering costs more than it gains.
- **Prerequisites:** `behaviour-cloning-on-robots`, `reinforcement-learning/imitation-and-offline-rl`, `reinforcement-learning/actor-critic`
- **Practice:** new problem idea: `advantage-weights` (exponential weights from advantages at a temperature, clipped first and then normalised to mean one, with the effective sample size)
- **Labs:** `sim-policy-trainer` (fixed-dataset mode): an arm-reach dataset mixes expert, clumsy and failed episodes; the learner trains by plain, filtered and advantage-weighted cloning and compares each policy with the best behaviour in the data.
- **Notation:** $w(\mathbf{o}, \mathbf{a}) = \min\left(\exp(\hat{A}(\mathbf{o}, \mathbf{a})/\beta),\, w_{\max}\right)$
- **Length:** 25 min

---

## Module 4: Reinforcement learning and learned dynamics

Module slug: `rl-and-learned-dynamics`. Goal: pose control tasks so that reinforcement learning solves the task that was meant, explore without breaking anything, and learn models worth planning with.

**Readings:**
- Ng, Harada and Russell (1999), "Policy invariance under reward transformations: theory and application to reward shaping", ICML. Core. Which shaping terms leave the optimal policy unchanged.
- Dulac-Arnold, Levine, Mankowitz, Li, Paduraru, Gowal and Hester (2021), "Challenges of real-world reinforcement learning: definitions, benchmarks and analysis", *Machine Learning*. Core. Delays, constraints, partial observability and the other reasons benchmarks mislead.
- Rudin, Hoeller, Reist and Hutter (2021), "Learning to walk in minutes using massively parallel deep reinforcement learning", CoRL, arXiv:2109.11978. Core. Parallel simulation with a terrain curriculum.
- Pardo, Tavakoli, Levdik and Kormushev (2018), "Time limits in reinforcement learning", ICML, arXiv:1712.00378. Core. Why a timeout is not a failure.
- Brunke, Greeff, Hall, Yuan, Zhou, Panerati and Schoellig (2022), "Safe learning in robotics: from learning-based control to safe reinforcement learning", *Annual Review of Control, Robotics, and Autonomous Systems*, arXiv:2108.06266. Core. Sorts methods by how strong a safety guarantee each one gives.
- Chua, Calandra, McAllister and Levine (2018), "Deep reinforcement learning in a handful of trials using probabilistic dynamics models", NeurIPS, arXiv:1805.12114. Core. Ensembles with sampling-based planning.
- Luo, Xu, Wu and Levine (2025), "Precise and dexterous robotic manipulation via human-in-the-loop reinforcement learning", *Science Robotics*, arXiv:2410.21845. Advanced. Learning on the real arm with demonstrations and corrections.
- Wu, Escontrela, Hafner, Goldberg and Abbeel (2022), "DayDreamer: World models for physical robot learning", CoRL, arXiv:2206.14176. Frontier. World models trained on physical robots with no simulator.

#### 4.1 `posing-a-control-task` — Posing a control task for reinforcement learning
- **Objective:** Turn a robot task into observations, actions, episodes, resets and termination rules that an existing algorithm can solve, and find the design errors that look like algorithm failures.
- **Concepts:** targets for a low-level controller as actions; what is safe to observe at deployment; start-state distributions; true terminal states (a failure, or a success that ends the task) versus timeouts; bootstrapping through a timeout that is not part of the task, from the last observation before the reset; adding the time remaining to the observation when the deadline is part of the task; policies that learn to end the episode; control rate and its effect on discounting; curricula over start states and goals; action smoothness; checking the task with a scripted policy before training.
- **Prerequisites:** `partial-observability-on-robots`, `action-representations`, `reinforcement-learning/continuous-control`, `robotics-foundations/rl-and-sim-to-real`
- **Practice:** new problem idea: `timeout-aware-targets` (one-step value targets that stop at true terminal states and bootstrap through timeouts, given the value of each step's final observation before any reset)
- **Labs:** `sim-policy-trainer`: a small policy learns cart-pole balance or arm reaching in the browser with live reward curves; the learner edits observations, control rate, termination and resets and finds which edits stop it learning.
- **Notation:** $y_t = r_{t+1} + \gamma\,(1 - d_t)\,V(\mathbf{s}_{t+1})$, with $d_t = 1$ only when $\mathbf{s}_{t+1}$ is a true terminal state (failure or success) and never for a timeout
- **Length:** 30 min

#### 4.2 `reward-design-and-its-failures` — Reward design and its failure modes
- **Objective:** Write a reward for a robot task, predict how an optimiser will exploit it, and use shaping, constraints and success checks to close the gaps.
- **Concepts:** sparse success and dense guidance; potential-based shaping, which is guaranteed to leave the optimal policy unchanged when it uses the agent's own $\gamma$ and the potential is zero at every true terminal state; weighing terms with different units; penalties for effort, jerk and contact, and the policy that learns to stand still; classic exploits (hovering near the goal to collect reward, knocking the object, farming a resettable bonus); learned success classifiers and policies that fool them; reporting success separately from reward; watching rollouts, not curves; requirements that belong in constraints instead of weights.
- **Prerequisites:** `posing-a-control-task`, `reinforcement-learning/bellman-equations`
- **Practice:** new problem idea: `potential-based-shaping` (shaped rewards for a trajectory from a potential table, with the potential taken as zero if the last state is a true terminal, and the discounted sum of the shaping terms, which depends only on the two end points)
- **Labs:** `sim-policy-trainer` (reward-editor mode): the learner composes reward terms for the reaching arm, trains, and must spot which of the resulting policies score well while failing the task.
- **Notation:** $F(\mathbf{s}, \mathbf{s}') = \gamma\,\Phi(\mathbf{s}') - \Phi(\mathbf{s})$, whose discounted sum over $T$ steps is $\gamma^T\Phi(\mathbf{s}_T) - \Phi(\mathbf{s}_0)$
- **Length:** 30 min

#### 4.3 `training-in-parallel-simulation` — Training at scale in parallel simulation
- **Objective:** Train a control policy across thousands of simulated robots, and choose rollout length, batch size and curriculum so that the extra data is useful. Follow the recipe through legged locomotion for inspection as a case study.
- **Concepts:** wall-clock time versus sample efficiency; many short rollouts and the bias they bring; batch size, epochs and learning-rate control by KL; staggered resets; terrain and command curricula; solver and contact settings that a policy will exploit; joint targets through a simple controller; velocity-tracking rewards; seeds and variance; why on-policy methods are the usual choice here, and what off-policy methods need to compete (an in-practice note, reviewed yearly).
- **Prerequisites:** `reward-design-and-its-failures`, `reinforcement-learning/proximal-policy-optimisation`, `robotics-foundations/simulation-and-datasets`
- **Practice:** new problem idea: `terrain-curriculum-levels` (promote a parallel robot one terrain level if it walked at least an upper fraction of its commanded distance, demote it one level if it walked less than a lower fraction, and otherwise keep it; levels stop at the bottom and top, and a robot told to stand keeps its level)
- **Labs:** `sim-policy-trainer` (parallel mode): a grid of cart-poles trains together; the learner trades number of copies against rollout length at a fixed compute budget and time cap and compares learning curves over several seeds, with precomputed curves for the largest grids.
- **Notation:** $N_{\text{env}}$, $H_{\text{roll}}$ (steps per robot per update), batch $B = N_{\text{env}}H_{\text{roll}}$
- **Length:** 30 min

#### 4.4 `learning-on-real-hardware` — Learning on real hardware safely
- **Objective:** Let a policy improve on the physical robot while hard limits stay outside the learner's reach, and cut the number of trials with demonstrations, corrections and residuals.
- **Concepts:** exploration noise on motors and gearboxes; limits enforced below the policy; safety as a constraint with its own budget; multipliers for constraints, and why they allow violations during training; safety filters and how they bias the data; residual policies over a trusted controller; off-policy learning that reuses every logged transition, demonstrations and human corrections included; automatic resets and reset-free training; reward from sensors; hardware wear, supervision and stop rules.
- **Prerequisites:** `reward-design-and-its-failures`, `distribution-shift-and-corrections`, `safety-critical-autonomy/safety-filters`
- **Practice:** new problem idea: `constraint-multiplier-update` (projected multiplier updates over episodes from measured cost and a cost limit)
- **Labs:** `sim-safety-filter` (exploration mode): the crowd is removed and the mobile robot learns to dock among empty racks, trained by the policy trainer's worker; the learner sets exploration noise, a cost limit and the filter margin and compares learning speed, collisions and overridden commands.
- **Notation:** $\max_\pi J(\pi)$ subject to $J_C(\pi) \le d$, $\lambda \leftarrow \max\left(0,\ \lambda + \eta\,(J_C - d)\right)$
- **Length:** 30 min

#### 4.5 `learning-dynamics-from-logs` — Learning dynamics from logs
- **Objective:** Fit a model that predicts how a robot moves, on its own or as a correction to physics, and evaluate it over the horizon at which it will be used.
- **Concepts:** black-box, physics-based and residual models; predicting state changes instead of states; delay and actuator state as inputs; whether the logs excited the dynamics at all; data gathered in closed loop; one-step error versus multi-step rollout error; training on rollouts; uncertainty from ensembles; a model is only as wide as its data.
- **Prerequisites:** `posing-a-control-task`, `robotics-foundations/robot-dynamics`, `sensors-and-calibration/estimating-calibration-parameters`, `reinforcement-learning/model-based-rl`
- **Practice:** new problem idea: `open-loop-rollout-error` (one-step and h-step prediction error of a given model against a logged trajectory, as the root mean square over every valid start index and every state dimension)
- **Labs:** `sim-quadrotor-dynamics` (learned-residual mode): the quadrotor now carries a camera mount whose mass and drag are missing from the model; the learner fits a residual to logged flights in the policy trainer's worker and compares physics, black-box and residual rollouts, inside and outside the logged speeds.
- **Scope:** the model is of the learner's own robot, fitted to its own logs. A payload is a camera or a sensor and enters only as mass and drag; no model is fitted to anyone else's vehicle or to how a person moves.
- **Notation:** $\hat{\mathbf{s}}_{t+1} = f_{\text{phys}}(\mathbf{s}_t, \mathbf{a}_t) + g_\phi(\mathbf{s}_t, \mathbf{a}_t)$, $e_h$ (h-step error)
- **Length:** 30 min

#### 4.6 `planning-with-learned-models` — Planning with learned models
- **Objective:** Control a robot by searching over action sequences in a learned model, and stop the planner from exploiting the model's mistakes.
- **Concepts:** receding-horizon control with a learned model; random shooting, the cross-entropy method and path-integral weighting; warm starts and the time budget; planners find model errors; penalising ensemble disagreement; short horizons with a value at the end; latent and video world models for robots, with what they predict well and badly (an in-practice note, reviewed yearly); learned model versus learned policy.
- **Prerequisites:** `learning-dynamics-from-logs`, `policy-rates-and-latency`, `robotics-foundations/model-predictive-control`
- **Practice:** new problem idea: `cem-refit` (new mean and population standard deviation of each action from the given number of lowest-cost samples, with cost ties broken by sample index and a floor on the spread)
- **Labs:** `sim-policy-trainer` (planning mode): cart-pole is balanced by planning through a model learned from a few episodes in a time-capped run, with candidate rollouts fanned out in the scene; the learner changes horizon, ensemble size and disagreement penalty and catches the planner cheating.
- **Notation:** $\mathbf{a}^*_{0:H-1} = \arg\min\left(\sum_{h=0}^{H-1}\left[c(\hat{\mathbf{s}}_h, \mathbf{a}_h) + \kappa\,\sigma(\hat{\mathbf{s}}_{h+1})\right] + c_H(\hat{\mathbf{s}}_H)\right)$, with $\sigma$ the ensemble disagreement and $c_H$ the estimated cost beyond the horizon
- **Length:** 30 min

---

## Module 5: Sim-to-real transfer

Module slug: `sim-to-real-transfer`. Goal: measure the reality gap, close what can be modelled and make policies robust to the rest.

**Readings:**
- Tobin, Fong, Ray, Schneider, Zaremba and Abbeel (2017), "Domain randomization for transferring deep neural networks from simulation to the real world", IROS, arXiv:1703.06907. Core. Visual randomisation for object localisation.
- Peng, Andrychowicz, Zaremba and Abbeel (2018), "Sim-to-real transfer of robotic control with dynamics randomization", ICRA, arXiv:1710.06537. Core. The same idea applied to physics, with a policy that uses history.
- Hwangbo, Lee, Dosovitskiy, Bellicoso, Tsounis, Koltun and Hutter (2019), "Learning agile and dynamic motor skills for legged robots", *Science Robotics*, arXiv:1901.08652. Core. A learned actuator model as the key to transfer.
- Lee, Hwangbo, Wellhausen, Koltun and Hutter (2020), "Learning quadrupedal locomotion over challenging terrain", *Science Robotics*, arXiv:2010.11251. Core. A privileged teacher and a proprioceptive student.
- Kumar, Fu, Pathak and Malik (2021), "RMA: Rapid motor adaptation for legged robots", Robotics: Science and Systems, arXiv:2107.04034. Core. Adapting online from recent history.
- Kadian, Truong, Gokaslan, Clegg, Wijmans, Lee, Savva, Chernova and Batra (2020), "Sim2Real predictivity: does evaluation in simulation predict real-world performance?", *IEEE Robotics and Automation Letters*, arXiv:1912.06321. Core. Measures how well simulated results predict real ones, and tunes the simulator to raise that correlation.
- OpenAI, Akkaya, Andrychowicz, Chociej and colleagues (2019), "Solving Rubik's cube with a robot hand", arXiv:1910.07113. Advanced. Randomisation ranges that grow automatically.
- Li, Hsu, Gu, Pertsch and colleagues (2024), "Evaluating real-world robot manipulation policies in simulation", CoRL, arXiv:2405.05941. Core. The source of lesson 5.1's rank-violation metric; module 7 returns to it.

#### 5.1 `measuring-the-reality-gap` — Measuring the reality gap
- **Objective:** Measure how far a simulator is from the robot, by replaying actions and by comparing policy results, and say which decisions the simulator can be trusted with.
- **Concepts:** gaps in dynamics, actuation, contact, sensing, appearance and timing; replaying the same commands on both sides; trajectory error versus outcome error; paired trials from matched starts; correlation of sim and real success across policies; ranking errors, which matter most when choosing a policy; policies that exploit the simulator; a gap budget by source; the gap is specific to a task.
- **Prerequisites:** `posing-a-control-task`, `robotics-foundations/simulation-and-datasets`, `mathematics-for-machine-learning/covariance-and-correlation`
- **Practice:** new problem idea: `mean-max-rank-violation` (average over policies of the largest real success-rate gap among pairs that simulation orders wrongly)
- **Labs:** `sim-reality-gap`: two copies of an arm sliding a parcel, one the simulator and one a "real" twin with hidden friction, mass, delay and sensor offset; the learner replays the same commands on both, sees the paths separate and attributes the gap to its sources.
- **Notation:** $J_{\text{sim}}(\pi)$, $J_{\text{real}}(\pi)$, $\operatorname{corr}(J_{\text{sim}}, J_{\text{real}})$
- **Length:** 30 min

#### 5.2 `identifying-the-simulator` — Identifying simulator parameters
- **Objective:** Fit a simulator's physical parameters, delays and actuator behaviour to robot data, and tell which parameters the data can and cannot pin down.
- **Concepts:** simulation error as a least-squares problem; exciting motions that are safe to run; parameters that trade off against each other; friction and stiction; command delay and torque limits; learned actuator models from command and response logs; estimating a distribution of parameters instead of one value; validating on motions not used in the fit; knowing when the model structure is wrong.
- **Prerequisites:** `measuring-the-reality-gap`, `learning-dynamics-from-logs`, `mathematics-for-machine-learning/least-squares`
- **Practice:** new problem idea: `friction-and-delay-fit` (grid search for the viscous friction and command delay that replay a logged joint velocity trace with the least squared error, given the joint inertia, an explicit Euler step, delays in whole ticks and zero torque before the log starts; ties go to the shorter delay, then the lower friction)
- **Labs:** `sim-reality-gap` (identification mode): the "real" twin's friction, parcel mass and command delay are unknown; the learner designs a motion, fits the simulator to the twin's log, and sees the uncertainty ellipsoid stay long along the directions the motion never excited.
- **Notation:** $\boldsymbol{\xi}$ (simulator parameters), $\hat{\boldsymbol{\xi}} = \arg\min_{\boldsymbol{\xi}}\sum_t\left\|\mathbf{W}\left(\mathbf{s}_t^{\text{real}} - \mathbf{s}_t^{\text{sim}}(\boldsymbol{\xi})\right)\right\|^2$, where the diagonal $\mathbf{W}$ puts states with different units on one scale
- **Length:** 30 min

#### 5.3 `domain-randomisation-in-practice` — Domain randomisation in practice
- **Objective:** Choose what to randomise, how widely and how often, and find the point where robustness turns into timidity.
- **Concepts:** randomising around an identified centre; per-episode parameters versus per-step noise; delays, pushes and sensor offsets as well as mass and friction, since which ones matter depends on the task; correlated parameters and impossible combinations; robust but conservative policies; policies with memory as implicit identification; growing ranges from performance at the edges; ablating each randomisation to find the ones this task needs; checking against a held-out simulator before the robot.
- **Prerequisites:** `identifying-the-simulator`, `training-in-parallel-simulation`
- **Practice:** new problem idea: `expand-randomisation-range` (widen or narrow each end of a parameter range from recent success rates at that end, within hard limits)
- **Labs:** `sim-reality-gap` (randomisation mode): sliders set the training range of friction, mass and delay; policies trained in advance at each setting run live on both copies, and the learner reads success in simulation and on the hidden twin and looks for the range that transfers without becoming slow.
- **Notation:** $\boldsymbol{\xi} \sim p_\psi(\boldsymbol{\xi})$, $\max_\pi\mathbb{E}_{\boldsymbol{\xi} \sim p_\psi}[J(\pi, \boldsymbol{\xi})]$
- **Length:** 30 min

#### 5.4 `privileged-training-and-adaptation` — Privileged training and online adaptation
- **Objective:** Train with information only a simulator has, distil it into a policy that uses only onboard sensors, and let the robot infer its conditions from recent history.
- **Concepts:** privileged state (friction, terrain height, contact forces); teacher and student; critics that see more than actors; what a student can never recover from its sensors; collecting student data in the student's own states; encoding hidden parameters from a window of states and actions; adaptation versus robustness; adapting too fast on noisy data; detecting that conditions lie outside the training range.
- **Prerequisites:** `domain-randomisation-in-practice`, `partial-observability-on-robots`, `distribution-shift-and-corrections`
- **Practice:** new problem idea: `parcel-mass-from-history` (least-squares estimate of an unknown parcel mass moving along one horizontal axis, from a window of applied forces, given friction forces and measured accelerations; returns the prior when the sum of squared accelerations is below a threshold)
- **Labs:** `sim-reality-gap` (adaptation mode): the parcel's mass and the floor's friction change mid-run; the learner compares a fixed robust policy with one that estimates the change from a history window, and tunes the window against noise.
- **Notation:** $\mathbf{e}_t$ (privileged state, which includes $\boldsymbol{\xi}$), $\mathbf{z}_t = \mu(\mathbf{e}_t)$ (teacher's encoding), $\hat{\mathbf{z}}_t = \hat{\mu}(\mathbf{o}_{t-h:t}, \mathbf{a}_{t-h:t-1})$ (student's estimate from onboard signals)
- **Length:** 30 min

#### 5.5 `crossing-the-visual-gap` — Crossing the visual gap
- **Objective:** Transfer camera-based policies and detectors from rendered to real images with randomised rendering, captured scenes and a small amount of real data, and check that the improvement is on the target task.
- **Concepts:** why textures, light and lens effects break a rendered-only model; randomised appearance and camera pose; realistic rendering versus varied rendering; scanning real scenes into the simulator; intermediate inputs with a smaller gap (depth, masks, keypoints) and the noise real depth sensors add; mixing real and simulated batches; labels for free, and where they are subtly wrong; measuring on real images from the first day.
- **Prerequisites:** `domain-randomisation-in-practice`, `visual-representations-for-control`, `sensors-and-calibration/lens-distortion`
- **Practice:** new problem idea: `mix-domain-batches` (number of real and simulated samples in each batch for a target real fraction: the real count is the carried remainder plus $\rho$ times the batch size, rounded down after adding a stated tolerance, and what is left over is carried, so the long-run ratio is exact)
- **Labs:** `sim-perception-degradation-sweep` (rendered-training mode): the detector on the delivery robot was trained only on rendered images; the learner chooses among variants trained with more varied rendering or a few real images, shown through their recorded detections on a fixed image set, and reads which conditions improve and which do not.
- **Scope:** a detector is improved so the delivery robot stops in time, and its misses are reported as faults to fix. No content on what would make a person, vehicle or object harder to detect.
- **Notation:** $\mathcal{D}_{\text{sim}}$, $\mathcal{D}_{\text{real}}$, $\rho$ (real fraction of a batch)
- **Length:** 25 min

---

## Module 6: Vision-language-action models

Module slug: `vision-language-action-models`. Goal: understand, adapt and serve policies pretrained across robots and conditioned on language.

**Readings:**
- Brohan, Brown, Carbajal and colleagues (2023), "RT-2: Vision-language-action models transfer web knowledge to robotic control", CoRL, arXiv:2307.15818. Core. Actions as tokens in a vision-language model.
- Open X-Embodiment Collaboration (2024), "Open X-Embodiment: Robotic learning datasets and RT-X models", ICRA, arXiv:2310.08864. Core. Pooling data across robots, and what that takes.
- Khazatsky, Pertsch, Nair and colleagues (2024), "DROID: A large-scale in-the-wild robot manipulation dataset", Robotics: Science and Systems, arXiv:2403.12945. Core. Demonstrations from many operators in many real scenes, and what that variety buys.
- Kim, Pertsch, Karamcheti and colleagues (2024), "OpenVLA: An open-source vision-language-action model", CoRL, arXiv:2406.09246. Core. An open model with adaptation experiments.
- Octo Model Team (2024), "Octo: An open-source generalist robot policy", Robotics: Science and Systems, arXiv:2405.12213. Core. An open policy designed to be fine-tuned to new sensors and action spaces.
- Black, Brown, Driess and colleagues (2025), "π0: A vision-language-action flow model for general robot control", Robotics: Science and Systems, arXiv:2410.24164. Advanced. A flow-based action head on a vision-language backbone.
- Pertsch, Stachowicz, Ichter, Driess, Nair, Vuong, Mees, Finn and Levine (2025), "FAST: Efficient action tokenization for vision-language-action models", arXiv:2501.09747. Advanced. Why binning every action step separately works badly at high control rates, and a compressed alternative.
- Ahn, Brohan, Brown and colleagues (2022), "Do as I can, not as I say: grounding language in robotic affordances", CoRL, arXiv:2204.01691. Core. A language model proposes, learned value functions decide what is feasible.

#### 6.1 `inside-a-vla` — Inside a vision-language-action model
- **Objective:** Trace an image and an instruction through a vision-language-action model to a chunk of motor targets, and compare action tokens with diffusion and flow action heads.
- **Concepts:** reusing a vision-language backbone; adding robot state and several cameras; binned action tokens and their resolution limit; compressed action tokens in outline (an in-practice note, reviewed yearly); diffusion and flow action experts; what web pretraining gives (objects, words) and does not give (contact, dynamics); inference time and memory; instructions the model ignores.
- **Prerequisites:** `expressive-policy-classes`, `robotics-foundations/robot-foundation-models`, `transformers-and-language-models/multimodal-models`
- **Practice:** new problem idea: `bin-action-tokens` (clip continuous actions to per-dimension limits, map them to $K$ uniform bins with the top edge in the last bin, map tokens back to bin centres, and return the worst-case error of half a bin, which holds only for actions inside the limits)
- **Labs:** `sim-tabletop-arm` (instruction mode): the learner picks from a fixed set of instructions for the household scene and replays recorded rollouts with action tokens and chunks drawn along the gripper path. The rollouts are scripted to show how such a model behaves, and labelled so, because no pretrained model has seen this toy scene. The learner then swaps the instruction and checks whether the motion changes.
- **Scope:** every instruction names an object and a place in the household scene. None refers to finding, going to or following a person.
- **Notation:** $\pi_\theta(\mathbf{a}_{t:t+k} \mid \mathbf{o}_t, \ell)$, $\ell$ (instruction), $K$ (bins per dimension)
- **Length:** 30 min

#### 6.2 `cross-embodiment-datasets` — Cross-embodiment datasets
- **Objective:** Combine data from different robots into one training set without mixing incompatible conventions, and judge whether pooled data helps the target robot.
- **Concepts:** different arms, grippers, cameras and rates; aligning frames, units, gripper signs and time steps; padding and masks for missing action dimensions; per-dataset statistics; weighting so that large datasets do not drown small ones; language labels, missing or added later; near-duplicates and leakage into evaluation; licences and consent; positive and negative transfer; dataset cards.
- **Prerequisites:** `inside-a-vla`, `collecting-demonstrations-safely`, `sensors-and-calibration/extrinsic-calibration-problem`
- **Practice:** new problem idea: `align-embodiment-actions` (map action vectors from several robots into one shared layout with unit and sign fixes and a validity mask)
- **Labs:** `sim-hand-eye-arm` (dataset-conventions mode): one demonstration is replayed as logged by three arms with different base frames, camera mounts and gripper signs; the learner fixes the conventions until all three motions overlay.
- **Notation:** $\mathbf{m} \in \{0, 1\}^{D}$ (action mask), $w_j$ (dataset weight)
- **Length:** 25 min

#### 6.3 `adapting-a-vla-to-a-robot` — Adapting a VLA to a new robot
- **Objective:** Fine-tune a pretrained policy for one robot and task with limited demonstrations, serve it within the robot's latency budget, and compare it with a small policy trained from scratch.
- **Concepts:** full, low-rank and head-only fine-tuning; how many demonstrations and how varied; keeping the pretraining action convention or replacing it; forgetting; quantisation and on-board versus remote inference; asynchronous chunks, where a server that keeps up can still leave the robot out of actions; choosing the overlap from the worst-case delay; behaviour when the network drops; the from-scratch baseline that is too often left out; licence and provenance of weights.
- **Prerequisites:** `cross-embodiment-datasets`, `policy-rates-and-latency`, `transformers-and-language-models/parameter-efficient-fine-tuning`
- **Practice:** new problem idea: `async-chunk-gaps` (control ticks in a given span with no usable action, where a chunk whose observation was captured at $s$ and that arrives $T_d$ later covers the ticks $s + T_d \le t < s + k\,\Delta t_a$; all times in integer milliseconds, with a capture time and delay given for each chunk)
- **Labs:** `sim-imitation-table` (remote-policy mode): the arm now receives its action chunks from a simulated policy server; the learner sets inference time, network jitter, chunk length and overlap and finds the settings where the robot stalls, jerks or runs smoothly.
- **Notation:** $T_{\text{inf}}$ (inference time); with a new inference every $k_e$ steps, the server keeps up if $k_e\,\Delta t_a \ge T_{\text{inf}}$, and after the first chunk arrives the robot never runs out of actions if $(k - k_e)\,\Delta t_a \ge T_d$, both taken at the worst-case delay
- **Length:** 30 min

#### 6.4 `language-and-long-tasks` — Language, planning and long tasks
- **Objective:** Break a household instruction into skills a robot has, check that each step is feasible and safe before it runs, and recover when a step fails.
- **Concepts:** skills with preconditions and effects; language models as proposers of plans; grounding in what the robot can do now; checking a plan against a symbolic state; detecting whether a step succeeded; replanning and giving up; success over many steps multiplies; ambiguous or unsafe requests and asking a person; text in the scene is not an instruction from the user; keeping hard limits outside the language model.
- **Prerequisites:** `inside-a-vla`, `production-ai-systems/planning-and-verification`, `production-ai-systems/prompt-injection-and-ai-security`
- **Practice:** new problem idea: `skill-plan-check` (first step of a skill sequence whose preconditions fail, given a start state and each skill's effects)
- **Labs:** `sim-tabletop-arm` (instruction mode, multi-step preset): a table must be cleared with scripted candidate plans; the learner writes the feasibility and success checks, then removes an object mid-plan and sees whether the robot notices.
- **Scope:** household and warehouse tasks only. Misleading text in a scene is taught as something the learner's own robot must ignore, using fixed presets; no steps for writing instructions that take over someone else's model or robot.
- **Notation:** $P(\text{task}) = \prod_i p_i$, where $p_i$ is the chance that step $i$ succeeds given that the earlier ones did (a plain product of separate success rates only if the steps are independent)
- **Length:** 25 min

---

## Module 7: Evaluating and deploying robot policies

Module slug: `evaluation-and-deployment`. Goal: say honestly how good a policy is, and run it with something watching it.

**Readings:**
- Kress-Gazit, Hashimoto, Kuppuswamy, Shah, Horgan, Richardson, Feng and Burchfiel (2024), "Robot learning as an empirical science: best practices for policy evaluation", arXiv:2409.09491. Core. How to plan, run and report robot trials.
- Li, Hsu, Gu, Pertsch and colleagues (2024), "Evaluating real-world robot manipulation policies in simulation", CoRL, arXiv:2405.05941. Core. When a simulator can stand in for real trials; introduced in module 5.
- Fu, Norouzi, Nachum, Tucker, Wang and colleagues (2021), "Benchmarks for deep off-policy evaluation", ICLR, arXiv:2103.16596. Advanced. How unreliable estimates from logged data can be.
- Brown, Cai and DasGupta (2001), "Interval estimation for a binomial proportion", *Statistical Science*. Core. Why the textbook interval fails for small samples.
- Vincent, Nishimura, Itkina, Shah, Schwager and Kollar (2024), "How generalizable is my behavior cloning policy? A statistical approach to trustworthy performance evaluation", *IEEE Robotics and Automation Letters*, arXiv:2405.05439. Core. Performance bounds from few rollouts.
- Snyder, Hancock, Badithela, Dixon, Miller, Ambrus, Majumdar, Itkina and Nishimura (2025), "Is your imitation learning policy better than mine? Policy comparison with near-optimal stopping", Robotics: Science and Systems, arXiv:2503.10966. Advanced. Comparing two policies while being allowed to stop early.
- Agia, Sinha, Yang, Cao, Antonova, Pavone and Bohg (2024), "Unpacking failure modes of generative policies: runtime monitoring of consistency and progress", CoRL, arXiv:2410.04640. Advanced. Monitors designed for chunked generative policies.

#### 7.1 `offline-evaluation-and-its-limits` — Offline evaluation and its limits
- **Objective:** Use validation error, logged data and simulation to discard bad policies cheaply, and state what none of them can show about the robot.
- **Concepts:** action error versus closed-loop success; importance sampling and its collapse over long episodes; why the logging policy's action probabilities must be recorded, and why human demonstrations and deterministic policies break the method; fitted value estimates and their bias; policies whose actions the logs never contain; replay tests that ignore the policy's effect on the world; simulation as a ranking tool with a measured correlation; offline checks as a gate before hardware; regression sets of known hard scenes; choosing checkpoints without touching the final test.
- **Prerequisites:** `learning-from-mixed-quality-data`, `measuring-the-reality-gap`, `reinforcement-learning/monte-carlo-methods`
- **Practice:** new problem idea: `off-policy-value-estimate` (ordinary and weighted importance-sampling estimates of a policy's return from logged episodes with recorded action probabilities, with the effective sample size; if every weight is zero, all three results are 0)
- **Labs:** `sim-policy-trainer` (offline-evaluation mode): several Gaussian reach policies, whose action densities are known, are ranked by action error, by an importance-sampling estimate and by true rollouts; the learner changes horizon and logging policy and sees the offline rankings come apart. The policies ship as weights, so the true rollouts run live.
- **Notation:** $\hat{J}_{\text{IS}} = \frac{1}{n}\sum_i\left(\prod_t\frac{\pi(\mathbf{a}_t^{(i)} \mid \mathbf{o}_t^{(i)})}{\pi_\beta(\mathbf{a}_t^{(i)} \mid \mathbf{o}_t^{(i)})}\right)G^{(i)}$, $n_{\text{eff}}$
- **Length:** 30 min

#### 7.2 `designing-real-robot-trials` — Designing real-robot trials
- **Objective:** Plan a comparison on hardware so that the difference measured comes from the policies and not from the room, the operator or the order of testing.
- **Concepts:** success criteria written down before testing; starting conditions fixed, matched and photographed; interleaved and randomised order; blinding the person who resets and scores; drift in batteries, lighting, grippers and calibration; in-distribution, shifted and new conditions reported apart; partial credit and failure categories; every trial counted, including aborted ones; baselines tuned with equal care; safety rules and stop authority during trials.
- **Prerequisites:** `offline-evaluation-and-its-limits`, `ai-research-methods/experimental-controls`
- **Practice:** new problem idea: `balanced-trial-order` (interleaved run order in which every policy meets every start condition equally often, built from given block permutations)
- **Labs:** `sim-tabletop-arm` (trial-bench mode): the learner schedules and scores two policies, shipped as weights that run live, while a hidden drift in lighting and gripper friction runs in the background; a poor schedule names the wrong winner.
- **Notation:** $n$ (trials per policy), $k$ (successes)
- **Length:** 30 min

#### 7.3 `success-rate-intervals` — Honest success rates from few trials
- **Objective:** Put an interval on a success rate from a handful of trials, say what the trials do and do not support, and choose the number of trials from the precision needed.
- **Concepts:** success as a binomial outcome; why the normal interval fails near 0 and 1; score and exact intervals, and what coverage means; ten successes in ten trials still allow a true rate of 69 % (two-sided 95 % exact interval); trials needed for a given width; trials that are not independent; pooling across objects and conditions, and what it hides; reporting counts, not only percentages.
- **Prerequisites:** `designing-real-robot-trials`, `mathematics-for-machine-learning/confidence-intervals`
- **Practice:** existing problem idea: `wilson-interval` (from `mathematics-for-machine-learning/confidence-intervals`); new problem idea: `exact-binomial-interval` (two-sided exact interval for a success rate from k successes in n trials at a given level, by bisection on binomial tails to a stated tolerance, with a lower end of 0 when k = 0 and an upper end of 1 when k = n)
- **Labs:** `sim-rare-event-estimation` (few-trials mode): a robot with a hidden success rate is run a few times; the learner sets the number of trials, repeats the experiment hundreds of times and sees how often each kind of interval covers the truth.
- **Notation:** $\hat{p} = k/n$, $[p_L, p_U]$, $1 - \alpha$ (confidence level)
- **Length:** 25 min

#### 7.4 `comparing-two-policies` — Comparing two policies
- **Objective:** Test whether one policy beats another with an exact test that fits the design, and fix the number of trials and the stopping rule before running them.
- **Concepts:** the null hypothesis, and what a p-value does not say; Fisher's exact test for two separate sets of trials (18 of 20 against 12 of 20 gives a one-sided p of about 0.03); other exact tests give other values, so the test is named in the plan; paired starts, which need a paired test (exact McNemar on the discordant pairs) instead; trials needed to detect a given improvement; why repeating a fixed-size test after every trial inflates false positives; sequential tests whose stopping rule and maximum trial count are fixed before the first trial; many tasks and multiple comparisons; variation across seeds, objects and days; reporting the size of the difference with its uncertainty.
- **Prerequisites:** `success-rate-intervals`, `mathematics-for-machine-learning/hypothesis-testing`, `ai-research-methods/seeds-and-significance`
- **Practice:** new problem idea: `exact-two-policy-test` (one-sided Fisher exact p-value for the null that policy A is no better than policy B, from successes and trials for each)
- **Labs:** `sim-rare-event-estimation` (few-trials mode, two-robot preset): two robots with hidden success rates are run a few times each; the learner sets the number of trials and a stopping rule, repeats the experiment hundreds of times and sees how often the worse robot wins and how often checking after every trial finds a difference that is not there.
- **Notation:** $H_0: p_A \le p_B$, $\alpha$ (significance level), $1 - \beta$ (power)
- **Length:** 30 min

#### 7.5 `deploying-behind-a-monitor` — Deploying a learned policy behind a runtime monitor
- **Objective:** Wrap a learned policy in checks it cannot override, detect that it is failing before the failure matters, and choose a fallback that is safe in the middle of a task.
- **Concepts:** hard limits on speed, force and workspace outside the network; a task envelope based on the evaluated conditions; monitors for unfamiliar inputs, disagreeing action chunks and lack of progress; thresholds set from successful runs with a false-alarm budget; detection delay against time to harm; fallbacks while holding an object, where stopping is not always safest; asking a person and handing over; staged rollout from supervised to unattended; logging for diagnosis and new training data; re-evaluating after every update.
- **Prerequisites:** `comparing-two-policies`, `action-chunking`, `safety-critical-autonomy/runtime-monitors`, `safety-critical-autonomy/uncertainty-and-ood-detection`, `safety-critical-autonomy/graceful-degradation`
- **Practice:** new problem idea: `chunk-disagreement-alarm` (compare consecutive action chunks by the mean Euclidean distance between the actions they predict for the same times, and return the tick of the m-th prediction in a row above a threshold, or none; a pair with no overlap resets the count)
- **Labs:** `sim-runtime-monitor` (learned-policy mode): the arm beside the person now brings objects to a fixed hand-over point with a learned policy, and stops there; the learner sets familiarity, consistency and progress monitors, injects failures and compares caught failures with needless stops.
- **Scope:** injected failures are ordinary ones from a fixed menu (an unfamiliar object, a slipped grasp, a stalled policy). The monitor protects the person beside the arm, who is only ever someone to give way to, or who takes an object from the fixed hand-over point once the arm has stopped. No content on inputs built to get past a monitor.
- **Notation:** $s_t$ (monitor score), $\tau_{\text{alarm}}$ (threshold), $T_{\text{detect}}$
- **Length:** 35 min

#### 7.6 `capstone-learned-skill` — Capstone: a learned skill, from data to deployment
- **Objective:** Take one assistive skill (fetching a chosen item and bringing it to a fixed hand-over point) from data collection to a monitored deployment, and write an evaluation report another engineer could repeat.
- **Concepts:** integrating the course; a scripted baseline; a data plan with safety rules; the choice of observations, actions and policy class with its reasons; one round of corrections; evaluation plan fixed before testing; intervals and failure analysis; monitor, fallback and operating limits; stating what was not tested.
- **Prerequisites:** `deploying-behind-a-monitor`, `expressive-policy-classes`, `distribution-shift-and-corrections`
- **Practice:** none (capstone)
- **Labs:** `sim-tabletop-arm` (capstone mode): the learner demonstrates, trains (in the policy trainer's worker), corrects and wraps a small policy, then a hidden set of seeded trials with new object positions, a camera knock and a person reaching in scores success, interventions and unsafe events separately.
- **Scope:** the limits of every lesson it draws on apply. The skill places a household item at a fixed hand-over point and stops. It never locates, moves towards or follows the person, who is otherwise kept clear of.
- **Notation:** none new
- **Length:** 90 min

<!-- prettier-ignore-end -->
