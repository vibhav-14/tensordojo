import type { Faults, Vec3 } from "./faults";
import type { Integrator } from "./integrators";
import type { Rng } from "./prng";

/** Named numbers a sim exposes, for the scene, the plots and the readout. NaN means "no value". */
export type Channels<K extends string = string> = Record<K, number>;

/** What the loop tells a model about the step it is about to take. */
export interface StepContext {
  /** Simulated time at the start of the step, in seconds. */
  t: number;
  /** The disturbance force over this step (N, world frame): the steady one plus any gust. */
  force: Vec3;
}

/**
 * A pure simulation model: no DOM, no three.js, so it runs in a worker and in unit tests alike.
 * `step` advances it by exactly `dt` seconds; every random draw comes from `rng`.
 */
export interface SimModel<I, K extends string = string> {
  step(dt: number, inputs: I, rng: Rng, context: StepContext): void;
  /** The state now, with anything that follows directly from the inputs, such as a setpoint. */
  channels(inputs: I): Channels<K>;
}

/** What the learner may change while any sim plays: the fault hooks and the integrator. */
export interface BaseInputs {
  faults: Faults;
  integrator: Integrator;
}

/** A sim the runtime can load: its fixed step, defaults and a factory for fresh models. */
export interface SimDefinition<I extends BaseInputs, K extends string = string> {
  /** Fixed physics step in seconds. */
  dt: number;
  /** Physics steps per sample sent to the page; also how far the Step button moves. */
  sampleEvery: number;
  inputs: I;
  create(): SimModel<I, K>;
}
