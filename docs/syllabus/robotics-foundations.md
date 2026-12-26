# Robotics Foundations

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Learn · Slug: `robotics-foundations`

## Summary

The core of modern robotics for machine-learning engineers: how robots represent space and motion, how they sense and estimate their state, how they plan and control movement, and how learning methods (imitation, reinforcement learning, robot foundation models) are changing each of these. The course is grounded in a running project, a low-cost robot arm that learners model, simulate and finally build and program, with a simulation-only path for those without hardware.

This course opens the Robotics and autonomous systems section (see `workflow.md`, Phase C additions). Its introductory lessons on sensors, cameras, Kalman and particle filters, SLAM, robot safety and robot learning are developed in depth by [Sensors and Calibration](sensors-and-calibration.md), [State Estimation and Sensor Fusion](state-estimation-and-sensor-fusion.md), [Aerial Robotics: Drones](aerial-robotics-drones.md), [Safety-Critical and Defence-Relevant Autonomy](safety-critical-autonomy.md) and [Machine Learning for Robots](machine-learning-for-robots.md).

## Prerequisites

- `mathematics-for-machine-learning`: linear transformations, orthogonal matrices, affine maps, Jacobians, optimisation, Gaussians and Bayes' rule.
- `reinforcement-learning`, modules 1-3, for the robot-learning module.
- `deep-learning-foundations` modules 1-4 and `transformers-and-language-models` module 8 for the foundation-model lessons.

## Modules

1. Robots and space (3 lessons)
2. Kinematics (4)
3. Actuation, dynamics and control (5)
4. Perception and state estimation (5)
5. Motion planning (4)
6. Robot learning (4)
7. Building a robot (3)

---

## Module 1: Robots and space

Module slug: `robots-and-space`. Goal: describe where things are and how they are oriented.

#### 1.1 `what-is-a-robot` — What a robot is made of
- **Objective:** Describe a robot as sensors, actuators, compute and software connected in a sense-plan-act loop, and survey robot types from arms and mobile bases to legged and humanoid robots.
- **Concepts:** sensors and actuators; embedded and onboard compute; the perception-planning-control loop; manipulators, mobile robots, legged robots, drones and humanoids; degrees of freedom; classical versus learned control pipelines.
- **Prerequisites:** `mathematics-for-machine-learning/affine-maps`
- **Practice:** none (orientation lesson)
- **Labs:** idea: a robot anatomy diagram linking each component to the lessons that cover it
- **Notation:** DoF
- **Length:** 15 min

#### 1.2 `rotations-and-orientation` — Representing rotations
- **Objective:** Represent 3D orientation with rotation matrices, Euler angles, axis-angle and unit quaternions, convert between them, and understand gimbal lock and interpolation.
- **Concepts:** the rotation group and its properties; elementary rotations; Euler angle conventions and gimbal lock; axis-angle and Rodrigues' formula; unit quaternions and quaternion multiplication; spherical interpolation; numerical re-orthonormalisation.
- **Prerequisites:** `what-is-a-robot`, `mathematics-for-machine-learning/orthonormal-bases`
- **Practice:** new problem idea: `quat-to-matrix` (rotation matrix from a unit quaternion)
- **Labs:** idea: a 3D object rotated by Euler sliders, showing gimbal lock, next to a quaternion control
- **Notation:** $SO(3)$, $\mathbf{R}$, $(\phi, \theta, \psi)$, $\mathbf{q} = (w, x, y, z)$, $\hat{\boldsymbol{\omega}}\theta$
- **Length:** 30 min

#### 1.3 `rigid-body-transforms` — Frames and rigid-body transforms
- **Objective:** Attach coordinate frames to robot parts and the world, express poses as homogeneous transforms, and compose and invert transforms to move points between frames.
- **Concepts:** coordinate frames; poses; homogeneous transformation matrices; composition and inversion; transform trees; the special Euclidean group; frame naming conventions to avoid mistakes.
- **Prerequisites:** `rotations-and-orientation`
- **Practice:** new problem idea: `compose-transforms` (compose and invert 4x4 homogeneous transforms)
- **Labs:** `two-link-arm` (frame display)
- **Notation:** $SE(3)$, ${}^A\mathbf{T}_B = \begin{bmatrix}\mathbf{R} & \mathbf{p}\\ \mathbf{0}^\top & 1\end{bmatrix}$, ${}^A\mathbf{T}_C = {}^A\mathbf{T}_B\,{}^B\mathbf{T}_C$
- **Length:** 25 min

