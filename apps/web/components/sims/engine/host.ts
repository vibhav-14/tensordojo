import { SimLoop, type Sample, type Speed } from "./loop";
import type { BaseInputs, SimDefinition } from "./model";
import type { SimCommand, SimFrame } from "./protocol";

/**
 * The worker's side of the protocol, free of worker globals: it takes commands, runs the loop on
 * `tick`, and posts a frame after everything that changes what the page should show.
 */
export class SimHost<I extends BaseInputs, K extends string> {
  private readonly loop: SimLoop<I, K>;
  private run = 0;
  private playing = false;
  private speed: Speed = 1;
  private lastTick = 0;

  constructor(
    definition: SimDefinition<I, K>,
    seed: number,
    private readonly post: (frame: SimFrame<K>) => void,
    /** Wall clock in milliseconds. */
    private readonly now: () => number,
  ) {
    this.loop = new SimLoop(definition, seed);
    this.postFrame([this.loop.sample()]);
  }

  handle(command: Exclude<SimCommand<I>, { type: "init" }>): void {
    switch (command.type) {
      case "play":
        this.playing = true;
        this.lastTick = this.now();
        return this.postFrame([]);
      case "pause":
        this.playing = false;
        return this.postFrame([]);
      case "step":
        this.playing = false;
        return this.postFrame([this.loop.stepToSample()]);
      case "speed":
        this.speed = command.speed;
        return this.postFrame([]);
      case "reset":
        this.loop.reset(command.seed);
        this.run += 1;
        return this.postFrame([this.loop.sample()]);
      case "inputs":
        this.loop.setInputs(command.patch);
        // A playing sim shows the change with its next sample; a paused one has none coming.
        if (!this.playing) this.postFrame([this.loop.sample()]);
        return;
      case "gust":
        return this.loop.startGust(command.gust);
    }
  }

  /** Catches the simulation up with the wall clock. Call it on a steady timer. */
  tick(): void {
    if (!this.playing) return;
    const now = this.now();
    const samples = this.loop.advance((now - this.lastTick) / 1000, this.speed);
    this.lastTick = now;
    if (samples.length > 0) this.postFrame(samples);
  }

  private postFrame(samples: Sample<K>[]): void {
    const { run, playing, speed } = this;
    this.post({ run, playing, speed, seed: this.loop.seed, samples });
  }
}
