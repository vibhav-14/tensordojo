# State Estimation and Sensor Fusion

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Robotics and autonomous systems · Slug: `state-estimation-and-sensor-fusion`

## Scope

The scope line in `workflow.md`, quoted in full in [Safety-Critical and Defence-Relevant Autonomy](safety-critical-autonomy.md), applies here too. Every estimator in this course estimates the state of the learner's own robot, or a map of its surroundings. No lesson, sim or problem tracks, predicts or follows a person or a vehicle that is not the learner's own. Sensor faults (outliers, dropouts, delays) are natural or mechanical and come from a fault menu; what happens when somebody causes them deliberately is taught only as detection and fallback, in `safety-critical-autonomy/gnss-interference-detection`. No lesson works out which bad measurements a gate or consistency test would let through.

## Summary

How a robot turns noisy, delayed and sometimes wrong measurements into a belief about where it is and what the world looks like. The course builds from the Bayes filter to the Kalman family, attitude filters, particle filters, factor graphs, visual-inertial odometry and SLAM, and keeps asking the same practical questions: is the estimate consistent with its own uncertainty, what happens when a sensor lies, and how much does it cost to run. Learners write the predict and update steps themselves in Python and watch covariance ellipsoids, particle clouds and pose graphs respond live in a 3-D scene. `robotics-foundations` module 4 introduces Kalman filters, particle filters and SLAM in one lesson each; this course is where they are developed in depth.

## Prerequisites

- `sensors-and-calibration` modules 1 and 2 for sensor and noise models; module 3 and the clocks lesson of module 6 for GNSS-inertial fusion; modules 4 and 5 for the visual-inertial lessons.
- `robotics-foundations`: `rotations-and-orientation`, `rigid-body-transforms`, `mobile-robot-kinematics`, `kalman-filters`, `particle-filters`, `localisation-and-slam`.
- `mathematics-for-machine-learning`: `bayes-rule`, `multivariate-gaussian`, `transforming-random-variables`, `conditional-expectation`, `monte-carlo`, `jacobians`, `least-squares`, `newton-methods`, `cholesky-and-choosing-factorisations`. Individual lessons list exactly what they need.

## Conventions

The world frame is right-handed with $z$ up (east-north-up) and the body frame is forward-left-up. $\mathbf{R}$ and $\mathbf{q}$ take body coordinates to world coordinates. Quaternions are Hamilton and scalar first, $\mathbf{q} = (w, x, y, z)$, and attitude errors are applied on the right, in body axes: $\mathbf{R} = \hat{\mathbf{R}}\operatorname{Exp}(\delta\boldsymbol{\theta})$. The papers differ: the multi-state constraint Kalman filter paper in module 7 uses the JPL quaternion convention, and some attitude-filter papers estimate the world-to-body rotation. Each lesson that uses such a paper states the conversion.

## Modules

1. Probabilistic state estimation (5 lessons)
2. Kalman filters (6)
3. Nonlinear filters and fusion architectures (7)
4. Attitude estimation (3)
5. Particle filters (4)
6. Factor graphs and smoothing (5)
7. Visual-inertial odometry and SLAM (7)

Simulations: every lesson embeds a live 3-D simulation (three.js, seeded and replayable), listed under **Labs** by its `sim-` key. Learners can replace the starter estimator with their own Python code, run once per tick in the browser.

---

## Module 1: Probabilistic state estimation

Module slug: `probabilistic-estimation`. Goal: describe estimation as maintaining a belief, and know how to tell whether an estimator is any good.

**Readings:**
- Thrun, Burgard and Fox (2005), *Probabilistic Robotics*, MIT Press, chapters 2, 5 and 6. Core. Recursive state estimation and the motion and measurement models used throughout this course.
- Särkkä and Svensson (2023), *Bayesian Filtering and Smoothing*, 2nd edition, Cambridge University Press; the author hosts a PDF that is free for personal use. Core. A compact, rigorous account of the Bayesian filtering equations.
- Bar-Shalom, Li and Kirubarajan (2001), *Estimation with Applications to Tracking and Navigation*, Wiley. Advanced. The standard reference for filter consistency tests, which are all this course uses it for.

#### 1.1 `state-estimation-problem` — The state estimation problem
- **Objective:** Define state, belief, process and measurement models, and explain why a robot needs an estimator rather than trusting the latest reading. Distinguish filtering, smoothing and prediction.
- **Concepts:** state and its choice; belief as a probability distribution; Markov assumption; process and measurement models; filtering, smoothing and prediction; dead reckoning versus correction; estimator outputs other modules consume.
- **Prerequisites:** `robotics-foundations/sensors-and-noise`, `mathematics-for-machine-learning/conditional-probability`
- **Practice:** new problem idea: `dead-reckoning` (integrate velocity and yaw-rate readings into a 2-D pose track)
- **Labs:** `sim-estimation-arena`: a wheeled robot drives a course with ground truth drawn faintly; the learner switches between raw sensors, dead reckoning and a starter filter and watches the estimated pose and its uncertainty diverge or hold.
- **Notation:** $\mathbf{x}_k$, $\mathbf{u}_k$, $\mathbf{z}_k$, $\operatorname{bel}(\mathbf{x}_k) = p(\mathbf{x}_k \mid \mathbf{z}_{1:k}, \mathbf{u}_{1:k})$
- **Length:** 20 min

#### 1.2 `bayes-filter` — The Bayes filter
- **Objective:** Derive the predict and update steps of the Bayes filter, and run it exactly on a discretised state space.
- **Concepts:** prediction by total probability; update by Bayes' rule; normalisation; histogram (grid) filters; multimodal beliefs; computational cost of discretisation.
- **Prerequisites:** `state-estimation-problem`, `mathematics-for-machine-learning/bayes-rule`
- **Practice:** new problem idea: `bayes-filter-step` (one predict-and-update step of a discrete Bayes filter on a 1-D corridor)
- **Labs:** `sim-grid-bayes-filter`: a robot in a 3-D corridor with doors senses "door" or "wall"; the belief is drawn as bars on the floor, splitting and merging as the learner moves the robot and changes sensor reliability.
- **Notation:** $\overline{\operatorname{bel}}(\mathbf{x}_k) = \int p(\mathbf{x}_k \mid \mathbf{x}_{k-1}, \mathbf{u}_k)\operatorname{bel}(\mathbf{x}_{k-1})\,d\mathbf{x}_{k-1}$, $\eta$
- **Length:** 25 min

