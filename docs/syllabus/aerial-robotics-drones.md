# Aerial Robotics: Drones

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Robotics and autonomous systems · Slug: `aerial-robotics-drones`

## Scope

The scope line in `workflow.md`, quoted in full in [Safety-Critical and Defence-Relevant Autonomy](safety-critical-autonomy.md), applies here too. Every aircraft in this course is civilian and is the learner's own, simulated or legally flown. Payloads are cameras, survey sensors and parcels set down on a landing pad, and they enter the course only as mass, power and field of view. No lesson, sim or problem covers dropping or releasing anything in flight, following or approaching a person or vehicle, interfering with someone else's aircraft, or avoiding identification, detection, geofences or the rules. Lessons near that line carry a **Scope** bullet, which binds the text, sim, problems and links alike; where an entry could be read two ways, the narrower reading applies.

## Summary

How a multirotor drone flies, and how to make one fly well and safely. Learners model the airframe as a rigid body pushed by four or more propellers, size motors and batteries, look inside a flight controller, and tune the cascaded rate, attitude and position loops on a live 3-D quadrotor while wind gusts and motor faults hit it. The second half is operational: calibrating ESCs and motors, pre-flight checks, failsafes and geofences, simulation and hardware-in-the-loop testing, reading flight logs, and the airspace rules and test practice that keep people safe. The course is about civilian aircraft (inspection, mapping, delivery, research and education) and everything runs in simulation; notes cover learners who own a small drone and want to fly it legally.

## Prerequisites

- `robotics-foundations`: `rotations-and-orientation`, `rigid-body-transforms`, `robot-dynamics`, `feedback-control-and-pid`, `state-space-control`, `trajectory-generation`, `robot-safety`.
- `sensors-and-calibration` module 1 (noise, frequency response and sampling), module 2 (IMU and magnetometer) and module 3 (barometer and GNSS).
- `state-estimation-and-sensor-fusion` module 3 (nonlinear filters and fusion) and module 4 (attitude estimation) for the onboard-estimation lesson and everything that builds on it.
- `mathematics-for-machine-learning`: `matrix-inverse`, `jacobians`, `taylor-approximation`, `linear-dynamics`, `least-squares`. Individual lessons list exactly what they need.

## Conventions

The world frame is right-handed with $z$ up (east-north-up) and the body frame is forward-left-up with thrust along $+z$. $\mathbf{R}$ and $\mathbf{q}$ take body coordinates to world coordinates, quaternions are Hamilton and scalar first, and attitude errors are actual minus desired in body axes. PX4 and ArduPilot use north-east-down and forward-right-down, where thrust and altitude change sign; `flight-controller-architecture` teaches the conversion and `flight-log-analysis` uses it.

## Modules

1. Multirotor fundamentals (4 lessons)
2. Propulsion and power (4)
3. The flight controller (5)
4. Flight control and tuning (6)
5. Trajectories and missions (3)
6. Safe operations (6)
7. Simulation, testing and flight logs (4)

Simulations: every lesson embeds a live 3-D simulation (three.js, seeded and replayable), listed under **Labs** by its `sim-` key. Most use one quadrotor model with motor and propeller dynamics, follow-cam and onboard views, and fault injection (wind, sensor noise and dropout, delay, motor loss, link loss, low battery).

---

## Module 1: Multirotor fundamentals

Module slug: `multirotor-fundamentals`. Goal: model how a multirotor produces and controls force and torque.

**Readings:**
- Mahony, Kumar and Corke (2012), "Multirotor aerial vehicles: modeling, estimation, and control of quadrotor", *IEEE Robotics and Automation Magazine*. Core. A tutorial on exactly this module's dynamics, with notes on aerodynamics.
- Lynch and Park (2017), *Modern Robotics: Mechanics, Planning, and Control*, Cambridge University Press; free PDF from the authors, chapter 8. Intro. Rigid-body dynamics in a consistent notation.
- Corke (2023), *Robotics, Vision and Control: Fundamental Algorithms in Python*, 3rd edition, Springer, doi:10.1007/978-3-031-06469-2, the aerial robots material. Intro. A worked quadrotor model with code.

#### 1.1 `how-multirotors-fly` — How a multirotor flies
- **Objective:** Explain how differences in propeller speed produce thrust, roll, pitch and yaw, why a multirotor is underactuated, and how hover sets the operating point.
- **Concepts:** thrust and reaction torque; spinning directions and yaw control; roll and pitch by differential thrust; tilting to move; underactuation; hover throttle and thrust-to-weight ratio; common frame layouts.
- **Prerequisites:** `robotics-foundations/what-is-a-robot`, `robotics-foundations/rigid-body-transforms`
- **Practice:** new problem idea: `hover-throttle` (per-motor thrust and throttle fraction at hover from mass and a thrust curve)
- **Labs:** `sim-quadrotor-hover`: a quadrotor in a 3-D room with each propeller's thrust drawn as an arrow; the learner drives the four motor speeds directly and discovers how hard open-loop hover is.
- **Notation:** $T_i$, $\Omega_i$, $m$, $g$, $T/W$
- **Length:** 20 min