---

## Module 2: Kinematics

Module slug: `kinematics`. Goal: relate joint values to where the robot's parts are and how fast they move.

#### 2.1 `forward-kinematics` — Forward kinematics
- **Objective:** Compute the pose of a robot's end effector from its joint angles by chaining link transforms, using a systematic convention for describing serial manipulators.
- **Concepts:** links and joints (revolute, prismatic); kinematic chains; link transforms; Denavit-Hartenberg parameters; product-of-exponentials form in outline; workspace.
- **Prerequisites:** `rigid-body-transforms`
- **Practice:** new problem idea: `planar-arm-fk` (end-effector position of a planar n-link arm)
- **Labs:** `two-link-arm`
- **Notation:** $\mathbf{q}$, $(a_i, \alpha_i, d_i, \theta_i)$, $\mathbf{T}(\mathbf{q})$
- **Length:** 25 min

#### 2.2 `inverse-kinematics` — Inverse kinematics
- **Objective:** Find joint angles that place the end effector at a target pose, analytically for simple arms and numerically with Jacobian-based iteration, and handle multiple and missing solutions.
- **Concepts:** analytic solutions for planar arms; multiple solutions (elbow up and down); unreachable targets; numerical IK as optimisation; Jacobian transpose and pseudoinverse methods; damped least squares; joint limits.
- **Prerequisites:** `forward-kinematics`, `mathematics-for-machine-learning/pseudoinverse`
- **Practice:** new problem idea: `two-link-ik` (joint angles for a planar two-link arm or report unreachable)
- **Labs:** `two-link-arm` (drag the target)
- **Notation:** $\mathbf{q}^* = \arg\min_\mathbf{q}\|\mathbf{x}(\mathbf{q}) - \mathbf{x}_{\text{target}}\|^2$
- **Length:** 30 min

#### 2.3 `velocity-kinematics` — Velocity kinematics and singularities
- **Objective:** Relate joint velocities to end-effector velocities with the manipulator Jacobian, identify singular configurations, and map forces to joint torques.
- **Concepts:** manipulator Jacobian; linear and angular velocity; singularities and loss of mobility; manipulability; resolved-rate control; static force-torque relation $\boldsymbol{\tau} = \mathbf{J}^\top\mathbf{F}$.
- **Prerequisites:** `inverse-kinematics`, `mathematics-for-machine-learning/jacobians`
- **Practice:** none
- **Labs:** `two-link-arm` (manipulability ellipse)
- **Notation:** $\dot{\mathbf{x}} = \mathbf{J}(\mathbf{q})\dot{\mathbf{q}}$, $\boldsymbol{\tau} = \mathbf{J}^\top\mathbf{F}$
- **Length:** 25 min

#### 2.4 `mobile-robot-kinematics` — Mobile robot kinematics
- **Objective:** Model differential-drive and car-like robots, integrate their motion over time, and understand non-holonomic constraints and odometry drift.
- **Concepts:** differential drive; unicycle model; car-like (bicycle) model; non-holonomic constraints; odometry from wheel encoders; numerical integration; drift accumulation.
- **Prerequisites:** `velocity-kinematics`
- **Practice:** new problem idea: `diff-drive-odometry` (integrate wheel speeds into a pose trajectory)
- **Labs:** idea: steer a differential-drive robot with wheel-speed sliders and watch odometry drift from ground truth
- **Notation:** $(x, y, \theta)$, $v$, $\omega$
- **Length:** 20 min

---

## Module 3: Actuation, dynamics and control

Module slug: `actuation-dynamics-control`. Goal: make the robot move where we want it to.

#### 3.1 `actuators-and-drives` — Motors, gears and drives
- **Objective:** Compare servo, stepper and brushless motors, understand gearing, torque, speed and backlash, and size an actuator for a joint.
- **Concepts:** DC, brushless and stepper motors; hobby and smart servos; torque-speed curves; gear ratios and backlash; encoders; motor drivers and control interfaces; power supplies; sizing for a load.
- **Prerequisites:** `mobile-robot-kinematics`
- **Practice:** new problem idea: `joint-torque` (static torque at a joint from link masses and lengths)
- **Labs:** idea: a joint with adjustable load and gear ratio showing whether a chosen motor can hold and move it
- **Notation:** $\tau$, $\omega$, gear ratio $N$
- **Length:** 25 min

