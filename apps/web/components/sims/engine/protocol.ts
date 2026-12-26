import type { Gust } from "./faults";
import type { Sample, Speed } from "./loop";

/** Page to worker. The first message names the sim; everything after drives it. */
export type SimCommand<I = unknown> =
  | { type: "init"; key: string; seed: number }
  | { type: "play" }
  | { type: "pause" }
  /** One sample forward, then stay paused. */
  | { type: "step" }
  | { type: "speed"; speed: Speed }
  /** Back to time zero, with the same seed unless a new one is given. */
  | { type: "reset"; seed?: number }
  | { type: "inputs"; patch: Partial<I> }
  | { type: "gust"; gust: Gust };

/** Worker to page: the transport's state and the samples since the last frame, oldest first. */
export interface SimFrame<K extends string = string> {
  /** Goes up by one on every reset, so the page knows to drop the old run's samples. */
  run: number;
  playing: boolean;
  speed: Speed;
  seed: number;
  samples: Sample<K>[];
}

/** The page's end of a running sim. The real one is a worker; tests use one in-process. */
export interface SimPort<I = unknown, K extends string = string> {
  send(command: SimCommand<I>): void;
  /** Sets the one listener for frames, and the one for a crash of the sim itself. */
  listen(onFrame: (frame: SimFrame<K>) => void, onError: () => void): void;
  close(): void;
}
