import type { ComponentType, LazyExoticComponent, Ref } from "react";
import type { SimClient } from "../engine/client";
import type { Gust, Vec3 } from "../engine/faults";
import type { BaseInputs, Channels, SimDefinition } from "../engine/model";
import type { SimKey } from "../sims";
import type { CameraApi, CameraView } from "../stage/stage";
import type { PlotSpec } from "./line-plot";

export interface SceneProps<I extends BaseInputs, K extends string> {
  client: SimClient<I, K>;
  inputs: I;
  view: CameraView;
  cameraRef: Ref<CameraApi>;
  onContextLost: () => void;
  /** Call when a drag in the scene ends, so the result is announced. */
  onAction: () => void;
}

export interface ControlsProps<I> {
  inputs: I;
  setInputs: (patch: Partial<I>) => void;
  /** Call after a discrete change (a button, a radio), not on every slider step. */
  onAction: () => void;
}

export interface Range {
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
}

/** Which faults a sim offers, in its own units. */
export interface FaultUi {
  /** What the sensor faults act on, for example "Joint encoders". */
  sensor: string;
  bias: Range;
  noise: Range;
  delay: Range;
  /** The steady force slider moves along this unit vector. */
  force: Range & { label: string; direction: Vec3 };
  gust: Gust & { label: string };
}

/** Everything that makes one sim's page different from another's. */
export interface SimUi<I extends BaseInputs, K extends string> {
  key: SimKey;
  definition: SimDefinition<I, K>;
  /** The 3-D scene, and with it three.js, in a chunk of its own. */
  Scene: LazyExoticComponent<ComponentType<SceneProps<I, K>>>;
  /** Names the scene for a screen reader. */
  sceneLabel: string;
  /** What is in the scene and what its colours mean. */
  sceneText: string;
  views: Record<CameraView, string>;
  Controls: ComponentType<ControlsProps<I>>;
  faults: FaultUi;
  plots: readonly PlotSpec<K>[];
  readouts: readonly { label: string; value: (channels: Channels<K>, inputs: I) => string }[];
  /** The current state in a sentence or two, spoken after discrete actions. */
  describe: (channels: Channels<K>, inputs: I) => string;
}