#### 3.2 `robot-dynamics` — Robot dynamics
- **Objective:** Relate joint torques to accelerations with the manipulator equation, understand inertia, Coriolis and gravity terms, and simulate a simple arm.
- **Concepts:** Newton-Euler and Lagrangian views in outline; mass matrix; Coriolis and centrifugal terms; gravity compensation; friction; forward and inverse dynamics; numerical simulation and time steps.
- **Prerequisites:** `actuators-and-drives`, `mathematics-for-machine-learning/lagrange-multipliers`
- **Practice:** new problem idea: `pendulum-step` (semi-implicit Euler step for a damped pendulum)
- **Labs:** idea: a simulated pendulum and two-link arm with adjustable mass, damping and time step
- **Notation:** $\mathbf{M}(\mathbf{q})\ddot{\mathbf{q}} + \mathbf{C}(\mathbf{q}, \dot{\mathbf{q}})\dot{\mathbf{q}} + \mathbf{g}(\mathbf{q}) = \boldsymbol{\tau}$
- **Length:** 30 min

#### 3.3 `feedback-control-and-pid` — Feedback control and PID
- **Objective:** Close the loop with proportional, integral and derivative feedback, tune gains for a joint, and recognise overshoot, steady-state error, windup and noise sensitivity.
- **Concepts:** open versus closed loop; error signal; P, I and D terms; step response metrics (rise time, overshoot, settling time); integral windup; derivative filtering; discrete-time implementation; gain tuning heuristics.
- **Prerequisites:** `robot-dynamics`
- **Practice:** new problem idea: `pid-step` (one discrete PID update with integral clamping)
- **Labs:** `pid-tuner`
- **Notation:** $u(t) = K_pe(t) + K_i\int e\,dt + K_d\dot{e}(t)$
- **Length:** 25 min

#### 3.4 `state-space-control` — State-space models and LQR
- **Objective:** Model systems in state-space form, analyse stability with eigenvalues, linearise non-linear dynamics, and design optimal state feedback with the linear-quadratic regulator.
- **Concepts:** state, input and output; continuous and discrete state-space models; linearisation about an equilibrium; stability via eigenvalues; controllability; quadratic cost; LQR via the Riccati equation; cart-pole balancing.
- **Prerequisites:** `feedback-control-and-pid`, `mathematics-for-machine-learning/linear-dynamics`
- **Practice:** none
- **Labs:** idea: a cart-pole balanced by LQR with sliders for the state and control cost weights
- **Notation:** $\dot{\mathbf{x}} = \mathbf{A}\mathbf{x} + \mathbf{B}\mathbf{u}$, $J = \int(\mathbf{x}^\top\mathbf{Q}\mathbf{x} + \mathbf{u}^\top\mathbf{R}\mathbf{u})\,dt$, $\mathbf{u} = -\mathbf{K}\mathbf{x}$
- **Length:** 30 min

#### 3.5 `model-predictive-control` — Model predictive control
- **Objective:** Control a robot by repeatedly optimising a short-horizon trajectory under constraints and applying only the first action, and compare MPC with LQR and learned policies.
- **Concepts:** receding horizon; constrained trajectory optimisation; cost design; warm starting; computational budget per control step; sampling-based MPC; MPC with learned dynamics models.
- **Prerequisites:** `state-space-control`, `mathematics-for-machine-learning/kkt-and-duality`
- **Practice:** none
- **Labs:** idea: a car following a path with an MPC horizon slider and visible predicted trajectories
- **Notation:** $\min_{\mathbf{u}_{0:H-1}}\sum_{k=0}^{H-1}\ell(\mathbf{x}_k, \mathbf{u}_k)$, $H$
- **Length:** 25 min

---

## Module 4: Perception and state estimation

Module slug: `perception-and-estimation`. Goal: know where the robot and the world are, despite noisy sensors.

