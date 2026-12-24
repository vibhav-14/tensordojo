import type { Faults } from "./faults";
import type { Rng } from "./prng";

/** Named numbers a sim exposes each step, for plots and the readout. NaN means "no value". */
export type Channels = Record<string, number>;

/**
 * A pure simulation model: no DOM, no three.js, so it runs in a worker and in unit tests alike.
 * `step` advances `state` by exactly `dt` seconds; every random draw comes from `rng`.
 */
export interface SimModel<S, P, I> {
  readonly state: S;
  readonly params: P;
  step(dt: number, inputs: I, rng: Rng): void;
  channels(): Channels;
}

/** Everything the learner may change while a run plays. Every sim takes the fault hooks. */
export interface BaseInputs {
  faults: Faults;
}

/** A sim the runtime can load: its fixed step, defaults and a factory for fresh models. */
export interface SimDefinition<S, P, I extends BaseInputs> {
  /** Fixed physics step in seconds. */
  dt: number;
  params: P;
  inputs: I;
  create(params: P): SimModel<S, P, I>;
}
