import type { BaseInputs, Channels, SimDefinition, SimModel } from "./model";
import { createRng, type Rng } from "./prng";

export interface Sample {
  step: number;
  t: number;
  channels: Channels;
}

/** An input change and the step it applies before. Replaying the log replays the run. */
export interface InputChange<I> {
  step: number;
  patch: Partial<I>;
}

/** The speeds the transport offers: slow motion, real time and fast forward. */
export const SPEEDS = [0.25, 1, 4] as const;
export type Speed = (typeof SPEEDS)[number];

/** Wall time one advance may catch up on, so a stalled tab does not trigger a burst of steps. */
const MAX_CATCH_UP_SECONDS = 0.25;

/**
 * The fixed-step loop. Simulated time only ever moves in whole steps of `definition.dt`, so the
 * trajectory depends on the seed and the input log, never on how wall time was sliced into frames.
 */
export class SimLoop<S, P, I extends BaseInputs> {
  model!: SimModel<S, P, I>;
  inputs!: I;
  steps = 0;
  log: InputChange<I>[] = [];
  private rng!: Rng;
  private carry = 0;

  constructor(
    readonly definition: SimDefinition<S, P, I>,
    private seed: number,
    inputs: I = definition.inputs,
  ) {
    this.reset(seed, inputs);
  }

  get time(): number {
    return this.steps * this.definition.dt;
  }

  /** Starts over from step 0. The current inputs carry over unless new ones are given. */
  reset(seed = this.seed, inputs: I = this.inputs): void {
    this.seed = seed;
    this.rng = createRng(seed);
    this.model = this.definition.create(this.definition.params);
    this.steps = 0;
    this.carry = 0;
    this.inputs = inputs;
    this.log = [{ step: 0, patch: { ...inputs } }];
  }

  /** Changes inputs from the next step on, and records the change. */
  setInputs(patch: Partial<I>): void {
    this.inputs = { ...this.inputs, ...patch };
    this.log.push({ step: this.steps, patch });
  }

  /** Exactly one fixed step. */
  step(): Sample {
    this.model.step(this.definition.dt, this.inputs, this.rng);
    this.steps += 1;
    return { step: this.steps, t: this.time, channels: this.model.channels() };
  }

  /** Runs as many whole steps as `wallSeconds` at `speed` covers; the remainder carries over. */
  advance(wallSeconds: number, speed: Speed): Sample[] {
    const { dt } = this.definition;
    this.carry += Math.min(Math.max(0, wallSeconds), MAX_CATCH_UP_SECONDS) * speed;
    const samples: Sample[] = [];
    // A small epsilon so 4 x 0.25 s of float time still counts as the whole steps it is.
    while (this.carry + 1e-9 >= dt) {
      this.carry -= dt;
      samples.push(this.step());
    }
    return samples;
  }
}

/** Plays a recorded input log from a fresh model and returns every sample, for replay checks. */
export function replay<S, P, I extends BaseInputs>(
  definition: SimDefinition<S, P, I>,
  seed: number,
  log: readonly InputChange<I>[],
  steps: number,
): Sample[] {
  const loop = new SimLoop(definition, seed, { ...definition.inputs, ...log[0]?.patch });
  const samples: Sample[] = [];
  let next = 1;
  for (let i = 0; i < steps; i++) {
    while (next < log.length && log[next].step === i) loop.setInputs(log[next++].patch);
    samples.push(loop.step());
  }
  return samples;
}
