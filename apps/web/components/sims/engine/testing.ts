import { SimLoop, type Sample } from "./loop";
import type { BaseInputs, SimDefinition } from "./model";

/** Input changes by the step they apply before. */
export type Schedule<I> = Record<number, Partial<I>>;

/** Runs a sim for `seconds` from a fresh model, with `inputs` over its defaults. */
export function run<I extends BaseInputs, K extends string>(
  definition: SimDefinition<I, K>,
  seconds: number,
  inputs: Partial<I> = {},
  { seed = 1, schedule = {} as Schedule<I> } = {},
): Sample<K>[] {
  const loop = new SimLoop(definition, seed);
  loop.setInputs(inputs);
  const samples: Sample<K>[] = [];
  const steps = Math.round(seconds / definition.dt);
  for (let i = 0; i < steps; i++) {
    const change = schedule[i];
    if (change) loop.setInputs(change);
    loop.step();
    samples.push(loop.sample());
  }
  return samples;
}

/** The state a run ends in. */
export function finalChannels<I extends BaseInputs, K extends string>(
  ...args: Parameters<typeof run<I, K>>
) {
  return run<I, K>(...args).at(-1)!.channels;
}