#### 1.3 `motion-and-measurement-models` — Probabilistic motion and measurement models
- **Objective:** Build probabilistic motion models for wheeled robots and measurement models for range, bearing and landmark sensors, and sample from them.
- **Concepts:** velocity and odometry motion models; noise in control space versus state space; range-bearing models; beam and likelihood-field models for range finders; outlier mixtures; sampling versus evaluating a model.
- **Prerequisites:** `bayes-filter`, `robotics-foundations/mobile-robot-kinematics`
- **Practice:** new problem idea: `range-bearing-model` (predicted range and bearing to a landmark, with a wrapped-angle residual)
- **Labs:** `sim-motion-model-samples`: the learner commands a robot and sees a cloud of sampled future poses form a banana shape; a second panel shows the likelihood of a range-bearing reading over the floor.
- **Notation:** $p(\mathbf{x}_k \mid \mathbf{x}_{k-1}, \mathbf{u}_k)$, $p(\mathbf{z}_k \mid \mathbf{x}_k, \mathbf{m})$, $(r, \beta)$
- **Length:** 25 min

#### 1.4 `gaussians-and-linear-transforms` — Gaussian beliefs and how they propagate
- **Objective:** Propagate a Gaussian belief through a linear map with added noise, combine two Gaussian estimates, and read a covariance as an ellipse or ellipsoid.
- **Concepts:** mean and covariance; covariance ellipses and confidence regions; linear propagation; adding independent noise; fusing two Gaussian estimates; correlation and cross-covariance; why linearity keeps beliefs Gaussian.
- **Prerequisites:** `bayes-filter`, `mathematics-for-machine-learning/multivariate-gaussian`, `mathematics-for-machine-learning/transforming-random-variables`
- **Practice:** new problem idea: `covariance-ellipse` (semi-axes and orientation of a 2-D covariance's confidence ellipse); new problem idea: `fuse-two-gaussians` (product of two Gaussian estimates of the same state)
- **Labs:** `sim-gaussian-propagation`: a 3-D covariance ellipsoid is pushed through a linear map the learner edits and inflated by process noise; two independent estimates can be fused and the smaller ellipsoid appears.
- **Notation:** $\mathcal{N}(\boldsymbol{\mu}, \boldsymbol{\Sigma})$, $\mathbf{F}\boldsymbol{\Sigma}\mathbf{F}^\top + \mathbf{Q}$
- **Length:** 25 min

#### 1.5 `consistency-and-evaluation` — Evaluating an estimator
- **Objective:** Measure an estimator's accuracy and its consistency with its own reported uncertainty, using errors against ground truth and normalised innovation tests when no ground truth exists.
- **Concepts:** root-mean-square error; normalised estimation error squared; normalised innovation squared; chi-square bounds; Monte Carlo trials with seeded noise; overconfident and underconfident filters; trajectory metrics in outline.
- **Prerequisites:** `gaussians-and-linear-transforms`, `mathematics-for-machine-learning/hypothesis-testing`
- **Practice:** new problem idea: `nees` (average normalised estimation error squared over runs with a chi-square pass flag); new problem idea: `nis-check` (normalised innovation squared per step and the fraction outside the bound)
- **Labs:** `sim-filter-consistency`: the learner runs many seeded trials of a filter with wrongly set noise; NEES and NIS bands are plotted live beside the 3-D scene, where the reported ellipsoid visibly fails to contain the truth.
- **Notation:** $\epsilon_k = \mathbf{e}_k^\top\mathbf{P}_k^{-1}\mathbf{e}_k$, $\boldsymbol{\nu}_k^\top\mathbf{S}_k^{-1}\boldsymbol{\nu}_k$
- **Length:** 25 min

---

## Module 2: Kalman filters

Module slug: `kalman-filters`. Goal: derive, implement, tune and harden the linear Kalman filter and smoother.

**Readings:**
- Kalman (1960), "A new approach to linear filtering and prediction problems", *Journal of Basic Engineering*. Core. The original paper; short and readable once the module is done.
- Barfoot (2024), *State Estimation for Robotics*, 2nd edition, Cambridge University Press, part I; free PDF from the author. Core. Linear-Gaussian estimation derived both as a filter and as batch least squares.
- Särkkä and Svensson (2023), *Bayesian Filtering and Smoothing*, 2nd edition, Cambridge University Press, sections 6.3 (Kalman filter) and 12.2 (Rauch-Tung-Striebel smoother). Core.

#### 2.1 `kalman-filter-1d` — The Kalman filter in one dimension
- **Objective:** Derive the scalar Kalman filter from fusing a prediction with a measurement, and explain the gain as a balance between trusting the model and trusting the sensor.
- **Concepts:** scalar prediction and update; the Kalman gain; variance after update; steady-state gain; the effect of process and measurement noise ratios.
- **Prerequisites:** `gaussians-and-linear-transforms`, `robotics-foundations/kalman-filters`
- **Practice:** new problem idea: `kalman-1d` (one predict-update cycle of a 1D Kalman filter, returning mean, variance and gain)
- **Labs:** `sim-kalman-1d`: a cart on a rail with a noisy range sensor; the learner sets process and measurement noise and sees the estimate and its variance band follow the cart, lag it or chase noise.
- **Notation:** $K = \frac{P^-}{P^- + R}$, $\hat{x} = \hat{x}^- + K(z - \hat{x}^-)$, $P = (1 - K)P^-$
- **Length:** 20 min

#### 2.2 `kalman-filter-multivariate` — The multivariate Kalman filter
- **Objective:** Implement the matrix Kalman filter for a linear system with position and velocity states, and explain how unmeasured states are inferred through covariance.
- **Concepts:** state-space models; the predict and update equations in matrix form; innovation and its covariance; inferring velocity from position measurements; constant-velocity and constant-acceleration models; discretising continuous-time models.
- **Prerequisites:** `kalman-filter-1d`, `robotics-foundations/state-space-control`
- **Practice:** new problem idea: `kalman-predict-update` (one matrix Kalman predict-and-update step)
- **Labs:** `sim-kalman-2d`: a ball rolls on a 3-D table with position-only measurements; the learner sees the velocity estimate emerge and the covariance ellipse shrink and rotate as correlations build.
- **Notation:** $\mathbf{x}^- = \mathbf{F}\mathbf{x} + \mathbf{B}\mathbf{u}$, $\mathbf{P}^- = \mathbf{F}\mathbf{P}\mathbf{F}^\top + \mathbf{Q}$, $\mathbf{K} = \mathbf{P}^-\mathbf{H}^\top(\mathbf{H}\mathbf{P}^-\mathbf{H}^\top + \mathbf{R})^{-1}$
- **Length:** 30 min

#### 2.3 `tuning-noise-covariances` — Tuning process and measurement noise
- **Objective:** Choose process and measurement covariances from sensor characterisation and model error, then refine them using innovation statistics.
- **Concepts:** measurement noise from datasheets and Allan analysis; process noise as model uncertainty; white-noise acceleration models; innovation-based tuning; adaptive estimation in outline; over- and under-tuning symptoms.
- **Prerequisites:** `kalman-filter-multivariate`, `consistency-and-evaluation`, `sensors-and-calibration/noise-and-allan-variance`
- **Practice:** new problem idea: `discrete-white-accel-q` (discrete process-noise matrix for a constant-velocity model with white acceleration)
- **Labs:** `sim-kalman-tuning`: a delivery robot changes speed and direction unpredictably while estimating its own position; the learner tunes Q and R with sliders against live NIS plots and estimation error, searching for the setting that is both accurate and consistent.
- **Notation:** $\mathbf{Q}$, $\mathbf{R}$, $q$ (spectral density)
- **Length:** 25 min

#### 2.4 `kalman-smoothing` — Smoothing with the Rauch-Tung-Striebel smoother
- **Objective:** Improve past estimates using later measurements with a backward pass, and explain when smoothing is worth its latency.
- **Concepts:** forward filtering and backward smoothing; the RTS equations; fixed-interval and fixed-lag smoothing; uncertainty reduction in the middle of a trajectory; offline post-processing of logs.
- **Prerequisites:** `kalman-filter-multivariate`
- **Practice:** new problem idea: `rts-smoother` (backward RTS pass over stored filter means and covariances)
- **Labs:** `sim-rts-smoother`: a drone's logged flight with a GNSS gap; the learner compares the filtered and smoothed tracks through the gap, with uncertainty tubes drawn in 3-D.
- **Notation:** $\mathbf{C}_k = \mathbf{P}_k\mathbf{F}^\top(\mathbf{P}_{k+1}^-)^{-1}$, $\mathbf{x}_k^s$
- **Length:** 25 min

#### 2.5 `kalman-numerics` — Numerical robustness: Joseph form, square-root and information filters
- **Objective:** Keep a Kalman filter numerically healthy over long runs, and use the information form when measurements are many or priors are vague.
- **Concepts:** loss of symmetry and positive definiteness; the Joseph-form update; square-root filters via Cholesky factors; the information matrix and vector; adding measurements in information form; unknown initial states.
- **Prerequisites:** `kalman-filter-multivariate`, `mathematics-for-machine-learning/cholesky-and-choosing-factorisations`, `mathematics-for-machine-learning/floating-point`
- **Practice:** new problem idea: `joseph-update` (Joseph-form covariance update and a positive-definiteness check)
- **Labs:** `sim-kalman-numerics`: a long-running filter in single precision; the learner switches between the simple, Joseph and square-root updates and watches the covariance ellipsoid degenerate or stay healthy.
- **Notation:** $\mathbf{P} = (\mathbf{I} - \mathbf{K}\mathbf{H})\mathbf{P}^-(\mathbf{I} - \mathbf{K}\mathbf{H})^\top + \mathbf{K}\mathbf{R}\mathbf{K}^\top$, $\boldsymbol{\Lambda} = \mathbf{P}^{-1}$
- **Length:** 25 min

#### 2.6 `outliers-and-gating` — Outliers, gating and missing data
- **Objective:** Protect a filter from bad measurements with innovation gating and robust weighting, and handle dropouts and delayed measurements cleanly.
- **Concepts:** Mahalanobis distance; chi-square gates; rejecting versus down-weighting; robust Kalman updates in outline; dropouts and prediction-only steps; out-of-sequence measurements; logging rejected measurements for diagnosis.
- **Prerequisites:** `tuning-noise-covariances`
- **Practice:** new problem idea: `mahalanobis-gate` (accept or reject a measurement by its Mahalanobis distance against a chi-square threshold)
- **Labs:** `sim-kalman-gating`: the learner injects outliers, dropouts and delays into a range sensor and toggles gating; rejected measurements flash red in the scene while the estimate holds or jumps.
- **Scope:** outliers, dropouts and delays are ordinary sensor faults from the fault menu. The gate is judged by how many good measurements it wrongly rejects and how well the estimate holds; the lesson does not characterise which false measurements would pass it.
- **Notation:** $d^2 = \boldsymbol{\nu}^\top\mathbf{S}^{-1}\boldsymbol{\nu}$, $\gamma$ (gate threshold)
- **Length:** 25 min

---

## Module 3: Nonlinear filters and fusion architectures

Module slug: `nonlinear-filters`. Goal: extend Gaussian filtering to nonlinear models, rotations and many asynchronous sensors.

**Readings:**
- Julier and Uhlmann (2004), "Unscented filtering and nonlinear estimation", *Proceedings of the IEEE*. Core. The unscented transform and filter by their originators.
- Solà (2017), "Quaternion kinematics for the error-state Kalman filter", arXiv:1711.02508. Core. A practical, self-contained guide to error-state filtering with quaternions.
- Solà, Deray and Atchuthan (2018), "A micro Lie theory for state estimation in robotics", arXiv:1812.01537. Core. Just enough Lie theory to estimate rotations and poses correctly.
- Groves (2013), *Principles of GNSS, Inertial, and Multisensor Integrated Navigation Systems*, 2nd edition, Artech House, the inertial navigation and integration chapters. Advanced. Strapdown mechanisation, and loosely and tightly coupled GNSS-inertial fusion.
- Woodman (2007), *An introduction to inertial navigation*, University of Cambridge Computer Laboratory technical report UCAM-CL-TR-696; free from the laboratory. Core. A short account of the strapdown equations and of how MEMS sensor errors grow into position error.
- Julier and Uhlmann (1997), "A non-divergent estimation algorithm in the presence of unknown correlations", American Control Conference, pp. 2369-2373. Advanced. The origin of covariance intersection.

#### 3.1 `extended-kalman-filter` — The extended Kalman filter
- **Objective:** Linearise nonlinear process and measurement models about the current estimate to run an extended Kalman filter, and recognise when linearisation error breaks it.
- **Concepts:** first-order Taylor linearisation; process and measurement Jacobians; the EKF equations; checking Jacobians numerically; linearisation error and divergence; iterated EKF in outline.
- **Prerequisites:** `kalman-filter-multivariate`, `mathematics-for-machine-learning/jacobians`, `mathematics-for-machine-learning/taylor-approximation`
- **Practice:** new problem idea: `ekf-range-bearing-jacobian` (Jacobian of a range-bearing measurement with respect to a 2-D pose)
- **Labs:** `sim-ekf-landmarks` (single-landmark mode): a robot measures range and bearing to one beacon; the learner sees the linearised ellipse and a sampled true posterior side by side, and makes the EKF fail by moving close to the beacon.
- **Notation:** $\mathbf{F}_k = \partial f/\partial\mathbf{x}$, $\mathbf{H}_k = \partial h/\partial\mathbf{x}$
- **Length:** 30 min

#### 3.2 `ekf-localisation` — EKF localisation against landmarks
- **Objective:** Localise a mobile robot against a map of known landmarks with an EKF, including data association when landmark identities are unknown.
- **Concepts:** landmark maps; known and unknown correspondence; nearest-neighbour data association with gating; angle wrapping; observability with few landmarks; failure from wrong associations.
- **Prerequisites:** `extended-kalman-filter`, `outliers-and-gating`, `motion-and-measurement-models`
- **Practice:** new problem idea: `nearest-neighbour-association` (associate measurements to landmarks by Mahalanobis distance within a gate)
- **Labs:** `sim-ekf-landmarks`: a robot drives through a field of beacons with its pose ellipse drawn; the learner hides beacons, adds identical-looking ones and watches associations go right or wrong.
- **Notation:** $\mathbf{m}_j$, $c_k^i$ (correspondence)
- **Length:** 30 min

#### 3.3 `estimation-on-manifolds` — Estimating rotations and poses
- **Objective:** Estimate orientation and pose without breaking their constraints, using an error-state formulation on rotation and pose groups.
- **Concepts:** why rotations are not vectors; exponential and logarithm maps; tangent-space perturbations; error-state (multiplicative) filtering; resetting the error state; covariance in the tangent space; quaternion conventions.
- **Prerequisites:** `extended-kalman-filter`, `robotics-foundations/rotations-and-orientation`
- **Practice:** new problem idea: `so3-exp-log` (rotation matrix from an axis-angle vector and back)
- **Labs:** `sim-error-state-attitude`: a tumbling rigid body with an attitude estimate drawn as a second set of axes; the learner switches between a naive additive filter and an error-state filter and watches one lose orthogonality and the other stay valid.
- **Notation:** $\operatorname{Exp}(\boldsymbol{\phi})$, $\operatorname{Log}(\mathbf{R})$, $\mathbf{R} = \hat{\mathbf{R}}\operatorname{Exp}(\delta\boldsymbol{\theta})$, $[\boldsymbol{\phi}]_\times$
- **Length:** 35 min

#### 3.4 `unscented-kalman-filter` — The unscented Kalman filter
- **Objective:** Propagate Gaussians through nonlinear functions with sigma points instead of Jacobians, and compare the unscented and extended filters on the same problem.
- **Concepts:** the unscented transform; sigma-point selection and weights; tuning parameters; the UKF predict and update; sigma points on manifolds in outline; cost compared with the EKF.
- **Prerequisites:** `extended-kalman-filter`
- **Practice:** new problem idea: `sigma-points` (sigma points and weights for a given mean, covariance and scaling parameters)
- **Labs:** `sim-ukf-sigma-points`: sigma points are drawn as spheres pushed through a nonlinear map in 3-D; the learner compares the UKF, EKF and a Monte Carlo reference ellipsoid as nonlinearity increases.
- **Notation:** $\boldsymbol{\mathcal{X}}_i$, $W_i^{(m)}$, $W_i^{(c)}$, $\lambda = \alpha^2(n + \kappa) - n$
- **Length:** 30 min

#### 3.5 `strapdown-inertial-navigation` — Strapdown inertial navigation
- **Objective:** Turn gyro and accelerometer readings into attitude, velocity and position by strapdown mechanisation, start it from a known alignment, and predict how fast each sensor error grows into position error.
- **Concepts:** the mechanisation loop (integrate attitude, rotate specific force into the world frame, add gravity, integrate velocity and position); initial levelling from gravity and heading from another source; removing bias estimates; integration step and rotation during the step; error growth (accelerometer bias with time squared, gyro bias with time cubed through tilt); Earth rotation and coning in outline, and when they can be ignored; why inertial navigation always needs an outside correction.
- **Prerequisites:** `estimation-on-manifolds`, `sensors-and-calibration/accelerometer-model`, `sensors-and-calibration/gyroscope-bias-and-scale`
- **Practice:** new problem idea: `strapdown-step` (one mechanisation step for attitude, velocity and position from bias-corrected rate and specific force)
- **Labs:** `sim-gnss-ins-fusion` (inertial-only mode): the vehicle drives a loop on its IMU alone; the learner sets accelerometer and gyro bias and initial tilt error and sees the position error curve bend away from the truth, quadratically for one and cubically for the other.
- **Notation:** $\dot{\mathbf{R}} = \mathbf{R}[\tilde{\boldsymbol{\omega}} - \mathbf{b}_g]_\times$, $\dot{\mathbf{v}} = \mathbf{R}(\tilde{\mathbf{f}} - \mathbf{b}_a) + \mathbf{g}$, $\dot{\mathbf{p}} = \mathbf{v}$, $\delta p \approx \tfrac{1}{2}b_a t^2$, $\delta p \approx \tfrac{1}{6}g\,b_g t^3$
- **Length:** 35 min

#### 3.6 `multi-sensor-fusion-architectures` — Fusing many sensors
- **Objective:** Design a filter that corrects inertial navigation with asynchronous sensors at different rates and delays, and compare loosely and tightly coupled GNSS-inertial integration.
- **Concepts:** inertial navigation as the process model with an error-state correction; loosely coupled (position and velocity) versus tightly coupled (pseudorange) integration, and what each does with fewer than four satellites; asynchronous updates; delayed measurements handled by a state buffer and re-prediction; lever arms; health monitoring per sensor.
- **Prerequisites:** `strapdown-inertial-navigation`, `outliers-and-gating`, `sensors-and-calibration/lever-arms-and-antenna-offsets`, `sensors-and-calibration/clocks-and-timestamps`
- **Practice:** new problem idea: `delayed-update` (apply a late measurement by restoring a buffered state, updating it and re-predicting to the present)
- **Labs:** `sim-gnss-ins-fusion`: a vehicle drives through a tunnel and an urban canyon with IMU, wheel odometry and GNSS at different rates and delays; the learner toggles sensors, delay compensation and coupling and watches error growth and recovery.
- **Scope:** GNSS outages and errors here come from tunnels, buildings and delay. Vehicles are ground robots and road vehicles estimating their own position.
- **Notation:** $\delta\mathbf{x} = [\delta\mathbf{p}, \delta\mathbf{v}, \delta\boldsymbol{\theta}, \delta\mathbf{b}_a, \delta\mathbf{b}_g]$
- **Length:** 35 min

#### 3.7 `fusing-correlated-estimates` — Fusing estimates that share information
- **Objective:** Recognise when two estimates are not independent, show why fusing them as if they were makes a filter overconfident, and combine them safely with covariance intersection.
- **Concepts:** centralised versus decentralised fusion; shared information (a common process model, a measurement used twice, data passed round a network); double counting; fusion when the cross-covariance is known; covariance intersection when it is not; choosing the weight; the price in accuracy; checking consistency.
- **Prerequisites:** `multi-sensor-fusion-architectures`, `consistency-and-evaluation`
- **Practice:** new problem idea: `covariance-intersection` (fuse two estimates with unknown cross-correlation, choosing the weight that minimises the trace)
- **Labs:** `sim-gaussian-propagation` (shared-information mode): two robots exchange estimates of the same landmark that share a hidden common error; the learner compares naive fusion with covariance intersection and sees which ellipsoid still contains the truth.
- **Notation:** $\mathbf{P}^{-1} = \omega\mathbf{P}_a^{-1} + (1 - \omega)\mathbf{P}_b^{-1}$, $\mathbf{x} = \mathbf{P}\big(\omega\mathbf{P}_a^{-1}\mathbf{x}_a + (1 - \omega)\mathbf{P}_b^{-1}\mathbf{x}_b\big)$
- **Length:** 25 min

---

## Module 4: Attitude estimation

Module slug: `attitude-estimation`. Goal: estimate orientation from an IMU and magnetometer cheaply and robustly.

**Readings:**
- Mahony, Hamel and Pflimlin (2008), "Nonlinear complementary filters on the special orthogonal group", *IEEE Transactions on Automatic Control*. Core. The observer behind many flight controllers.
- Madgwick, Harrison and Vaidyanathan (2011), "Estimation of IMU and MARG orientation using a gradient descent algorithm", IEEE International Conference on Rehabilitation Robotics. Core. A widely used lightweight orientation filter.
- Solà (2017), "Quaternion kinematics for the error-state Kalman filter", arXiv:1711.02508. Core. Used again here for the attitude EKF.

#### 4.1 `complementary-filters` — Complementary filters
- **Objective:** Fuse a gyro's good short-term behaviour with an accelerometer's good long-term behaviour using a complementary filter, and pick the crossover frequency.
- **Concepts:** a low-pass and a high-pass filter whose responses add to one; the complementary filter for tilt; crossover frequency and time constant, and the blend factor they imply at a given step; gyro bias leakage; behaviour under linear acceleration; implementation in a few lines.
- **Prerequisites:** `sensors-and-calibration/accelerometer-model`, `sensors-and-calibration/gyroscope-bias-and-scale`, `sensors-and-calibration/signals-and-frequency-response`, `kalman-filter-1d`
- **Practice:** new problem idea: `complementary-filter-step` (one tilt-angle update from gyro rate, accelerometer angle and a blend factor)
- **Labs:** `sim-complementary-vs-ekf` (complementary mode): a hand-held IMU rotated and shaken in 3-D; the learner slides the crossover frequency and sees drift at one extreme and acceleration-induced error at the other.
- **Notation:** $\hat{\theta}_k = \alpha(\hat{\theta}_{k-1} + \omega_k\Delta t) + (1 - \alpha)\theta_{\text{acc}}$, $\alpha = \tau/(\tau + \Delta t)$
- **Length:** 25 min

#### 4.2 `nonlinear-attitude-observers` — Nonlinear attitude observers
- **Objective:** Estimate full 3-D attitude and gyro bias with a nonlinear complementary observer and a gradient-descent orientation filter, implemented on quaternions.
- **Concepts:** quaternion integration of angular velocity; correction from reference vectors (gravity and magnetic north); proportional and integral gains; bias estimation; magnetometer influence limited to heading; normalisation.
- **Prerequisites:** `complementary-filters`, `estimation-on-manifolds`, `sensors-and-calibration/magnetometer-in-the-field`
- **Practice:** new problem idea: `quat-integrate-gyro` (integrate body rates into a unit quaternion over one step)
- **Labs:** `sim-attitude-observer`: a drone frame turns quickly about all three axes; the learner tunes observer gains and watches estimated axes track the true ones, with a magnetic disturbance that should only affect yaw.
- **Notation:** $\dot{\mathbf{q}} = \tfrac{1}{2}\mathbf{q} \otimes (0, \boldsymbol{\omega})$, $k_p$, $k_i$ (observer gains)
- **Length:** 30 min

#### 4.3 `attitude-ekf-and-comparison` — The attitude EKF, and choosing a filter
- **Objective:** Build an error-state EKF for attitude and gyro bias, and compare it fairly with the complementary filters on accuracy, consistency, tuning effort and compute cost.
- **Concepts:** attitude error state and bias states; accelerometer and magnetometer updates; adaptive measurement noise under acceleration; benchmarks on identical seeded runs; computational cost on a microcontroller; when a simple filter is the right choice.
- **Prerequisites:** `nonlinear-attitude-observers`, `consistency-and-evaluation`
- **Practice:** new problem idea: `attitude-error-angle` (angle of the rotation between estimated and true quaternions)
- **Labs:** `sim-complementary-vs-ekf`: the same seeded flight is replayed through the learner's complementary filter and EKF side by side, with attitude error, consistency and per-tick compute time plotted.
- **Notation:** $\delta\boldsymbol{\theta}$, $\mathbf{b}_g$
- **Length:** 30 min

---

## Module 5: Particle filters

Module slug: `particle-filters`. Goal: represent arbitrary beliefs with samples and use them for global localisation.

**Readings:**
- Gordon, Salmond and Smith (1993), "Novel approach to nonlinear/non-Gaussian Bayesian state estimation", *IEE Proceedings F (Radar and Signal Processing)*. Core. The bootstrap particle filter.
- Thrun, Burgard and Fox (2005), *Probabilistic Robotics*, MIT Press, chapters 4, 8 and 13. Core. Particle filters, Monte Carlo localisation and FastSLAM.
- Doucet, de Freitas and Gordon, editors (2001), *Sequential Monte Carlo Methods in Practice*, Springer. Advanced. Resampling, degeneracy and Rao-Blackwellisation in depth.

#### 5.1 `importance-sampling-and-sir` — Importance sampling and the bootstrap filter
- **Objective:** Represent a belief with weighted samples, derive the bootstrap (sampling importance resampling) particle filter, and implement it in one dimension.
- **Concepts:** Monte Carlo representation of a distribution; importance sampling and weights; the proposal distribution; predict by sampling the motion model; weight by the measurement likelihood; resample; estimating the mean and spread.
- **Prerequisites:** `bayes-filter`, `robotics-foundations/particle-filters`, `mathematics-for-machine-learning/monte-carlo`
- **Practice:** new problem idea: `importance-weights` (normalised importance weights and a weighted mean from samples and log-likelihoods)
- **Labs:** `sim-particle-filter-1d`: particles drawn as small spheres along a rail track; the learner moves a train with a noisy landmark sensor and watches the cloud spread, reweight and collapse.
- **Notation:** $\{\mathbf{x}^{(i)}, w^{(i)}\}_{i=1}^{M}$, $w^{(i)} \propto p(\mathbf{z} \mid \mathbf{x}^{(i)})$
- **Length:** 25 min

#### 5.2 `monte-carlo-localisation` — Monte Carlo localisation
- **Objective:** Localise a robot globally on a known map with a particle filter, including recovering from the kidnapped-robot problem.
- **Concepts:** global localisation from a uniform prior; likelihood-field range models; multimodal beliefs in symmetric maps; kidnapped robot and random particle injection; adaptive particle counts in outline; computing the reported pose.
- **Prerequisites:** `importance-sampling-and-sir`, `motion-and-measurement-models`
- **Practice:** new problem idea: `likelihood-field-score` (log-likelihood of a range scan against a distance-transform map)
- **Labs:** `sim-particle-filter-map`: a robot in a 3-D office with a ray-cast range finder; particles start spread over every room, and the learner kidnaps the robot and tunes particle injection to see recovery.
- **Notation:** $M$, $w_{\text{slow}}$, $w_{\text{fast}}$
- **Length:** 30 min

#### 5.3 `resampling-and-degeneracy` — Resampling and sample degeneracy
- **Objective:** Diagnose weight degeneracy with the effective sample size, compare resampling schemes, and choose particle counts and proposals that keep a filter alive.
- **Concepts:** weight degeneracy; effective sample size; multinomial, stratified and systematic resampling; resample only when needed; sample impoverishment and roughening; better proposals; cost versus particle count.
- **Prerequisites:** `importance-sampling-and-sir`
- **Practice:** new problem idea: `systematic-resample` (systematic resampling indices from weights and an offset); new problem idea: `effective-sample-size` (ESS from unnormalised log-weights)
- **Labs:** `sim-particle-resampling`: the learner makes the sensor very accurate and watches all weight fall on one particle; switching resampling scheme, threshold and roughening keeps diversity, shown by the cloud and an ESS plot.
- **Notation:** $N_{\text{eff}} = 1/\sum_i (w^{(i)})^2$
- **Length:** 25 min

#### 5.4 `rao-blackwellised-filters` — Rao-Blackwellised particle filters
- **Objective:** Combine particles for the hard, nonlinear part of a state with Kalman filters for the rest, and see how this enables particle-based SLAM.
- **Concepts:** marginalising out conditionally linear states; one Kalman filter per particle; FastSLAM in outline; per-particle maps; memory cost; when this structure exists.
- **Prerequisites:** `resampling-and-degeneracy`, `ekf-localisation`
- **Practice:** new problem idea: `fastslam-landmark-update` (EKF update of one landmark inside one particle, returning the particle's weight)
- **Labs:** `sim-fastslam`: a robot maps a field of landmarks; each particle's path and landmark ellipses are drawn faintly, and the learner sees wrong hypotheses die out as a loop closes.
- **Notation:** $p(\mathbf{x}_{1:k}, \mathbf{m} \mid \cdot) = p(\mathbf{x}_{1:k} \mid \cdot)\prod_j p(\mathbf{m}_j \mid \mathbf{x}_{1:k}, \cdot)$
- **Length:** 30 min

---

## Module 6: Factor graphs and smoothing

Module slug: `factor-graphs`. Goal: treat estimation as sparse optimisation over a whole trajectory.

**Readings:**
- Dellaert and Kaess (2017), "Factor graphs for robot perception", *Foundations and Trends in Robotics*. Core. The clearest introduction to factor graphs, sparsity and incremental smoothing.
- Kaess, Johannsson, Roberts, Ila, Leonard and Dellaert (2012), "iSAM2: Incremental smoothing and mapping using the Bayes tree", *International Journal of Robotics Research*. Advanced. How factor graphs are solved incrementally in real time.
- Barfoot (2024), *State Estimation for Robotics*, 2nd edition, Cambridge University Press, sections 4.3 (batch nonlinear estimation) and 9.3 (pose-graph relaxation); free PDF from the author. Core.

#### 6.1 `estimation-as-optimisation` — Estimation as optimisation
- **Objective:** Write maximum a posteriori estimation over a trajectory as nonlinear least squares, and compare batch estimation with filtering on the same data.
- **Concepts:** MAP estimation; negative log-likelihood as a sum of squared residuals; Mahalanobis-weighted residuals; Gauss-Newton and Levenberg-Marquardt over many states; relinearisation; why batch beats filtering for accuracy and what it costs.
- **Prerequisites:** `extended-kalman-filter`, `sensors-and-calibration/estimating-calibration-parameters`, `mathematics-for-machine-learning/maximum-likelihood`
- **Practice:** new problem idea: `weighted-residual-cost` (total Mahalanobis-weighted cost of a set of residuals and covariances)
- **Labs:** `sim-batch-vs-filter`: the same robot run is estimated by an EKF and by a batch solver that the learner steps iteration by iteration; the batch trajectory straightens as the cost falls.
- **Notation:** $\mathbf{X}^* = \arg\min_\mathbf{X}\sum_i \|\mathbf{r}_i(\mathbf{X})\|^2_{\boldsymbol{\Sigma}_i}$
- **Length:** 30 min

#### 6.2 `factor-graphs` — Factor graphs
- **Objective:** Model an estimation problem as a factor graph of variables and factors, and see how its structure gives a sparse linear system.
- **Concepts:** variables and factors; priors, odometry and measurement factors; the graph as a factorised posterior; the sparse Jacobian and information matrix; marginal covariances; adding new sensor types as new factors.
- **Prerequisites:** `estimation-as-optimisation`
- **Practice:** new problem idea: `factor-graph-information` (assemble the information matrix of a small linear factor graph)
- **Labs:** `sim-factor-graph-builder`: the learner adds pose, landmark and GNSS factors to a robot run in 3-D, with the factor graph drawn over the trajectory and the information matrix's sparsity pattern updating beside it.
- **Notation:** $p(\mathbf{X} \mid \mathbf{Z}) \propto \prod_i \phi_i(\mathbf{X}_i)$, $\boldsymbol{\Lambda} = \mathbf{J}^\top\boldsymbol{\Sigma}^{-1}\mathbf{J}$
- **Length:** 30 min

#### 6.3 `pose-graph-optimisation` — Pose-graph optimisation
- **Objective:** Optimise a graph of robot poses connected by odometry and loop-closure constraints, and see how a loop closure redistributes accumulated drift.
- **Concepts:** relative-pose constraints; residuals on pose groups; loop closures; gauge freedom and anchoring the first pose; initialisation; convergence and local minima.
- **Prerequisites:** `factor-graphs`, `estimation-on-manifolds`
- **Practice:** new problem idea: `pose-graph-1d` (solve a 1-D pose graph with odometry and loop-closure constraints by linear least squares); new problem idea: `relative-pose-residual` (2-D relative-pose residual between two poses and a measured constraint)
- **Labs:** `sim-pose-graph-slam`: a robot loops around a building; the learner adds a loop closure and steps the optimiser, watching drift spread around the loop until the trajectory closes.
- **Notation:** $\mathbf{r}_{ij} = \operatorname{Log}\big(\mathbf{Z}_{ij}^{-1}\mathbf{T}_i^{-1}\mathbf{T}_j\big)$
- **Length:** 30 min

#### 6.4 `sparsity-and-incremental-smoothing` — Sparsity, ordering and incremental smoothing
- **Objective:** Explain how variable ordering and fill-in decide the cost of solving a factor graph, and how incremental and fixed-lag smoothers keep it real time.
- **Concepts:** sparse Cholesky and QR; fill-in and variable ordering; marginalisation and the Schur complement; fixed-lag smoothing; incremental updates in outline; keyframes.
- **Prerequisites:** `pose-graph-optimisation`, `kalman-numerics`
- **Practice:** new problem idea: `schur-marginalise` (marginalise a block of variables from an information matrix and vector)
- **Labs:** `sim-sparse-solver-fill-in`: the learner reorders variables of a growing pose graph and sees fill-in and solve time change; a fixed-lag window slides along the 3-D trajectory with marginalised poses fading out.
- **Notation:** $\boldsymbol{\Lambda}_{aa} - \boldsymbol{\Lambda}_{ab}\boldsymbol{\Lambda}_{bb}^{-1}\boldsymbol{\Lambda}_{ba}$
- **Length:** 30 min

#### 6.5 `robust-costs-and-outliers` — Robust costs and bad loop closures
- **Objective:** Stop a single wrong constraint from wrecking a whole map, using robust cost functions, consistency checks and constraint switching.
- **Concepts:** the effect of one false loop closure; M-estimators (Huber, Cauchy); iteratively reweighted least squares; switchable and graduated approaches in outline; pairwise consistency checks; detecting a corrupted map.
- **Prerequisites:** `pose-graph-optimisation`
- **Practice:** new problem idea: `huber-weight` (IRLS weights under the Huber loss for given residuals and threshold)
- **Labs:** `sim-robust-loop-closure`: the learner injects false loop closures into a pose graph and watches the map fold; switching on robust costs and consistency checks keeps it straight, with rejected edges shown in red.
- **Notation:** $\rho(r)$, $w(r) = \rho'(r)/r$
- **Length:** 25 min

---

## Module 7: Visual-inertial odometry and SLAM

Module slug: `vio-and-slam`. Goal: estimate motion and build maps from cameras and IMUs, and evaluate the result honestly.

**Readings:**
- Fischler and Bolles (1981), "Random sample consensus: a paradigm for model fitting with applications to image analysis and automated cartography", *Communications of the ACM* 24(6), pp. 381-395. Core. The original account of RANSAC, readable and still accurate.
- Cadena, Carlone, Carrillo, Latif, Scaramuzza, Neira, Reid and Leonard (2016), "Past, present, and future of simultaneous localization and mapping: toward the robust-perception age", *IEEE Transactions on Robotics*, arXiv:1606.05830. Core. A survey of the field and its open problems.
- Forster, Carlone, Dellaert and Scaramuzza (2017), "On-manifold preintegration for real-time visual-inertial odometry", *IEEE Transactions on Robotics*, arXiv:1512.02363. Core. IMU preintegration as used by most optimisation-based VIO.
- Mourikis and Roumeliotis (2007), "A multi-state constraint Kalman filter for vision-aided inertial navigation", ICRA. Core. The filter-based alternative to optimisation-based VIO.
- Qin, Li and Shen (2018), "VINS-Mono: A robust and versatile monocular visual-inertial state estimator", *IEEE Transactions on Robotics*, arXiv:1708.03852. Advanced. A complete open system worth reading end to end.
- Campos, Elvira, Gómez Rodríguez, Montiel and Tardós (2021), "ORB-SLAM3: An accurate open-source library for visual, visual-inertial and multi-map SLAM", *IEEE Transactions on Robotics*, arXiv:2007.11898. Advanced.

#### 7.1 `feature-matching-and-ransac` — Feature matching and RANSAC
- **Objective:** Find and match distinctive points between two images, and fit a geometric model to matches that are partly wrong by random sample consensus.
- **Concepts:** corners and why they can be localised; tracking versus detecting and matching; descriptors and distance; ratio and mutual-nearest checks; where wrong matches come from (repetition, moving objects, blur); minimal samples; inlier threshold from pixel noise; counting inliers; how many samples to draw; refitting on the inliers; degenerate samples; RANSAC compared with robust costs.
- **Prerequisites:** `robust-costs-and-outliers`, `sensors-and-calibration/checkerboard-calibration`
- **Practice:** new problem idea: `ransac-line` (fit a line to 2-D points with outliers from a given list of sample pairs, returning the inliers and the refitted line); new problem idea: `ransac-iterations` (samples needed for a given inlier ratio, sample size and confidence)
- **Labs:** `sim-visual-odometry` (matching mode): two views of the corridor with matches drawn as lines; the learner changes the match test, the inlier threshold and the number of samples, steps RANSAC one sample at a time and sees wrong matches turn red.
- **Notation:** $w$ (inlier ratio), $s$ (sample size), $N = \log(1 - p)/\log(1 - w^s)$
- **Length:** 35 min

#### 7.2 `visual-odometry` — Visual odometry
- **Objective:** Estimate camera motion from matched image features with outliers removed, and explain scale ambiguity, drift and the failure cases of purely visual methods.
- **Concepts:** epipolar constraints and the essential matrix; estimating it from inlier matches inside RANSAC; relative pose recovery and choosing the valid solution; triangulation; monocular scale ambiguity; reprojection-error refinement; failure in low texture, blur and fast rotation.
- **Prerequisites:** `feature-matching-and-ransac`, `pose-graph-optimisation`, `sensors-and-calibration/stereo-calibration-and-rectification`
- **Practice:** new problem idea: `triangulate-point` (linear triangulation of a 3-D point from two views and camera matrices)
- **Labs:** `sim-visual-odometry`: a virtual camera rendered from the 3-D scene flies down a corridor; tracked features are drawn in the image and as triangulated points, and the learner sees drift and scale error grow as texture is removed.
- **Notation:** $\mathbf{x}_2^\top\mathbf{E}\mathbf{x}_1 = 0$, $\lambda$ (unknown scale)
- **Length:** 35 min

#### 7.3 `imu-preintegration` — IMU preintegration
- **Objective:** Summarise many IMU samples between two camera frames as a single relative-motion constraint with its covariance, and correct it cheaply when bias estimates change.
- **Concepts:** integrating rotation, velocity and position in the body frame; preintegrated measurements independent of the start state; noise propagation; first-order bias correction; gravity handling; the preintegrated IMU factor.
- **Prerequisites:** `strapdown-inertial-navigation`, `factor-graphs`
- **Practice:** new problem idea: `preintegrate-imu` (preintegrated rotation, velocity and position deltas from a short IMU sequence)
- **Labs:** `sim-imu-preintegration`: between two camera keyframes the learner sees raw IMU samples accumulate into a relative-motion arrow and uncertainty ellipsoid, and changes bias to see the first-order correction against full reintegration.
- **Notation:** $\Delta\mathbf{R}_{ij}$, $\Delta\mathbf{v}_{ij}$, $\Delta\mathbf{p}_{ij}$
- **Length:** 35 min

#### 7.4 `visual-inertial-odometry` — Visual-inertial odometry
- **Objective:** Combine camera and IMU constraints in a sliding-window estimator, explain what each sensor makes observable, and initialise the system reliably.
- **Concepts:** filter-based and optimisation-based VIO; sliding windows and marginalisation; observable and unobservable directions (global position and yaw); scale and gravity from the IMU; initialisation; the effect of calibration and time-offset errors.
- **Prerequisites:** `imu-preintegration`, `visual-odometry`, `sparsity-and-incremental-smoothing`, `sensors-and-calibration/camera-imu-extrinsics`
- **Practice:** new problem idea: `gravity-alignment` (rotation aligning a measured mean specific force with the gravity direction)
- **Labs:** `sim-vio-sliding-window`: a drone flies through a warehouse with a camera and IMU; the learner sets window size and injects extrinsic and time-offset errors, watching the estimated track and the sliding window of keyframes in 3-D.
- **Notation:** $\mathcal{W}$ (window), $\mathbf{g}^w$
- **Length:** 35 min

#### 7.5 `slam-front-and-back-ends` — SLAM: front end and back end
- **Objective:** Assemble a SLAM system from a front end that produces constraints and a back end that optimises them, including place recognition and loop-closure verification.
- **Concepts:** front-end and back-end split; keyframe selection; local mapping; place recognition with appearance descriptors; geometric verification of loop closures with RANSAC; relocalisation; map management and multi-session maps.
- **Prerequisites:** `visual-inertial-odometry`, `robust-costs-and-outliers`, `robotics-foundations/localisation-and-slam`
- **Practice:** new problem idea: `loop-closure-verify` (accept a candidate loop closure when enough matches agree with an estimated transform)
- **Labs:** `sim-loop-closure`: a robot revisits a courtyard; candidate loop closures are drawn between keyframes, and the learner tunes recognition and verification thresholds to admit true closures and reject look-alikes.
- **Notation:** none new
- **Length:** 30 min

#### 7.6 `mapping-representations` — Map representations
- **Objective:** Choose a map representation (landmarks, point clouds, occupancy grids, signed distance fields) for a task, and update an occupancy grid from range data.
- **Concepts:** sparse landmark maps; dense point clouds; occupancy grids and log-odds updates; inverse sensor models; voxel maps; signed distance fields in outline; memory and query cost; what planners need from a map.
- **Prerequisites:** `slam-front-and-back-ends`
- **Practice:** new problem idea: `occupancy-ray-update` (apply an inverse sensor model along one beam: free cells, the hit cell and unseen cells; the single-cell step is `log-odds-update` from Robotics Foundations)
- **Labs:** `sim-occupancy-mapping`: a robot with a ray-cast LiDAR explores a building; the learner switches between point-cloud, voxel-occupancy and distance-field views and adjusts sensor-model parameters.
- **Notation:** $l = \log\frac{p}{1 - p}$, $l_k = l_{k-1} + l_{\text{inv}}(\mathbf{z}_k) - l_0$
- **Length:** 30 min

#### 7.7 `evaluating-slam-systems` — Evaluating SLAM and VIO, and a capstone
- **Objective:** Evaluate a trajectory estimate against ground truth with absolute and relative error metrics after proper alignment, and build and evaluate a small estimator end to end.
- **Concepts:** absolute trajectory error; relative pose error; trajectory alignment (rigid and similarity); datasets and ground truth; robustness, runtime and failure rates as metrics; reporting results fairly; the capstone estimator.
- **Prerequisites:** `mapping-representations`, `consistency-and-evaluation`, `sensors-and-calibration/extrinsic-calibration-problem`
- **Practice:** new problem idea: `ate-rmse` (absolute trajectory error after least-squares rigid alignment)
- **Labs:** `sim-slam-benchmark`: capstone; the learner's estimator runs on several seeded scenarios with injected sensor faults, and a leaderboard-style panel reports ATE, RPE, failures and compute time against pass criteria.
- **Notation:** $\text{ATE}_{\text{RMSE}}$, $\text{RPE}(\Delta)$
- **Length:** 60 min

<!-- prettier-ignore-end -->