#### 4.1 `sensors-and-noise` — Robot sensors and their noise
- **Objective:** Describe encoders, inertial measurement units, cameras, depth sensors, lidar and force sensors, and model their noise, bias and failure modes.
- **Concepts:** proprioceptive versus exteroceptive sensing; encoders; accelerometers and gyroscopes; bias and drift; cameras and depth cameras; lidar; force-torque and tactile sensors; noise models; sensor synchronisation and timestamps.
- **Prerequisites:** `model-predictive-control`, `mathematics-for-machine-learning/continuous-distributions`
- **Practice:** none
- **Labs:** idea: simulated sensor streams with adjustable noise and bias overlaid on ground truth
- **Notation:** $\mathbf{z}_t = h(\mathbf{x}_t) + \mathbf{v}_t$, $\mathbf{v}_t \sim \mathcal{N}(\mathbf{0}, \mathbf{R})$
- **Length:** 20 min

#### 4.2 `cameras-and-calibration` — Camera models and calibration
- **Objective:** Project 3D points to pixels with the pinhole camera model, estimate intrinsic and extrinsic parameters by calibration, and recover depth from stereo or depth sensors.
- **Concepts:** pinhole projection; intrinsic matrix; extrinsics; lens distortion; calibration with known patterns; stereo disparity and depth; hand-eye calibration; point clouds.
- **Prerequisites:** `sensors-and-noise`, `rigid-body-transforms`
- **Practice:** new problem idea: `project-points` (project 3D points to pixel coordinates with intrinsics and extrinsics)
- **Labs:** idea: a virtual camera whose focal length and pose the learner adjusts while projected points move
- **Notation:** $\mathbf{K} = \begin{bmatrix}f_x & 0 & c_x\\ 0 & f_y & c_y\\ 0 & 0 & 1\end{bmatrix}$, $\lambda\tilde{\mathbf{u}} = \mathbf{K}[\mathbf{R} \mid \mathbf{t}]\tilde{\mathbf{X}}$
- **Length:** 30 min

#### 4.3 `kalman-filters` — Bayes filters and the Kalman filter
- **Objective:** Estimate state over time by alternating prediction and correction in a Bayes filter, derive the Kalman filter for linear-Gaussian systems, and extend it to non-linear systems.
- **Concepts:** recursive Bayesian estimation; predict and update steps; Kalman gain; covariance propagation; extended Kalman filter via linearisation; unscented filter in outline; sensor fusion (IMU plus odometry).
- **Prerequisites:** `cameras-and-calibration`, `mathematics-for-machine-learning/multivariate-gaussian`, `mathematics-for-machine-learning/bayes-rule`
- **Practice:** new problem idea: `kalman-1d` (one predict-update cycle of a 1D Kalman filter, returning mean, variance and gain)
- **Labs:** `kalman-filter-tracker`
- **Notation:** $\hat{\mathbf{x}}_{t \mid t-1}$, $\mathbf{P}$, $\mathbf{K}_t = \mathbf{P}\mathbf{H}^\top(\mathbf{H}\mathbf{P}\mathbf{H}^\top + \mathbf{R})^{-1}$
- **Length:** 35 min

#### 4.4 `particle-filters` — Particle filters
- **Objective:** Represent non-Gaussian beliefs with weighted samples, implement predict, weight and resample steps, and apply particle filters to robot localisation on a map.
- **Concepts:** sample-based beliefs; motion model sampling; measurement likelihood weights; resampling strategies; particle deprivation; Monte Carlo localisation; kidnapped robot problem.
- **Prerequisites:** `kalman-filters`, `mathematics-for-machine-learning/monte-carlo`
- **Practice:** new problem idea: `systematic-resample` (systematic resampling indices from weights and an offset)
- **Labs:** `kalman-filter-tracker` (particle mode)
- **Notation:** $\{(\mathbf{x}^{(i)}, w^{(i)})\}_{i=1}^N$
- **Length:** 25 min

#### 4.5 `localisation-and-slam` — Mapping and simultaneous localisation and mapping
- **Objective:** Build occupancy grid maps, understand the SLAM problem of estimating a map and pose together, and describe filter-based and graph-based SLAM and visual odometry.
- **Concepts:** occupancy grids and log-odds updates; scan matching; landmark-based SLAM; pose graphs and loop closure; graph optimisation as least squares; visual odometry and feature matching; learned and neural mapping in outline.
- **Prerequisites:** `particle-filters`, `mathematics-for-machine-learning/least-squares`
- **Practice:** new problem idea: `log-odds-update` (update an occupancy grid cell from a sensor reading)
- **Labs:** idea: a robot exploring a maze while an occupancy map fills in, with drift corrected at a loop closure
- **Notation:** $l_t = l_{t-1} + \log\frac{p(m \mid z_t)}{1 - p(m \mid z_t)} - l_0$
- **Length:** 30 min

