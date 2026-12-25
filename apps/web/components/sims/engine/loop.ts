import { gustForce, type Gust, type Vec3 } from "./faults";
import type { BaseInputs, Channels, SimDefinition, SimModel } from "./model";
import { createRng, type Rng } from "./prng";

export interface Sample<K extends string = string> {
  step: number;
  /** Simulated seconds since the start of the run. */
  t: number;
  channels: Channels<K>;
  /** The disturbance force acting at this moment (N, world frame). */
  force: Vec3;
}

/** The speeds the transport offers: slow motion, real time and fast forward. */
export const SPEEDS = [0.25, 1, 4] as const;
export type Speed = (typeof SPEEDS)[number];

/** Wall time one advance may catch up on, so a stalled tab does not trigger a burst of steps. */
const MAX_CATCH_UP_SECONDS = 0.25;
/** Float slack, in steps, so wall times that add up to a whole step do run it. */
const STEP_SLACK = 1e-6;

/**
 * The fixed-step loop. Simulated time only ever moves in whole steps of `definition.dt`, so the
 * trajectory depends on the seed and on which step each input change lands before, never on how
 * wall time was sliced into frames.
 */
export class SimLoop<I extends BaseInputs, K extends string> {
  inputs: I;
  steps = 0;
  private model!: SimModel<I, K>;
  private rng!: Rng;
  private gust: { gust: Gust; start: number } | null = null;
  /** Whole and part steps of wall time not yet simulated. */
  private owed = 0;

  constructor(
    readonly definition: SimDefinition<I, K>,
    public seed: number,
  ) {
    this.inputs = definition.inputs;
    this.reset(seed);
  }

  get time(): number {
    return this.steps * this.definition.dt;
  }

  /** Starts over from step 0. The current inputs carry over; a gust in progress does not. */
  reset(seed = this.seed): void {
    this.seed = seed;
    this.rng = createRng(seed);
    this.model = this.definition.create();
    this.steps = 0;
    this.owed = 0;
    this.gust = null;
  }

  setInputs(patch: Partial<I>): void {
    this.inputs = { ...this.inputs, ...patch };
  }

  /** Starts a gust now, replacing one still blowing. */
  startGust(gust: Gust): void {
    this.gust = { gust, start: this.time };
  }

  /** Exactly one fixed step. */
  step(): void {
    const context = { t: this.time, force: this.force() };
    this.model.step(this.definition.dt, this.inputs, this.rng, context);
    this.steps += 1;
  }

  /** The run's current state. */
  sample(): Sample<K> {
    return {
      step: this.steps,
      t: this.time,
      channels: this.model.channels(this.inputs),
      force: this.force(),
    };
  }

  /** Steps to the next sample, so single steps land on the same samples a playing run gives. */
  stepToSample(): Sample<K> {
    do this.step();
    while (this.steps % this.definition.sampleEvery !== 0);
    return this.sample();
  }

  /**
   * Runs as many whole steps as `wallSeconds` at `speed` covers and returns the samples passed on
   * the way; the remainder carries over.
   */
  advance(wallSeconds: number, speed: Speed): Sample<K>[] {
    const { dt, sampleEvery } = this.definition;
    this.owed += (Math.min(Math.max(0, wallSeconds), MAX_CATCH_UP_SECONDS) * speed) / dt;
    const samples: Sample<K>[] = [];
    for (; this.owed + STEP_SLACK >= 1; this.owed -= 1) {
      this.step();
      if (this.steps % sampleEvery === 0) samples.push(this.sample());
    }
    return samples;
  }

  private force(): Vec3 {
    const [x, y, z] = this.inputs.faults.disturbance;
    if (!this.gust) return [x, y, z];
    const gust = gustForce(this.gust.gust, this.time - this.gust.start);
    return [x + gust[0], y + gust[1], z + gust[2]];
  }
}