#### 1.2 `multirotor-dynamics` — Rigid-body dynamics of a multirotor
- **Objective:** Write the translational and rotational equations of motion of a multirotor in world and body frames, and simulate them with a fixed-step integrator.
- **Concepts:** world and body frames; Newton's equation for translation; Euler's equation for rotation; inertia matrix; gyroscopic coupling; attitude kinematics with quaternions; numerical integration and step size.
- **Prerequisites:** `how-multirotors-fly`, `robotics-foundations/robot-dynamics`, `robotics-foundations/rotations-and-orientation`
- **Practice:** new problem idea: `quadrotor-step` (one RK4 step of a quadrotor's rigid-body state under given thrust and torques)
- **Labs:** `sim-quadrotor-dynamics`: the learner applies thrust and body torques with sliders and sees position, velocity, attitude and angular-rate plots beside the 3-D vehicle; integrator and step size can be changed to show numerical error.
- **Notation:** $m\ddot{\mathbf{p}} = -mg\mathbf{e}_3 + \mathbf{R}\,T\mathbf{e}_3$, $\mathbf{J}\dot{\boldsymbol{\omega}} = \boldsymbol{\tau} - \boldsymbol{\omega} \times \mathbf{J}\boldsymbol{\omega}$
- **Length:** 30 min

#### 1.3 `mixing-and-control-allocation` — Mixing and control allocation
- **Objective:** Map a desired total thrust and body torques to individual motor commands with a mixer matrix, for quad, hex and other layouts, and handle saturation.
- **Concepts:** the allocation matrix from geometry and coefficients; inverting or pseudo-inverting it; hexacopters and redundancy; motor saturation; prioritising attitude over thrust; airmode in outline.
- **Prerequisites:** `multirotor-dynamics`, `mathematics-for-machine-learning/matrix-inverse`, `mathematics-for-machine-learning/pseudoinverse`
- **Practice:** new problem idea: `quad-mixer` (motor thrusts from total thrust and torques for an X quadrotor, with clipping)
- **Labs:** `sim-motor-mixer`: the learner chooses a frame layout and commands thrust and torques; per-motor bars and the 3-D response show the mixer at work, including what is lost when one motor saturates.
- **Notation:** $\begin{bmatrix} T \\ \boldsymbol{\tau} \end{bmatrix} = \mathbf{A}\begin{bmatrix} T_1 & \cdots & T_n \end{bmatrix}^\top$
- **Length:** 25 min

#### 1.4 `aerodynamic-effects` — Aerodynamic effects beyond hover
- **Objective:** Identify the aerodynamic effects that a simple thrust model leaves out (drag, ground effect, blade flapping and induced drag, vortex ring state) and judge when each matters.
- **Concepts:** body and rotor drag; ground effect near the floor; translational lift; blade flapping and induced drag in outline; vortex ring state in fast descent; turbulence near obstacles; adding effects to a model.
- **Prerequisites:** `multirotor-dynamics`
- **Practice:** new problem idea: `ground-effect-thrust` (thrust ratio near the ground from a standard ground-effect approximation)
- **Labs:** `sim-ground-effect`: a quadrotor lands, flies fast and descends steeply with each aerodynamic effect toggleable; the learner sees the controller's effort and altitude error change near the ground and in descent.
- **Notation:** $\mathbf{D} = -\mathbf{R}\mathbf{D}_b\mathbf{R}^\top\mathbf{v}$
- **Length:** 25 min

---

## Module 2: Propulsion and power

Module slug: `propulsion-and-power`. Goal: understand, size and calibrate motors, propellers, ESCs and batteries.

**Readings:**
- Leishman (2006), *Principles of Helicopter Aerodynamics*, 2nd edition, Cambridge University Press, the momentum-theory chapters. Core. Momentum theory for rotor thrust and power, which carries over to small propellers.
- Plett (2015), *Battery Management Systems, Volume I: Battery Modeling*, Artech House. Advanced. Equivalent-circuit battery models and state of charge.
- PX4 and ArduPilot user guides (open-source project documentation, current editions), the ESC and motor calibration pages. Intro. The practical steps the calibration lessons explain.

#### 2.1 `motors-and-propellers` — Motors and propellers
- **Objective:** Relate propeller speed to thrust and torque through thrust and torque coefficients, use momentum theory to reason about efficiency, and match a motor and propeller to a frame.
- **Concepts:** thrust and torque coefficients; momentum theory and induced velocity; figure of merit; propeller diameter and pitch; brushless motor constant and torque constant; motor time constant; efficiency and thrust per watt.
- **Prerequisites:** `how-multirotors-fly`, `robotics-foundations/actuators-and-drives`
- **Practice:** new problem idea: `hover-power-momentum` (ideal hover power from thrust, disc area and air density)
- **Labs:** `sim-prop-thrust-stand`: a virtual thrust stand with a motor and swappable propellers; the learner sweeps throttle and sees thrust, torque, current and efficiency curves plotted live.
- **Notation:** $T = k_T\Omega^2$, $Q = k_Q\Omega^2$, $P_{\text{ideal}} = \sqrt{T^3/(2\rho A)}$, $K_V$
- **Length:** 30 min

#### 2.2 `escs-and-motor-response` — ESCs and motor response
- **Objective:** Explain how an electronic speed controller commutates a brushless motor, compare command protocols, and model motor speed response as a first-order lag.
- **Concepts:** commutation and back-EMF sensing; PWM and digital command protocols in outline; update rate and latency; motor spin-up time constant; active braking; telemetry from ESCs; effects of motor lag on control.
- **Prerequisites:** `motors-and-propellers`
- **Practice:** new problem idea: `first-order-motor-lag` (motor speed trajectory from step commands with a first-order time constant)
- **Labs:** `sim-esc-response`: the learner steps the throttle on one motor and sees the speed response; increasing the time constant or command latency makes the hovering vehicle wobble.
- **Notation:** $\tau_m\dot{\Omega} = \Omega_{\text{cmd}} - \Omega$
- **Length:** 25 min

#### 2.3 `esc-and-thrust-calibration` — ESC and motor thrust-curve calibration
- **Objective:** Calibrate ESC end points where the command protocol needs it so every motor responds the same way, measure a thrust curve, and fit the thrust model the controller uses.
- **Concepts:** throttle range and end-point calibration for ESCs driven by analogue pulse-width protocols; why digital protocols send the command as a number and need no end-point calibration; motor direction and ordering checks; propeller-off safety; thrust-curve measurement on a stand; fitting a thrust model (quadratic or with an expo term); battery-voltage compensation; checking for a weak motor.
- **Prerequisites:** `escs-and-motor-response`, `sensors-and-calibration/estimating-calibration-parameters`
- **Practice:** new problem idea: `thrust-curve-fit` (fit a thrust model to throttle and thrust measurements and return the throttle for a target thrust)
- **Labs:** `sim-esc-thrust-curve`: four motors on pulse-width ESCs with hidden mismatched end points and one weak motor; the learner calibrates end points, measures thrust curves and sees the hover attitude bias disappear.
- **Notation:** $T(u) = a u^2 + b u + c$
- **Length:** 25 min

#### 2.4 `batteries-and-endurance` — Batteries, power and endurance
- **Objective:** Estimate hover power and flight time from a battery's capacity and the vehicle's thrust needs, and model voltage sag that changes thrust during flight.
- **Concepts:** lithium cells, capacity and C rating; voltage sag and internal resistance; state of charge estimation; hover power to flight time; reserves for return and landing; battery safety, storage and charging.
- **Prerequisites:** `motors-and-propellers`
- **Practice:** new problem idea: `flight-time-estimate` (flight time from usable capacity, voltage and average power with a reserve)
- **Labs:** `sim-battery-endurance`: a mission flown with a battery model; the learner changes camera mass, wind and battery and watches voltage sag, thrust headroom and remaining time, with the low-battery threshold marked.
- **Notation:** $V = V_{\text{oc}}(\text{SoC}) - IR_{\text{int}}$, $t_{\text{flight}}$
- **Length:** 25 min

---

## Module 3: The flight controller

Module slug: `flight-controller`. Goal: understand what runs on a flight controller and how its parts fit together.

**Readings:**
- Meier, Honegger and Pollefeys (2015), "PX4: A node-based multithreaded open source robotics framework for deeply embedded platforms", ICRA. Core. The architecture of a widely used open flight stack.
- Mahony, Hamel and Pflimlin (2008), "Nonlinear complementary filters on the special orthogonal group", *IEEE Transactions on Automatic Control*. Core. The attitude observer family used onboard.
- Åström and Murray (2021), *Feedback Systems: An Introduction for Scientists and Engineers*, 2nd edition, Princeton University Press; free from the authors. Intro. The feedback and frequency-response background for filtering and loop rates.

#### 3.1 `flight-controller-architecture` — Flight-controller architecture
- **Objective:** Trace data from sensors through estimation, control and mixing to the motors, and identify the modules, rates and interfaces of a typical open flight stack.
- **Concepts:** hardware (microcontroller, IMU, barometer, magnetometer, GNSS, radio, ESC outputs); real-time operating systems; publish-subscribe messaging on board; estimator, controllers and mixer as modules; parameters; frame conventions in flight software (north-east-down and forward-right-down) and converting to and from this course's; companion computers.
- **Prerequisites:** `mixing-and-control-allocation`, `robotics-foundations/robot-software-stack`
- **Practice:** new problem idea: `topic-rate-check` (find modules whose observed message rate falls below their configured rate)
- **Labs:** `sim-flight-stack-dataflow`: a quadrotor flies while the flight-stack data flow is drawn as a live graph beside it; the learner clicks a module to see its inputs, outputs and rate, and can stall one to see the effect.
- **Notation:** none new
- **Length:** 25 min

#### 3.2 `onboard-state-estimation` — Onboard state estimation
- **Objective:** Explain how a flight controller fuses IMU, barometer, magnetometer and GNSS into attitude, velocity and position, and recognise estimator health warnings.
- **Concepts:** attitude from a complementary filter or EKF; vertical estimation with barometer and accelerometer; position from GNSS and inertial fusion; innovation checks and estimator health flags; switching sensors in flight; the effect of vibration and poor calibration.
- **Prerequisites:** `flight-controller-architecture`, `state-estimation-and-sensor-fusion/complementary-filters`, `state-estimation-and-sensor-fusion/multi-sensor-fusion-architectures`
- **Practice:** new problem idea: `chi-square-fault-test` (flag samples whose normalised squared residual exceeds a chi-square threshold for a given number of consecutive samples)
- **Labs:** `sim-onboard-ekf`: a quadrotor flies with its estimated pose drawn as a ghost; the learner degrades the barometer, magnetometer or GNSS and sees innovation plots and health flags respond.
- **Scope:** sensor degradation is a fault to recognise, chosen from a fixed menu (noise, bias, dropout). Deliberate interference is covered only in `safety-critical-autonomy/gnss-interference-detection`, under its limits.
- **Notation:** none new
- **Length:** 25 min

#### 3.3 `flight-modes-and-commands` — Flight modes and commands
- **Objective:** Compare manual, stabilised, altitude-hold, position-hold and autonomous modes, and explain how pilot sticks and mission commands become setpoints for each loop.
- **Concepts:** manual (rate) mode; stabilised (attitude) mode; altitude and position hold; autonomous mission modes; stick mapping and expo; mode switching and transitions; offboard control from a companion computer.
- **Prerequisites:** `flight-controller-architecture`
- **Practice:** new problem idea: `stick-to-setpoint` (map stick inputs to rate or attitude setpoints with deadband and expo)
- **Labs:** `sim-flight-modes`: the learner flies the quadrotor with an on-screen or gamepad stick in each mode and sees which loops are active and how setpoints change.
- **Notation:** none new
- **Length:** 20 min

#### 3.4 `loop-rates-and-latency` — Loop rates, latency and scheduling
- **Objective:** Read phase margin and gain margin from a loop's open-loop frequency response, work out how much delay the loop can tolerate, relate control-loop rate, sensor latency and jitter to achievable bandwidth, and schedule tasks on a microcontroller.
- **Concepts:** the open loop of controller, motor lag and rate dynamics; its gain and phase against frequency; gain crossover and bandwidth; why gain above one at 180 degrees of lag oscillates; phase margin, gain margin and delay margin; sample rate and phase lag; inner loops faster than outer loops; latency budgets from sensor to motor; jitter; task priorities and deadlines; overruns and watchdogs; logging timing.
- **Prerequisites:** `flight-controller-architecture`, `escs-and-motor-response`, `robotics-foundations/feedback-control-and-pid`, `sensors-and-calibration/signals-and-frequency-response`
- **Practice:** new problem idea: `phase-lag-from-delay` (phase lag in degrees introduced by a time delay at a given frequency); new problem idea: `phase-margin` (gain-crossover frequency, phase margin and tolerable extra delay from a sampled open-loop frequency response)
- **Labs:** `sim-loop-latency`: the learner lowers loop rates and adds latency and jitter to a hovering quadrotor and watches it go from crisp to oscillating, with a latency budget chart and the open-loop frequency response showing the phase margin shrink.
- **Notation:** $\phi_{\text{lag}} = 360^\circ f\,T_d$, $L(j\omega)$ (open loop), $\omega_{gc}$, $\phi_m = 180^\circ + \angle L(j\omega_{gc})$, $T_{\max} = \phi_m/\omega_{gc}$ ($\phi_m$ in radians)
- **Length:** 35 min

#### 3.5 `sensor-filtering-and-vibration` — Sensor filtering and vibration
- **Objective:** Diagnose vibration from spectra of IMU data, and remove it with mechanical isolation, low-pass and notch filters without adding too much delay.
- **Concepts:** vibration sources (propellers, motors, frame resonance); reading spectra and spectrograms of gyro data; low-pass filter cut-off and the phase it costs at the loop's crossover; notch filters at motor frequencies, their width and phase cost; dynamic notches tracking motor speed; soft mounting; aliasing.
- **Prerequisites:** `loop-rates-and-latency`, `sensors-and-calibration/quantisation-saturation-and-sampling`
- **Practice:** new problem idea: `dominant-frequency` (dominant frequency of a sampled signal from its discrete Fourier transform)
- **Labs:** `sim-vibration-notch`: an unbalanced propeller shakes the frame; the learner reads the gyro spectrogram, places a notch filter and sees the noise and the control loop's motor output calm down.
- **Notation:** $f_c$, $f_{\text{notch}}$, $Q$ (notch quality factor)
- **Length:** 30 min

---

## Module 4: Flight control and tuning

Module slug: `flight-control`. Goal: design and tune the cascaded loops that keep a multirotor stable and on target.

**Readings:**
- Åström and Hägglund (2006), *Advanced PID Control*, ISA. Core. Practical PID: anti-windup, derivative filtering, tuning rules.
- Åström and Murray (2021), *Feedback Systems*, 2nd edition, Princeton University Press; free from the authors, the PID and loop-shaping chapters. Core.
- Lee, Leok and McClamroch (2010), "Geometric tracking control of a quadrotor UAV on SE(3)", IEEE Conference on Decision and Control, pp. 5420-5425, arXiv:1003.2005v1 (later arXiv versions carry a different title). Advanced. A controller that works directly on rotations and handles large angles.

#### 4.1 `pid-for-flight` — PID control for rate loops
- **Objective:** Design a PID body-rate controller for one axis, and handle the practical issues of derivative noise, integrator windup and feed-forward.
- **Concepts:** proportional, integral and derivative actions on rate; derivative on measurement; derivative filtering; integrator windup and anti-windup; feed-forward of setpoint rate; output limits; discrete implementation.
- **Prerequisites:** `robotics-foundations/feedback-control-and-pid`, `loop-rates-and-latency`
- **Practice:** new problem idea: `pid-step-anti-windup` (discrete PID output sequence with derivative filtering and clamped integrator)
- **Labs:** `sim-quadrotor-attitude-pid` (rate mode): the quadrotor is held on a virtual gimbal that frees one axis; the learner writes or tunes the rate PID and sees the step response, overshoot and settling time against pass criteria.
- **Notation:** $u = K_p e + K_i\int e\,dt - K_d\dot{y}$
- **Length:** 30 min

#### 4.2 `cascaded-control-loops` — Cascaded control loops
- **Objective:** Structure multirotor control as nested position, velocity, attitude and rate loops, and explain why each inner loop must be faster than the loop around it.
- **Concepts:** cascade structure; bandwidth separation; attitude error to rate setpoint; velocity error to tilt and thrust; limits passed between loops; yaw handled separately; feed-forward between loops.
- **Prerequisites:** `pid-for-flight`, `mixing-and-control-allocation`
- **Practice:** new problem idea: `attitude-to-rate-setpoint` (rate setpoint from actual and desired unit quaternions and a proportional gain, turning the short way round)
- **Labs:** `sim-cascaded-pid`: the full cascade is drawn as a block diagram beside the 3-D vehicle; the learner enables loops one at a time from the inside out and sees what each adds.
- **Notation:** $\boldsymbol{\omega}_{\text{sp}} = -K_{\text{att}}\,\mathbf{e}_R$, where $\mathbf{e}_R$ is the small rotation from the desired to the actual attitude in body axes (actual minus desired, the same sign as in `geometric-and-model-based-control`), $\mathbf{a}_{\text{sp}} = K_v(\mathbf{v}_{\text{sp}} - \mathbf{v})$
- **Length:** 30 min

#### 4.3 `tuning-rate-and-attitude` — Tuning rate and attitude loops
- **Objective:** Tune rate and then attitude gains systematically from step responses and logged data, and recognise the symptoms of each kind of mistuning.
- **Concepts:** tuning order (rate, then attitude, then position); step and doublet tests; overshoot, rise time and settling time; oscillation from high P or D; slow drift from low I; propwash; tuning by frequency response in outline; recording a tune.
- **Prerequisites:** `cascaded-control-loops`, `sensor-filtering-and-vibration`
- **Practice:** new problem idea: `step-response-metrics` (rise time, overshoot and settling time from a sampled step response)
- **Labs:** `sim-quadrotor-attitude-pid`: the learner tunes roll, pitch and yaw rate gains and then attitude gains on the free-flying quadrotor, with step responses overlaid against the pass criteria (settles within 0.5 s, overshoot under 10 %).
- **Notation:** $t_r$, $M_p$, $t_s$
- **Length:** 35 min

#### 4.4 `position-and-velocity-control` — Position and velocity control
- **Objective:** Close velocity and position loops that turn desired accelerations into thrust and attitude setpoints, with limits on tilt, speed and climb rate.
- **Concepts:** acceleration to thrust vector; thrust vector to attitude and collective thrust; tilt and acceleration limits; altitude priority; yaw independence; position hold under GNSS noise; smoothing setpoints.
- **Prerequisites:** `tuning-rate-and-attitude`, `onboard-state-estimation`
- **Practice:** new problem idea: `thrust-vector-to-attitude` (collective thrust and roll and pitch setpoints from a desired acceleration and yaw)
- **Labs:** `sim-position-hold`: the quadrotor holds position and flies between waypoints in a courtyard; the learner tunes position and velocity gains and limits and sees tracking error and tilt plotted.
- **Notation:** $\mathbf{f}_{\text{des}} = m(\mathbf{a}_{\text{sp}} + g\mathbf{e}_3)$, $\mathbf{b}_{3,\text{des}} = \mathbf{f}_{\text{des}}/\|\mathbf{f}_{\text{des}}\|$
- **Length:** 30 min

#### 4.5 `geometric-and-model-based-control` — Geometric and model-based control
- **Objective:** Compare cascaded PID with a geometric controller on rotations and with linear-quadratic and model-predictive designs, and choose one for a task.
- **Concepts:** linearisation about hover and LQR; geometric attitude error on rotations; large-angle manoeuvres; model-predictive control in outline; robustness to model error.
- **Prerequisites:** `position-and-velocity-control`, `robotics-foundations/state-space-control`, `robotics-foundations/model-predictive-control`
- **Practice:** new problem idea: `geometric-attitude-error` (the geometric attitude error vector between two rotation matrices)
- **Labs:** `sim-geometric-control`: the same large-angle flip and figure-eight are flown by cascaded PID, LQR and a geometric controller; the learner compares tracking error and behaviour at large angles.
- **Notation:** $\mathbf{e}_R = \tfrac{1}{2}(\mathbf{R}_d^\top\mathbf{R} - \mathbf{R}^\top\mathbf{R}_d)^\vee$ (actual minus desired, so a restoring command carries a minus sign)
- **Length:** 35 min

#### 4.6 `disturbance-and-wind-rejection` — Disturbance and wind rejection
- **Objective:** Make a multirotor hold position in wind and gusts through integral action, feed-forward of estimated disturbances and sensible limits, and measure how well it does.
- **Concepts:** steady wind and gusts; disturbance observers; integral action and its limits; drag-aware feed-forward; saturation in strong wind; wind estimation; gust-rejection metrics.
- **Prerequisites:** `position-and-velocity-control`, `aerodynamic-effects`
- **Practice:** new problem idea: `wind-from-tilt` (steady wind speed estimate from hover tilt angle and a linear drag model)
- **Labs:** `sim-wind-gust-rejection`: the learner sets wind speed, gust profile and turbulence around a building; the vehicle's position error and motor headroom are plotted while they tune disturbance rejection.
- **Notation:** $\hat{\mathbf{d}}$ (disturbance estimate)
- **Length:** 30 min

---

## Module 5: Trajectories and missions

Module slug: `trajectories-and-missions`. Goal: plan smooth, feasible flight paths and fly them autonomously.

**Readings:**
- Mellinger and Kumar (2011), "Minimum snap trajectory generation and control for quadrotors", ICRA. Core. Differential flatness and polynomial trajectories for multirotors.
- Faessler, Franchi and Scaramuzza (2018), "Differential flatness of quadrotor dynamics subject to rotor drag for accurate tracking of high-speed trajectories", *IEEE Robotics and Automation Letters* 3(2), pp. 620-626, arXiv:1712.02402. Advanced. Extends flatness-based control to include drag.

#### 5.1 `multirotor-trajectories` — Trajectories for multirotors
- **Objective:** Generate smooth trajectories through waypoints with piecewise polynomials, check them against thrust and rate limits, and feed them forward to the controller.
- **Concepts:** differential flatness of multirotors; polynomial segments; minimising snap; continuity constraints; time allocation; feasibility checks against thrust and angular-rate limits; feed-forward of acceleration and attitude.
- **Prerequisites:** `position-and-velocity-control`, `robotics-foundations/trajectory-generation`, `mathematics-for-machine-learning/least-squares`
- **Practice:** new problem idea: `min-jerk-segment` (coefficients of a one-dimensional minimum-jerk polynomial between boundary states)
- **Labs:** `sim-min-snap-trajectory`: the learner places waypoints in 3-D, adjusts segment times and watches the trajectory, its velocity and acceleration profiles, and the quadrotor flying it with feasibility warnings.
- **Notation:** $\mathbf{p}(t) = \sum_{k} \mathbf{c}_k t^k$, $\int \|\mathbf{p}^{(4)}(t)\|^2 dt$
- **Length:** 35 min

#### 5.2 `waypoint-missions` — Waypoint missions
- **Objective:** Plan and fly a survey or inspection mission with waypoints, speeds, altitudes and actions, and validate it before flight.
- **Concepts:** mission items and actions (take a photo, start or stop a survey, land at a delivery pad); coordinate frames for missions (global and local, altitude references); survey patterns and overlap; terrain and obstacle clearance; mission validation; resuming after interruption.
- **Prerequisites:** `multirotor-trajectories`, `sensors-and-calibration/gnss-fundamentals`
- **Practice:** new problem idea: `lawnmower-survey` (waypoints of a boustrophedon survey over a rectangle with given line spacing)
- **Labs:** `sim-waypoint-mission`: the learner designs a mapping survey over a field and an inspection loop around a tower; validation flags waypoints too close to terrain and the vehicle flies the result.
- **Scope:** actions are limited to camera, survey and delivery-to-landing-pad actions. No payload release or drop in flight, no missions that follow or approach people or vehicles, and no route planning to stay unseen.
- **Notation:** none new
- **Length:** 25 min

#### 5.3 `obstacle-awareness` — Obstacle awareness and collision avoidance
- **Objective:** Keep a drone from hitting obstacles and people using range and depth sensing, safety margins and stop or slide behaviours.
- **Concepts:** depth sensors and range finders on drones; obstacle maps; braking distance from speed and deceleration limits; stop versus slide versus replan; safety margins around people and structures; failure of sensing in poor light.
- **Prerequisites:** `waypoint-missions`, `robotics-foundations/localisation-and-slam`
- **Practice:** new problem idea: `braking-distance` (stopping distance from speed, deceleration limit and reaction latency)
- **Labs:** `sim-obstacle-stop`: a quadrotor with a simulated depth camera flies toward walls, poles and a moving pedestrian; the learner sets margins and speed limits and checks it always stops in time.
- **Scope:** sensing is used to stop, hold or steer clear. People and vehicles are only ever things to keep away from; no following, approaching, intercepting or identifying them.
- **Notation:** $d_{\text{stop}} = v\,t_{\text{lat}} + v^2/(2a_{\max})$
- **Length:** 25 min

---

## Module 6: Safe operations

Module slug: `safe-operations`. Goal: operate drones so that failures end safely and flights stay legal.

**Readings:**
- European Union (2019), Commission Implementing Regulation (EU) 2019/947 on the rules and procedures for the operation of unmanned aircraft, with EASA's *Easy Access Rules for Unmanned Aircraft Systems*. Core. The European framework of open, specific and certified categories.
- United States, 14 CFR Part 107, *Small Unmanned Aircraft Systems*, Federal Aviation Administration. Core. The US rules for small drones flown for anything other than recreation, paid or not; recreational flying has its own statutory exception.
- UK Civil Aviation Authority, CAP 722, *Unmanned Aircraft System Operations in UK Airspace: Guidance*, version 9.2 (April 2024), or the current version on the CAA's page. Core. Practical guidance on safety cases and operations.
- Learners elsewhere must use their own national aviation authority's rules; the lessons teach how to read them, not a substitute for them.

#### 6.1 `pre-flight-checks` — Pre-flight checks
- **Objective:** Run a structured pre-flight check covering airframe, propulsion, sensors, calibration, power, link and site, and understand what the flight controller's own arming checks catch and miss.
- **Concepts:** checklists and why they work; airframe and propeller inspection; sensor calibration and health; arming checks; battery state; radio and telemetry link checks; site survey, weather and people; go and no-go decisions.
- **Prerequisites:** `onboard-state-estimation`, `esc-and-thrust-calibration`, `robotics-foundations/robot-safety`
- **Practice:** new problem idea: `arming-check` (return the failing checks for a vehicle status record against arming rules)
- **Labs:** `sim-preflight-checklist`: a drone on a launch pad with hidden faults (a cracked propeller, a stale compass calibration, a weak battery, poor GNSS); the learner works through the checklist in the 3-D scene and must find every fault before arming.
- **Notation:** none new
- **Length:** 20 min

#### 6.2 `failsafes` — Failsafes
- **Objective:** Configure and test failsafe responses to radio or telemetry link loss, low battery, estimator failure and other faults, and choose a sensible action for each.
- **Concepts:** failsafe triggers and timeouts; actions (hold, return, land, terminate in a safe area); priorities between overlapping failsafes; battery thresholds with return margins; estimator failure and fallback to altitude-only modes; testing failsafes in simulation first.
- **Prerequisites:** `pre-flight-checks`, `batteries-and-endurance`, `flight-modes-and-commands`
- **Practice:** new problem idea: `failsafe-state-machine` (next failsafe state from current state and a sequence of fault events)
- **Labs:** `sim-failsafe-link-loss`: the learner flies a mission and picks link loss, low battery and GNSS loss from the fault menu in any order; the failsafe state machine is drawn live and the vehicle's response is checked against expected behaviour.
- **Scope:** how the learner's own aircraft responds. Losses come from the sim's fault menu. No content on causing link or GNSS loss in someone else's aircraft, or on predicting or exploiting another aircraft's failsafe behaviour.
- **Notation:** none new
- **Length:** 25 min

#### 6.3 `geofencing-and-return-to-home` — Geofencing and return-to-home
- **Objective:** Define inclusion and exclusion geofences and altitude limits, detect breaches robustly, and plan a safe return-to-home path and landing.
- **Concepts:** polygon and cylinder fences; altitude ceilings; breach detection with margins for estimation error; actions on breach; return-to-home altitude and path; obstacles on the return path; landing-site choice and precision landing in outline.
- **Prerequisites:** `failsafes`, `waypoint-missions`
- **Practice:** new problem idea: `point-in-geofence` (inside, outside or within margin of a polygon fence with an altitude ceiling)
- **Labs:** `sim-geofence-rth`: the learner draws a geofence over a park with a no-fly zone, flies toward the edge in wind with GNSS noise, and tunes margins so breaches trigger a return that clears obstacles.
- **Scope:** setting up fences and staying inside them. No content on disabling, bypassing, spoofing or editing out a manufacturer's or authority's fence; the lesson points to the authorisation process instead.
- **Notation:** none new
- **Length:** 25 min

#### 6.4 `motor-failure-and-degraded-flight` — Motor failure and degraded flight
- **Objective:** Detect a failed or degraded motor and respond safely, from controlled descent on a hexacopter to spinning-down landings on a quadrotor in outline.
- **Concepts:** motor and ESC failure modes; detection from motor telemetry and control effort; reallocation on redundant frames; reduced-attitude control after motor loss on a quadrotor in outline; parachutes and flight termination; landing in a safe area.
- **Prerequisites:** `failsafes`, `mixing-and-control-allocation`
- **Practice:** new problem idea: `motor-fault-detect` (flag a motor whose commanded-versus-measured speed error stays above a threshold)
- **Labs:** `sim-motor-loss`: the learner fails a motor on a hexacopter and on a quadrotor mid-flight and compares detection time, reallocation and where each vehicle comes down.
- **Scope:** failures of the learner's own aircraft and how to bring it down away from people. No content on causing a failure in another aircraft or on what a falling aircraft does to what it hits.
- **Notation:** none new
- **Length:** 25 min

#### 6.5 `airspace-rules` — Airspace rules and responsible operation
- **Objective:** Read the drone rules that apply where you fly: operating categories, registration, pilot competence, height and distance limits, controlled airspace and privacy, and plan a flight that complies.
- **Concepts:** risk-based operating categories; registration and remote identification; pilot competence requirements; maximum height and visual line of sight; flying near people and over crowds; controlled airspace, airports and restricted zones; privacy and data protection; insurance; how rules differ between countries.
- **Prerequisites:** `geofencing-and-return-to-home`
- **Practice:** new problem idea: `flight-plan-compliance` (list rule violations for a planned flight against a simplified rule set)
- **Labs:** `sim-airspace-map`: a 3-D map of a town with an airport zone, a hospital helipad, a crowd event and a quiet field; the learner plans a flight and the sim checks it against a configurable example rule set.
- **Scope:** complying with the rules. No content on avoiding remote identification, registration, detection or enforcement, or on flying where the rules forbid it.
- **Notation:** none new
- **Length:** 25 min

#### 6.6 `safe-testing-practice` — Safe testing practice
- **Objective:** Plan test flights that expand the flight envelope in small steps with the right protection: simulation first, tethers and nets, safety pilots, exclusion zones and stop criteria.
- **Concepts:** staged envelope expansion; test cards with objectives and abort criteria; safety pilots and kill switches; tethered and netted tests; exclusion zones for people; weather limits; post-flight debriefs; near-miss reporting.
- **Prerequisites:** `airspace-rules`, `motor-failure-and-degraded-flight`
- **Practice:** new problem idea: `test-card-abort` (return the first abort criterion triggered by a stream of flight telemetry)
- **Labs:** `sim-test-envelope`: the learner writes test cards for a new controller, and the sim flies them in order inside a netted test area, aborting automatically when a criterion trips.
- **Notation:** none new
- **Length:** 25 min

---

## Module 7: Simulation, testing and flight logs

Module slug: `simulation-and-logs`. Goal: test in simulation and hardware-in-the-loop before flying, and learn from every flight's log.

**Readings:**
- Shah, Dey, Lovett and Kapoor (2017), "AirSim: High-fidelity visual and physical simulation for autonomous vehicles", Field and Service Robotics, arXiv:1705.05065. Core. How a photoreal drone simulator is built and what it is good for.
- Furrer, Burri, Achtelik and Siegwart (2016), "RotorS: A modular Gazebo MAV simulator framework", in *Robot Operating System (ROS): The Complete Reference (Volume 1)*, Springer, pp. 595-625, doi:10.1007/978-3-319-26054-9_23. Core. A modular open simulator for multirotors.
- PX4 and ArduPilot user guides (open-source project documentation, current editions), the simulation and log-analysis pages. Intro. Setup notes for learners who want to run software-in-the-loop locally.

#### 7.1 `simulation-for-drones` — Simulation and software-in-the-loop
- **Objective:** Run the real flight software against a simulated vehicle, decide what a simulator must model for a given test, and know the limits of what simulation proves.
- **Concepts:** software-in-the-loop; vehicle, sensor and environment models; fidelity versus speed; deterministic and randomised scenarios; regression tests in simulation; the sim-to-real gap for drones; open simulators for local use.
- **Prerequisites:** `flight-controller-architecture`, `robotics-foundations/simulation-and-datasets`
- **Practice:** new problem idea: `scenario-pass-fail` (evaluate a simulated run's logged states against pass criteria)
- **Labs:** `sim-sitl-quadrotor`: the learner's controller code runs unchanged against the in-browser quadrotor in a set of seeded scenarios, with a regression table of passes and failures.
- **Notation:** none new
- **Length:** 25 min

#### 7.2 `hardware-in-the-loop` — Hardware-in-the-loop testing
- **Objective:** Test real flight-controller hardware against a simulated vehicle, and understand the timing and interface issues hardware-in-the-loop exposes.
- **Concepts:** hardware-in-the-loop set-ups; sensor injection and actuator capture; latency and timing fidelity; testing failsafes on real hardware safely (propellers off); bench tests before flight; what HIL can and cannot catch.
- **Prerequisites:** `simulation-for-drones`, `loop-rates-and-latency`
- **Practice:** new problem idea: `latency-from-timestamps` (median and worst-case loop latency from paired sensor-in and actuator-out timestamps)
- **Labs:** `sim-hil-latency`: a virtual HIL bench where the learner adds the interface latency and jitter of a real link and sees which controller tunings that passed in pure simulation now fail.
- **Scope:** sensor values are fed into the learner's own bench controller through its documented test interface. No content on feeding false data to an aircraft in flight or to anyone else's hardware.
- **Notation:** none new
- **Length:** 25 min

#### 7.3 `flight-log-analysis` — Flight-log analysis
- **Objective:** Read a flight log to diagnose tuning, vibration, estimation and power problems, and replay a recorded flight against the simulator to test a fix.
- **Concepts:** what is logged and at what rate; setpoint versus response plots; vibration and spectral views; estimator innovations; battery and motor saturation; event and failsafe messages; replaying logs; incident investigation.
- **Prerequisites:** `tuning-rate-and-attitude`, `onboard-state-estimation`, `failsafes`
- **Practice:** new problem idea: `saturation-episodes` (time intervals where any motor output is at its limit, merged across motors)
- **Labs:** `sim-flight-log-replay`: the learner opens recorded flight logs with hidden problems (a bad tune, a loose motor, a magnetometer disturbance, a sagging battery), replays them beside the 3-D vehicle and diagnoses each.
- **Notation:** none new
- **Length:** 30 min

#### 7.4 `capstone-tune-and-fly` — Capstone: tune, test and fly a mission
- **Objective:** Take a new airframe from uncalibrated to a validated autonomous inspection mission: calibrate, tune, test failsafes, plan within the rules, fly in simulation and analyse the log.
- **Concepts:** the full workflow; documented calibration and tune; failsafe tests; mission plan and rule check; flight in varied seeded weather; log-based acceptance; a short flight report.
- **Prerequisites:** `flight-log-analysis`, `safe-testing-practice`, `hardware-in-the-loop`, `disturbance-and-wind-rejection`, `sensors-and-calibration/six-position-calibration`
- **Practice:** none (capstone)
- **Labs:** `sim-capstone-mission`: an uncalibrated quadrotor and a bridge-inspection task; the learner must pass hidden acceptance tests for calibration, tracking, gust rejection and failsafe behaviour before the mission counts.
- **Notation:** none new
- **Length:** 90 min

<!-- prettier-ignore-end -->