---

## Module 5: Motion planning

Module slug: `motion-planning`. Goal: find collision-free paths and smooth trajectories.

#### 5.1 `configuration-space` — Configuration space and collision checking
- **Objective:** Describe a robot's configuration space, map obstacles into it, and check collisions efficiently with geometric primitives and bounding volumes.
- **Concepts:** configuration space and its dimension; free and obstacle space; collision checking with spheres, boxes and meshes; bounding volume hierarchies; distance queries; discretisation and resolution.
- **Prerequisites:** `localisation-and-slam`, `forward-kinematics`
- **Practice:** new problem idea: `segment-circle-collision` (test whether line segments intersect circular obstacles)
- **Labs:** `two-link-arm` (configuration-space view with obstacles)
- **Notation:** $\mathcal{C}$, $\mathcal{C}_{\text{free}}$, $\mathcal{C}_{\text{obs}}$
- **Length:** 25 min

#### 5.2 `graph-search-planning` — Planning with graph search
- **Objective:** Plan paths on grids and graphs with breadth-first search, Dijkstra's algorithm and A*, choose admissible heuristics, and understand the cost of fine discretisations.
- **Concepts:** discretising space; breadth-first search; Dijkstra's algorithm; A* and admissible heuristics; weighted A*; replanning in changing environments in outline; lattice planners.
- **Prerequisites:** `configuration-space`
- **Practice:** new problem idea: `grid-astar` (shortest path length on a 4-connected grid with A*)
- **Labs:** idea: a grid map where the learner places obstacles and watches A* and Dijkstra expand nodes
- **Notation:** $f(n) = g(n) + h(n)$
- **Length:** 25 min

#### 5.3 `sampling-based-planning` — Sampling-based planning
- **Objective:** Plan in high-dimensional configuration spaces with probabilistic roadmaps and rapidly exploring random trees, and improve paths with optimal variants and smoothing.
- **Concepts:** curse of dimensionality for grids; probabilistic roadmaps; RRT and goal biasing; RRT-Connect; asymptotically optimal variants; path shortcutting and smoothing; probabilistic completeness.
- **Prerequisites:** `graph-search-planning`
- **Practice:** none
- **Labs:** idea: an RRT growing through a cluttered 2D space with a goal-bias slider
- **Notation:** $\mathcal{T}$, step size $\delta$
- **Length:** 25 min

#### 5.4 `trajectory-generation` — Trajectory generation
- **Objective:** Turn geometric paths into time-parameterised trajectories that respect velocity, acceleration and jerk limits, using polynomial and spline interpolation and trajectory optimisation.
- **Concepts:** paths versus trajectories; cubic and quintic polynomials; splines; trapezoidal velocity profiles; time-optimal parameterisation in outline; trajectory optimisation with smoothness and collision costs.
- **Prerequisites:** `sampling-based-planning`
- **Practice:** new problem idea: `cubic-trajectory` (cubic polynomial coefficients for given boundary positions and velocities)
- **Labs:** idea: waypoints connected by a spline with position, velocity and acceleration plots and limit lines
- **Notation:** $q(t) = a_0 + a_1t + a_2t^2 + a_3t^3$
- **Length:** 25 min

---

## Module 6: Robot learning

Module slug: `robot-learning`. Goal: use learning to give robots skills that are hard to program by hand. Each lesson here is an introduction; [Machine Learning for Robots](machine-learning-for-robots.md) develops imitation, reinforcement learning, sim-to-real transfer and vision-language-action models over a module each, and adds perception for action and the evaluation of robot policies.

#### 6.1 `imitation-learning-for-robots` — Learning from demonstrations
- **Objective:** Collect demonstrations by teleoperation, train visuomotor policies by behaviour cloning, and use action chunking and expressive policy classes such as diffusion policies to handle multimodal demonstrations.
- **Concepts:** teleoperation and leader-follower arms; dataset collection practices; behaviour cloning for robots; multimodal action distributions; action chunking with temporal ensembling; diffusion and flow-based policies; evaluation in the real world.
- **Prerequisites:** `trajectory-generation`, `reinforcement-learning/imitation-and-offline-rl`, `deep-learning-foundations/guided-and-latent-diffusion`
- **Practice:** none
- **Labs:** idea: a 2D pushing task where unimodal and multimodal policies are compared on demonstrations with two valid strategies
- **Notation:** $\pi_\theta(\mathbf{a}_{t:t+k} \mid \mathbf{o}_t)$, chunk size $k$
- **Length:** 30 min

