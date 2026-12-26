import { describe, expect, it } from "vitest";
import { NO_FAULTS } from "../engine/faults";
import { finalChannels, run } from "../engine/testing";
import { CART, kalmanDefinition, predict, update, type Estimate } from "./model";

const sensorFault = (patch: Partial<typeof NO_FAULTS.sensor>) => ({
  faults: { ...NO_FAULTS, sensor: { ...NO_FAULTS.sensor, ...patch } },
});

describe("Kalman filter equations", () => {
  // Catches: any wrong term in Q, the predict or the update. With one reading per predict this is
  // the alpha-beta filter, whose steady gains Kalata (1984) gives in closed form from the
  // tracking index L = sigma_a T^2 / r: rho = (4 + L - sqrt(8 L + L^2)) / 4, alpha = 1 - rho^2.
  it.each([
    [0.1, 0.3, 0.5],
    [1, 0.5, 0.2],
    [0.5, 2, 1],
  ])("converges to the closed-form steady state for T = %f, q = %f, r = %f", (dt, q, r) => {
    const settle = (start: Estimate) => {
      let e: Estimate & { gain: number } = { ...start, gain: 0 };
      for (let i = 0; i < 2000; i++) e = update(predict(e, 0, dt, q), 0, r);
      return e;
    };
    const index = ((q / Math.sqrt(dt)) * dt * dt) / r;
    const rho = (4 + index - Math.sqrt(8 * index + index * index)) / 4;
    const alpha = 1 - rho * rho;

    const e = settle({ p: 0, v: 0, ppp: 1, ppv: 0, pvv: 1 });
    expect(e.gain).toBeCloseTo(alpha, 8);
    expect(e.ppp).toBeCloseTo(alpha * r * r, 8);
    // The steady state does not depend on the first guess.
    expect(settle({ p: 0, v: 0, ppp: 50, ppv: 3, pvv: 9 }).ppp).toBeCloseTo(e.ppp, 10);
  });

  // Catches: an update that moves the wrong way or shrinks the wrong variance.
  it("weighs an equally sure prediction and reading half and half", () => {
    const e = update({ p: 0, v: 0, ppp: 1, ppv: 0, pvv: 1 }, 2, 1);
    expect(e).toMatchObject({ p: 1, v: 0, ppp: 0.5, pvv: 1, gain: 0.5 });
  });
});

describe("cart and filter", () => {
  // Catches: a covariance that does not describe the real errors. Matched to the true noise, the
  // truth is inside 2 sigma about 95 % of the time, and the errors have the size sigma says.
  it("is consistent when Q and R match the true noise", () => {
    const samples = run(kalmanDefinition, 600).slice(1000);
    const inside = samples.filter(({ channels: c }) => Math.abs(c.error) <= 2 * c.sigma).length;
    expect(inside / samples.length).toBeGreaterThan(0.92);
    expect(inside / samples.length).toBeLessThan(0.98);
    const ratio = samples.reduce((sum, { channels: c }) => sum + (c.error / c.sigma) ** 2, 0);
    expect(ratio / samples.length).toBeCloseTo(1, 0);
  });

  // Catches: sliders wired to the wrong noise. Trusting the sensor too much must make the filter
  // overconfident, and worse than the matched one.
  it("is overconfident and less accurate when R is set far too small", () => {
    const rms = (measurementNoise: number) => {
      const samples = run(kalmanDefinition, 300, { measurementNoise });
      return Math.sqrt(samples.reduce((s, x) => s + x.channels.error ** 2, 0) / samples.length);
    };
    expect(rms(0.05)).toBeGreaterThan(1.2 * rms(CART.measurementNoise));
    expect(finalChannels(kalmanDefinition, 300, { measurementNoise: 0.05 }).inBand).toBeLessThan(
      0.5,
    );
  });

  // Catches: a bias fault that never reaches the filter, or a filter that claims to see it.
  it("ends up wrong by the sensor bias without growing less sure", () => {
    const samples = run(kalmanDefinition, 300, sensorFault({ bias: 1 })).slice(2000);
    const mean = samples.reduce((sum, s) => sum + s.channels.error, 0) / samples.length;
    expect(mean).toBeCloseTo(1, 1);
    expect(samples.at(-1)!.channels.sigma).toBeCloseTo(
      finalChannels(kalmanDefinition, 300).sigma,
      10,
    );
  });

  // Catches: a push that never reaches the cart. The filter does not know about it, so its
  // estimate must trail behind.
  it("falls behind a steady push it is not told about", () => {
    const meanError = (push: number) => {
      const faults = { ...NO_FAULTS, disturbance: [push, 0, 0] as const };
      const samples = run(kalmanDefinition, 300, { faults }).slice(2000);
      return samples.reduce((sum, s) => sum + s.channels.error, 0) / samples.length;
    };
    expect(meanError(1)).toBeLessThan(-0.3);
    expect(meanError(-1)).toBeGreaterThan(0.3);
  });

  // Catches: a lost reading treated as a zero reading, or a band that stays narrow without data.
  it("grows its uncertainty while every reading is lost and recovers after", () => {
    const samples = run(
      kalmanDefinition,
      20,
      {},
      {
        schedule: { 500: sensorFault({ dropout: 1 }), 1000: sensorFault({ dropout: 0 }) },
      },
    );
    const sigma = (t: number) => samples[Math.round(t * 100) - 1]!.channels.sigma;
    expect(samples.slice(500, 1000).every((s) => Number.isNaN(s.channels.measurement))).toBe(true);
    expect(sigma(10)).toBeGreaterThan(5 * sigma(5));
    expect(sigma(20)).toBeCloseTo(sigma(5), 2);
  });

  // Catches: readings that fall between plotted samples and never show.
  it("shows ten readings a second in the samples the page gets", () => {
    const shown = run(kalmanDefinition, 5)
      .filter((s) => s.step % kalmanDefinition.sampleEvery === 0)
      .filter((s) => !Number.isNaN(s.channels.measurement));
    expect(shown).toHaveLength(50);
  });

  // Catches: hidden randomness or state that makes a replayed run diverge.
  it("replays exactly from the seed", () => {
    const play = (seed: number) => run(kalmanDefinition, 5, {}, { seed });
    expect(play(3)).toEqual(play(3));
    expect(play(3)).not.toEqual(play(4));
  });
});
