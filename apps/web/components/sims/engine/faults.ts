import type { Rng } from "./prng";

export type Vec3 = readonly [number, number, number];

/** What can go wrong with a sensor. All zero means a perfect sensor. */
export interface SensorFaults {
  /** Added to every reading, in the sensor's unit. */
  bias: number;
  /** Extra white noise, standard deviation in the sensor's unit. */
  noise: number;
  /** Chance in [0, 1] that a reading is lost. */
  dropout: number;
  /** Seconds between the moment measured and the moment the reading arrives. */
  delay: number;
}

/** The fault hooks every sim takes. Gusts are separate: the loop starts one at a given step. */
export interface Faults {
  sensor: SensorFaults;
  /** A steady external force, N in the world frame. */
  disturbance: Vec3;
}

export const NO_SENSOR_FAULTS: SensorFaults = { bias: 0, noise: 0, dropout: 0, delay: 0 };
export const NO_FAULTS: Faults = { sensor: NO_SENSOR_FAULTS, disturbance: [0, 0, 0] };

/**
 * A scalar sensor: reading = truth + bias + noise (its own `baseNoise` plus the fault's), lost
 * with probability `dropout`, and delivered `delay` seconds late. It draws the same random
 * numbers on every call whatever the faults are, so switching a fault on mid-run leaves the
 * rest of the noise sequence unchanged.
 */
export function createSensor(dt: number, baseNoise: number) {
  const pending: (number | null)[] = [];
  return {
    read(truth: number, faults: SensorFaults, rng: Rng): number | null {
      const noise = rng.normal() * Math.hypot(baseNoise, faults.noise);
      const lost = rng.next() < faults.dropout;
      pending.push(lost ? null : truth + faults.bias + noise);
      const delaySteps = Math.max(0, Math.round(faults.delay / dt));
      // When the delay shrinks, readings older than it needs are dropped, never delivered.
      while (pending.length > delaySteps + 1) pending.shift();
      return pending.length === delaySteps + 1 ? (pending.shift() ?? null) : null;
    },
  };
}

export type Sensor = ReturnType<typeof createSensor>;

/** A wind gust or a push: a force pulse with a smooth 1 - cos envelope. */
export interface Gust {
  /** Peak force, N in the world frame. */
  force: Vec3;
  /** Seconds from the start of the pulse to its end. */
  duration: number;
}

export function gustForce(gust: Gust, elapsed: number): Vec3 {
  if (elapsed < 0 || elapsed > gust.duration) return [0, 0, 0];
  const envelope = 0.5 * (1 - Math.cos((2 * Math.PI * elapsed) / gust.duration));
  return [gust.force[0] * envelope, gust.force[1] * envelope, gust.force[2] * envelope];
}