#### 6.2 `rl-and-sim-to-real` — Reinforcement learning and sim-to-real transfer
- **Objective:** Train robot policies with reinforcement learning in simulation, and transfer them to hardware with domain randomisation, system identification and fine-tuning.
- **Concepts:** simulation for data; reward design for robots; massively parallel simulation; reality gap; domain randomisation; system identification; residual policies; safe real-world fine-tuning; locomotion as a case study.
- **Prerequisites:** `imitation-learning-for-robots`, `reinforcement-learning/continuous-control`
- **Practice:** none
- **Labs:** idea: a simulated reach task trained under different randomisation ranges and tested on a shifted "real" setting
- **Notation:** $\xi \sim p(\xi)$ (randomised physics parameters)
- **Length:** 30 min

#### 6.3 `robot-foundation-models` — Vision-language-action models
- **Objective:** Understand robot foundation models that map images and language instructions to actions, how they are pretrained on large multi-robot datasets, and how they are fine-tuned for a new robot.
- **Concepts:** vision-language backbones; action tokenisation versus continuous action heads; cross-embodiment datasets; instruction following; fine-tuning on a target robot; latency and on-board compute constraints; evaluation and generalisation limits.
- **Prerequisites:** `rl-and-sim-to-real`, `transformers-and-language-models/multimodal-models`
- **Practice:** none
- **Labs:** none
- **Notation:** $\pi_\theta(\mathbf{a}_t \mid \mathbf{o}_t, \ell)$
- **Length:** 30 min

#### 6.4 `simulation-and-datasets` — Simulators and robot datasets
- **Objective:** Choose physics simulators and open robot datasets for a project, understand their fidelity trade-offs, and record, format and share your own datasets.
- **Concepts:** physics engines and contact modelling; rendering for vision; simulation speed versus fidelity; open multi-robot datasets; dataset formats and episode structure; recording and replaying data; dataset documentation.
- **Prerequisites:** `robot-foundation-models`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 20 min

---

## Module 7: Building a robot

Module slug: `building-a-robot`. Goal: put everything together on real (or simulated) hardware.

#### 7.1 `robot-software-stack` — Robot software and middleware
- **Objective:** Structure robot software as communicating processes with a robotics middleware, and handle message passing, transforms, timing and real-time constraints.
- **Concepts:** nodes, topics, services and actions; publish-subscribe messaging; transform trees in software; launch and configuration files; recording and playback; control-loop timing and real-time constraints; simulation-to-hardware switching.
- **Prerequisites:** `simulation-and-datasets`
- **Practice:** none
- **Labs:** idea: a node graph of a robot application with messages flowing between perception, planning and control
- **Notation:** none new
- **Length:** 25 min

#### 7.2 `robot-safety` — Safety for physical robots
- **Objective:** Identify hazards when working with physical robots and learned policies, and apply limits, emergency stops, workspace monitoring and staged testing to keep people and hardware safe.
- **Concepts:** mechanical, electrical and software hazards; joint, velocity and torque limits; emergency stops and watchdogs; workspace monitoring; staged testing from simulation to supervised hardware; safety of learned policies; relevant standards in outline.
- **Prerequisites:** `robot-software-stack`
- **Practice:** none
- **Labs:** none
- **Notation:** none new
- **Length:** 20 min

#### 7.3 `build-a-robot-arm` — Building and programming a robot arm
- **Objective:** Assemble (or simulate) a low-cost arm, calibrate its joints, implement forward and inverse kinematics and joint control, record teleoperated demonstrations and train a simple learned policy.
- **Concepts:** bill of materials and printed parts; servo wiring and IDs; joint calibration and limits; kinematic model of the build; position control; teleoperation for data collection; training and deploying a policy; troubleshooting.
- **Prerequisites:** `robot-safety`, `inverse-kinematics`, `feedback-control-and-pid`
- **Practice:** none
- **Labs:** `two-link-arm` (match your build's dimensions)
- **Notation:** none new
- **Length:** 120 min

<!-- prettier-ignore-end -->
