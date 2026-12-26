# Simulations

Live robotics simulations at `/sims/<key>`: a 3-D scene with rolling plots, a readout, tunable
controllers and fault injection. This file covers the runtime, the physics and how to add a sim.

## How it runs

```
page (React)                              worker
SimRunner ── SimClient ── SimPort ──────▶ SimHost ── SimLoop ── model.step(dt, inputs, rng, …)
   │            │ ◀───── SimFrame ───────    60 ticks a second, whole steps of dt
   │            ├─ history, latest ─▶ Stage (three.js) and LinePlot, once per drawn frame
   └─ snapshot (at most 5 times a second) ─▶ readout and controls
```

- `engine/` is the runtime. It has no DOM or three.js outside `connect.ts` and `sim.worker.ts`.
- `stage/` is the shared 3-D scene: cameras, lights, ground, and overlays for frames, vectors,
  trajectories and covariance ellipsoids.
- `runner/` is the page around it: playback, plots, readout, faults.
- Each sim is a folder with `model.ts` (pure physics), `scene.tsx` (its 3-D objects) and
  `index.tsx` (its controls, plots and text).

**Determinism.** Time moves only in whole steps of a fixed `dt`, and every random draw comes from
one seeded generator (mulberry32 with Box-Muller normals). The same seed, and the same input
changes at the same steps, give the same run, whatever the frame rate. Sensors draw the same
random numbers with or without faults, so switching a fault on does not reshuffle the noise.

**Integrators.** Classic Runge-Kutta 4 by default, or semi-implicit Euler (velocities first, then
positions with the new velocities). Controls and noise are held constant over a step.

**Motion and power.** A sim starts by itself unless `prefers-reduced-motion` is set, and pauses
while its tab is hidden. The scene draws only when a sample arrives or the camera moves. If frames
stay slower than 25 a second, the stage lowers its resolution and then drops shadows.

**three.js** loads only with a scene, and only if the browser has WebGL 2. Without it the page
says so, and the plots, readout and controls work as usual.

## Faults

Every sim takes the same hooks (`engine/faults.ts`): a reading is
`truth + bias + noise`, lost with probability `dropout`, and delivered `delay` seconds late. A
controller that gets no reading keeps its last one. A steady force and a gust, a pulse of
`F (1 - cos(2 pi t / T)) / 2`, act on the body.

## Two-link arm

Two uniform rods on a horizontal table, so gravity does no work in the arm's plane.

- Forward kinematics: `x = l1 cos q1 + l2 cos(q1 + q2)`, `y = l1 sin q1 + l2 sin(q1 + q2)`.
- Inverse kinematics: `cos q2 = (x² + y² - l1² - l2²) / (2 l1 l2)`, with `q2 <= 0` for elbow up and
  `q2 >= 0` for elbow down, then `q1 = atan2(y, x) - atan2(l2 sin q2, l1 + l2 cos q2)`. Out of
  reach, `cos q2` is clamped to [-1, 1] and the arm points at the target.
- Dynamics: `M(q) q" + C(q, q') q' + b q' = tau + Jᵀ F`, with `h = m2 l1 (l2/2) sin q2` and
  `C q' = [-h (2 q1' q2' + q2'²), h q1'²]`. `F` pushes on the tip.
- Control: a PID per joint, `tau = Kp e + Ki ∫e - Kd q'`, limited to ±12 N·m. The integral moves
  only within 0.2 rad of the target and below the torque limit, so a long move does not wind it up.
- Encoder faults reach the P and I terms. The D term uses the true joint speed, as from a
  tachometer.

## 1-D Kalman filter

A cart with state `x = [p, v]`, a known command `u` and an unknown random acceleration.

- Truth: `p' = v`, `v' = u + w + F/m`, with `w` white noise that makes the velocity wander by
  `q = 0.3` m/s per √s. The position sensor reads ten times a second with `r = 0.5` m.
- Predict, every step: `x ← F x + G u`, `P ← F P Fᵀ + Q`, with `F = [[1, dt], [0, 1]]`,
  `G = [dt²/2, dt]` and `Q = (q²/dt) G Gᵀ`. Writing Q through `q` keeps its meaning when `dt`
  changes.
- Update, on each reading `z`: `S = P_pp + r²`, `K = [P_pp, P_pv] / S`, `x ← x + K (z - p)`,
  `P ← (I - K H) P`.
- The sliders set the `q` and `r` the filter assumes. The true ones stay fixed, so a mismatch
  shows as a band that is too narrow or too wide.
- The cart steers by the estimate. That leaves the estimation error unchanged, because the filter
  knows `u`, and it means a biased sensor also puts the real cart in the wrong place.
- The filter does not know about sensor faults or pushes. That is the point of them.

## Quadrotor attitude

A rigid body with four rotors in an X, world z up, body x forward and y left.

- Translation: `m v' = R [0, 0, T] - [0, 0, m g] - c v + F`.
- Rotation: `I w' = tau - w × (I w) - d w + r × Rᵀ F`, `q' = ½ q ⊗ [0, w]`, with the quaternion
  normalised after each step. The wind acts 4 cm above the centre of mass, so it also tips the
  body.
- Rotors: thrust `k Ω²`, drag torque 0.016 m times the thrust with a sign per spin direction, and
  a first-order lag of 25 ms behind the command. Hover needs `Ω = √(m g / 4k)`.
- Attitude loop: the rate setpoint is `Kp e + Ki ∫e`, where `e` is twice the vector part of the
  quaternion from the body to the setpoint. It has no D term, because a rate-feedback term there
  does the same as the rate loop's Kp.
- Rate loop: a PID to angular acceleration, `Kp (w_sp - w) + Ki ∫(w_sp - w) - Kd w'`, with `w'`
  low-passed at 10 ms. The integrals stop while any rotor is at its limit.
- Altitude hold is a fixed PD on height with tilt compensation. Nothing holds the horizontal
  position. The test signal is balanced so the drone stays near its start.
- Gyro faults act on the rate loop. The attitude measurement is perfect.
- A lost motor's command is zero. The run ends when the body touches the ground.

Left out: blade flapping, ground effect, rotor gyroscopic torque and battery sag.

## Checks

`*.test.ts` beside each part checks the physics against something independent of the code: energy
and angular momentum in free motion, terminal velocity, hover at equilibrium thrust, static
torques `-Jᵀ F`, and the closed-form steady state of the Kalman filter (Kalata's tracking index).

## Add a sim

1. Write `<key>/model.ts` with a `SimDefinition`, and tests against known physics.
2. Add it to `definitions.ts` (the worker), `sims.ts` (the pages) and `sim-view.tsx` (the loader).
3. Describe the page in `<key>/index.tsx` with a `SimUi`, and draw it in `<key>/scene.tsx` inside a
   `Stage`. Everything draggable also needs a native control.
