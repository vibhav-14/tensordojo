import { createSensor, NO_FAULTS } from "../engine/faults";
import { integrate } from "../engine/integrators";
import type { BaseInputs, SimDefinition, SimModel } from "../engine/model";

/** A Gaussian belief about the cart: mean position and velocity, and their covariance. */
export interface Estimate {
  p: number;
  v: number;
  /** Var(p), m^2. */
  ppp: number;
  /** Cov(p, v), m^2/s. */
  ppv: number;
  /** Var(v), m^2/s^2. */
  pvv: number;
}

/** What the filter believes about the noise. It is matched when these equal the CART values. */
export interface KalmanInputs extends BaseInputs {
  /** Velocity random walk the filter assumes, (m/s) per root second; sets Q. */
  processNoise: number;
  /** Measurement standard deviation the filter assumes, metres; R is its square. */
  measurementNoise: number;
}

/** The real cart, which the learner cannot change and the filter does not see. */
export const CART = {
  mass: 1,
  /** True velocity random walk, (m/s) per root second. */
  processNoise: 0.3,
  /** True standard deviation of the position sensor, metres. */
  measurementNoise: 0.5,
} as const;

/**
 * Predict over `dt` with a known acceleration `u`: x <- F x + G u and P <- F P F^T + Q, with
 * F = [[1, dt], [0, 1]], G = [dt^2 / 2, dt]. The unknown acceleration is white and held over the
 * step, so its variance is q^2 / dt and Q = (q^2 / dt) G G^T.
 */
export function predict(e: Estimate, u: number, dt: number, q: number): Estimate {
  const gp = (dt * dt) / 2;
  const variance = (q * q) / dt;
  return {
    p: e.p + e.v * dt + gp * u,
    v: e.v + dt * u,
    ppp: e.ppp + 2 * dt * e.ppv + dt * dt * e.pvv + variance * gp * gp,
    ppv: e.ppv + dt * e.pvv + variance * gp * dt,
    pvv: e.pvv + variance * dt * dt,
  };
}

/**
 * Update with a position measurement z, H = [1, 0]: S = P_pp + r^2, K = P H^T / S,
 * x <- x + K (z - p), P <- (I - K H) P.
 */
export function update(e: Estimate, z: number, r: number): Estimate & { gain: number } {
  const s = e.ppp + r * r;
  const [kp, kv] = [e.ppp / s, e.ppv / s];
  const innovation = z - e.p;
  return {
    p: e.p + kp * innovation,
    v: e.v + kv * innovation,
    ppp: (1 - kp) * e.ppp,
    ppv: (1 - kp) * e.ppv,
    pvv: e.pvv - kv * e.ppv,
    gain: kp,
  };
}

const DT = 1 / 100;
/** The position sensor reads at 10 Hz, once every ten physics steps. */
const STEPS_PER_READING = 10;

/** The cart is told to follow p = 2.5 sin(2 pi t / 12), back and forth along the rail. */
const PATH = { amplitude: 2.5, omega: (2 * Math.PI) / 12 } as const;

function path(t: number) {
  const { amplitude, omega } = PATH;
  return {
    p: amplitude * Math.sin(omega * t),
    v: amplitude * omega * Math.cos(omega * t),
    a: -amplitude * omega * omega * Math.sin(omega * t),
  };
}

/** The filter starts a metre off and unsure, so the first seconds show it converge. */
const FIRST_GUESS: Estimate = { p: 1, v: 0, ppp: 1, ppv: 0, pvv: 1 };

/** Position and velocity gains of the cart's own controller, critically damped at 1 rad/s. */
const FOLLOW = { kp: 1, kv: 2 } as const;

export type KalmanChannel =
  | "position"
  | "velocity"
  | "estimate"
  | "velocityEstimate"
  /** Posterior standard deviation of the position, metres. */
  | "sigma"
  | "ppp"
  | "ppv"
  | "pvv"
  /** The reading that arrived at this sample, or NaN. */
  | "measurement"
  /** Estimate minus truth, metres. */
  | "error"
  /** Always 0: the centre of the band around the error. */
  | "zero"
  /** Position gain of the last update: 0 trusts the prediction, 1 the sensor. */
  | "gain"
  /** Share of the run so far with the truth inside the 2 sigma band. */
  | "inBand";

export function createCart(): SimModel<KalmanInputs, KalmanChannel> {
  const sensor = createSensor(DT * STEPS_PER_READING, CART.measurementNoise);
  let truth = { p: 0, v: path(0).v };
  let estimate = FIRST_GUESS;
  let gain = Number.NaN;
  let measurement = Number.NaN;
  let steps = 0;
  let stepsInBand = 0;
  return {
    step(dt, inputs, rng, { t, force }) {
      // The cart steers by its estimate, so the filter knows the command u exactly. What it does
      // not know is the random acceleration and any push.
      const goal = path(t);
      const u = goal.a + FOLLOW.kp * (goal.p - estimate.p) + FOLLOW.kv * (goal.v - estimate.v);
      const kick = (CART.processNoise / Math.sqrt(dt)) * rng.normal();
      const a = u + kick + force[0] / CART.mass;
      const [p, v] = integrate(
        inputs.integrator,
        ([, speed]) => [speed!, a],
        [truth.p, truth.v],
        dt,
        1,
      );
      truth = { p: p!, v: v! };

      estimate = predict(estimate, u, dt, inputs.processNoise);
      steps += 1;
      measurement = Number.NaN;
      if (steps % STEPS_PER_READING === 0) {
        const reading = sensor.read(truth.p, inputs.faults.sensor, rng);
        if (reading !== null) {
          measurement = reading;
          ({ gain, ...estimate } = update(estimate, reading, inputs.measurementNoise));
        }
      }
      if (Math.abs(estimate.p - truth.p) <= 2 * Math.sqrt(estimate.ppp)) stepsInBand += 1;
    },
    channels: () => ({
      position: truth.p,
      velocity: truth.v,
      estimate: estimate.p,
      velocityEstimate: estimate.v,
      sigma: Math.sqrt(estimate.ppp),
      ppp: estimate.ppp,
      ppv: estimate.ppv,
      pvv: estimate.pvv,
      measurement,
      error: estimate.p - truth.p,
      zero: 0,
      gain,
      inBand: steps === 0 ? Number.NaN : stepsInBand / steps,
    }),
  };
}

export const kalmanDefinition: SimDefinition<KalmanInputs, KalmanChannel> = {
  dt: DT,
  // Divides STEPS_PER_READING, so every reading lands on a sample and shows in the plot.
  sampleEvery: 2,
  inputs: {
    processNoise: CART.processNoise,
    measurementNoise: CART.measurementNoise,
    integrator: "rk4",
    faults: NO_FAULTS,
  },
  create: createCart,
};
