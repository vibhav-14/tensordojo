import type { Gust } from "./faults";
import type { Sample, Speed } from "./loop";
import type { BaseInputs, SimDefinition } from "./model";
import type { SimFrame, SimPort } from "./protocol";

/** What React renders. It changes on every discrete action, and a few times a second in play. */
export interface SimSnapshot<I, K extends string> {
  playing: boolean;
  speed: Speed;
  seed: number;
  inputs: I;
  /** The state to show in the readout; null until the worker's first frame. */
  sample: Sample<K> | null;
  /** True once the sim itself has crashed; only `dispose` is left to do. */
  failed: boolean;
}

/** How often the readout refreshes while playing: fast enough to follow, slow enough to read. */
const READOUT_MS = 200;

/** Seconds of samples kept for the plots and the trails. */
export const HISTORY_SECONDS = 10;

/**
 * The page's side of the protocol. Scenes and plots read `history` and `latest` on every frame
 * without going through React; React reads the throttled `snapshot`.
 */
export class SimClient<I extends BaseInputs, K extends string> {
  /** Samples of the current run from the last HISTORY_SECONDS, oldest first. */
  history: Sample<K>[] = [];
  private snapshot: SimSnapshot<I, K>;
  private run = 0;
  private snapshotAt = 0;
  private readonly snapshotListeners = new Set<() => void>();
  private readonly frameListeners = new Set<() => void>();

  constructor(
    readonly definition: SimDefinition<I, K>,
    private readonly port: SimPort<I, K>,
    seed: number,
  ) {
    const { inputs } = definition;
    this.snapshot = { playing: false, speed: 1, seed, inputs, sample: null, failed: false };
    port.listen(
      (frame) => this.receive(frame),
      () => this.publish({ failed: true, playing: false }),
    );
  }

  get latest(): Sample<K> | null {
    return this.history.at(-1) ?? null;
  }

  readonly getSnapshot = () => this.snapshot;

  /** For useSyncExternalStore. */
  readonly subscribe = (listener: () => void) => {
    this.snapshotListeners.add(listener);
    return () => void this.snapshotListeners.delete(listener);
  };

  /** Calls back after every frame, up to 60 times a second. */
  readonly onFrame = (listener: () => void) => {
    this.frameListeners.add(listener);
    return () => void this.frameListeners.delete(listener);
  };

  play = () => this.port.send({ type: "play" });
  pause = () => this.port.send({ type: "pause" });
  step = () => this.port.send({ type: "step" });
  setSpeed = (speed: Speed) => this.port.send({ type: "speed", speed });
  reset = (seed?: number) => this.port.send({ type: "reset", seed });
  startGust = (gust: Gust) => this.port.send({ type: "gust", gust });

  setInputs = (patch: Partial<I>) => {
    this.port.send({ type: "inputs", patch });
    this.publish({ inputs: { ...this.snapshot.inputs, ...patch } });
  };

  dispose(): void {
    this.port.close();
    this.snapshotListeners.clear();
    this.frameListeners.clear();
  }

  private receive({ run, playing, speed, seed, samples }: SimFrame<K>): void {
    if (run !== this.run) this.history = [];
    this.run = run;
    // An input change while paused sends the current step again, with its new setpoints.
    if (samples.length > 0 && samples[0]!.step === this.latest?.step) this.history.pop();
    this.history.push(...samples);
    const oldest = (this.latest?.t ?? 0) - HISTORY_SECONDS;
    const keep = this.history.findIndex((sample) => sample.t >= oldest);
    if (keep > 0) this.history.splice(0, keep);

    const routine = playing && this.snapshot.playing && samples.length > 0;
    if (!routine || performance.now() - this.snapshotAt >= READOUT_MS) {
      this.snapshotAt = performance.now();
      this.publish({ playing, speed, seed, sample: this.latest });
    }
    for (const listener of this.frameListeners) listener();
  }

  private publish(change: Partial<SimSnapshot<I, K>>): void {
    this.snapshot = { ...this.snapshot, ...change };
    for (const listener of this.snapshotListeners) listener();
  }
}
