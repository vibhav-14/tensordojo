import { describe, expect, it } from "vitest";
import { NO_FAULTS } from "./faults";
import { SimLoop } from "./loop";
import type { BaseInputs, SimDefinition } from "./model";

interface Inputs extends BaseInputs {
  push: number;
}

/** A counter with noise: enough to see steps, inputs and the random stream. */
const noisyCounter: SimDefinition<{ x: number }, null, Inputs> = {
  dt: 0.01,
  params: null,
  inputs: { push: 1, faults: NO_FAULTS },
  create() {
    const state = { x: 0 };
    return {
      state,
      params: null,
      step(dt, inputs, rng) {
        state.x += inputs.push * dt + rng.normal();
      },
      channels: () => ({ x: state.x }),
    };
  },
};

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
    let samples = 0;
    for (let i = 0; i < 10; i++) samples += loop.advance(0.1, speed).length;
    expect(samples).toBe(steps);
    expect(loop.time).toBeCloseTo(steps * 0.01, 10);
  });

  // Catches: a background tab coming back and freezing the page with thousands of catch-up steps.
  it("caps how much one stalled frame catches up", () => {
    const loop = new SimLoop(noisyCounter, 1);
    expect(loop.advance(30, 1).length).toBe(25);
  });

  // Catches: reset keeping the old random stream, so "same seed" stops meaning "same run".
  it("reset restarts the same run, and a new seed starts a different one", () => {
    const loop = new SimLoop(noisyCounter, 2);
    const first = Array.from({ length: 20 }, () => loop.step());
    loop.reset();
    expect(Array.from({ length: 20 }, () => loop.step())).toEqual(first);
    loop.reset(3);
    expect(loop.step()).not.toEqual(first[0]);
  });
});
