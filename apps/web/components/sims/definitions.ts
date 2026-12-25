import type { BaseInputs, SimDefinition } from "./engine/model";
import { kalmanDefinition } from "./kalman-1d/model";
import { quadrotorDefinition } from "./quadrotor-attitude/model";
import type { SimKey } from "./sims";
import { armDefinition } from "./two-link-arm/model";

/** The physics behind every sim, by key. Only the worker needs all of them at once. */
export const SIM_DEFINITIONS = {
  "two-link-arm": armDefinition,
  "kalman-1d": kalmanDefinition,
  "quadrotor-attitude": quadrotorDefinition,
} satisfies Record<SimKey, unknown>;

/** The definition for a key that came over the wire, with its input type erased. */
export function getDefinition(key: string): SimDefinition<BaseInputs> {
  if (!Object.hasOwn(SIM_DEFINITIONS, key)) throw new Error(`Unknown simulation "${key}"`);
  return SIM_DEFINITIONS[key as SimKey] as unknown as SimDefinition<BaseInputs>;
}
