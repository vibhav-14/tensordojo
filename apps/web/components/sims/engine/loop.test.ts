import { describe, expect, it } from "vitest";
import { NO_FAULTS } from "./faults";
import { SimHost } from "./host";
import { SimLoop } from "./loop";
import type { BaseInputs, SimDefinition } from "./model";
import type { SimFrame } from "./protocol";

interface Inputs extends BaseInputs {
  push: number;
}

/** A counter with noise: enough to see steps, inputs, forces and the random stream. */
const noisyCounter: SimDefinition<Inputs, "x"> = {
  dt: 0.01,
  sampleEvery: 1,
  inputs: { push: 1, faults: NO_FAULTS, integrator: "rk4" },
  create() {
    let x = 0;
    return {
      step(dt, inputs, rng, { force }) {
        x += (inputs.push + force[0]) * dt + rng.normal();
      },
      channels: () => ({ x }),
    };
  },
};
const everyTenth = { ...noisyCounter, sampleEvery: 10 };

describe("SimLoop", () => {
  // Catches: frame timing leaking into the physics, so a slow laptop and a fast one disagree.
  it("gives the same trajectory however wall time is sliced into frames", () => {
    const sliced = (frames: number[]) => {
      const loop = new SimLoop(noisyCounter, 5);
      return frames.flatMap((wall) => loop.advance(wall, 1));
    };
    const even = sliced(Array(60).fill(1 / 60));
    const ragged = sliced([0.003, 0.2, 0.05, 0.2, 0.1, 0.2, 0.247]);
    expect(even.length).toBe(100);
    expect(ragged).toEqual(even);
  });

  // Catches: a speed setting that changes the step size instead of the step count.
  it.each([
    [0.25, 25],
    [1, 100],
    [4, 400],
  ] as const)("at %fx speed runs %i fixed steps per wall second", (speed, steps) => {
    const loop = new SimLoop(noisyCounter, 1);
    for (let i = 0; i < 10; i++) loop.advance(0.1, speed);
    expect(loop.steps).toBe(steps);
    expect(loop.time).toBeCloseTo(steps * 0.01, 10);
  });

  // Catches: a background tab coming back and freezing the page with thousands of catch-up steps.
  it("caps how much one stalled frame catches up", () => {
    const loop = new SimLoop(noisyCounter, 1);
    loop.advance(30, 1);
    expect(loop.steps).toBe(25);
  });

  // Catches: reset keeping the old random stream, so "same seed" stops meaning "same run".
  it("reset restarts the same run, and a new seed starts a different one", () => {
    const loop = new SimLoop(noisyCounter, 2);
    const first = loop.advance(0.2, 1);
    loop.reset();
    expect(loop.advance(0.2, 1)).toEqual(first);
    loop.reset(3);
    expect(loop.advance(0.2, 1)).not.toEqual(first);
  });

  // Catches: the Step button showing states a playing run never shows, or getting out of phase
  // with it after a pause between samples.
  it("single steps land on the samples a playing run gives", () => {
    const played = new SimLoop(everyTenth, 4).advance(0.25, 1);
    const stepped = new SimLoop(everyTenth, 4);
    stepped.advance(0.03, 1);
    expect([stepped.stepToSample(), stepped.stepToSample()]).toEqual(played);
  });

  // Catches: a gust that never ends, or one that comes back after a reset.
  it("adds a gust to the steady force for its duration only", () => {
    const loop = new SimLoop(noisyCounter, 1);
    loop.setInputs({ faults: { ...NO_FAULTS, disturbance: [1, 0, 0] } });
    loop.startGust({ force: [4, 0, 0], duration: 0.2 });
    const forces = loop.advance(0.25, 4).map((sample) => sample.force[0]);
    expect(Math.max(...forces)).toBeCloseTo(5, 10);
    expect(forces.at(-1)).toBe(1);
    loop.startGust({ force: [4, 0, 0], duration: 10 });
    loop.reset();
    loop.advance(0.1, 1);
    expect(loop.sample().force[0]).toBe(1);
  });
});

describe("SimHost", () => {
  const start = () => {
    let clock = 0;
    const frames: SimFrame<"x">[] = [];
    const host = new SimHost(
      noisyCounter,
      7,
      (frame) => frames.push(frame),
      () => clock,
    );
    const wait = (ms: number) => {
      clock += ms;
      host.tick();
    };
    return { host, frames, wait, last: () => frames.at(-1)! };
  };

  // Catches: a sim that runs before Play, which would auto-play for people who asked for less
  // motion; or time that passed while paused being simulated on resume.
  it("starts paused, and time only passes while playing", () => {
    const { host, wait, last } = start();
    wait(500);
    expect(last()).toMatchObject({ playing: false, samples: [{ t: 0 }] });
    host.handle({ type: "play" });
    wait(100);
    expect(last().samples.at(-1)!.t).toBeCloseTo(0.1, 10);
    host.handle({ type: "pause" });
    wait(10_000);
    host.handle({ type: "play" });
    wait(100);
    expect(last().samples.at(-1)!.t).toBeCloseTo(0.2, 10);
  });

  // Catches: Step leaving the sim running, or doing nothing while paused.
  it("step moves one sample and stays paused", () => {
    const { host, wait, last } = start();
    host.handle({ type: "play" });
    host.handle({ type: "step" });
    expect(last()).toMatchObject({ playing: false, samples: [{ step: 1 }] });
    wait(500);
    expect(last()).toMatchObject({ playing: false, samples: [{ step: 1 }] });
  });

  // Catches: the page mixing two runs in one plot because it cannot tell them apart.
  it("numbers runs, keeps the speed and inputs over a reset, and takes a new seed", () => {
    const { host, wait, last } = start();
    host.handle({ type: "speed", speed: 4 });
    host.handle({ type: "play" });
    wait(100);
    const { run } = last();
    host.handle({ type: "reset", seed: 8 });
    expect(last()).toMatchObject({
      run: run + 1,
      playing: true,
      speed: 4,
      seed: 8,
      samples: [{ t: 0 }],
    });
  });
});
