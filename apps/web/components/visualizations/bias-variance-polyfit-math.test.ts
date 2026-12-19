import { expect, it } from "vitest";
import { experiment, noiseVariance, target } from "./bias-variance-polyfit-math";

it("decomposes error over the full prediction grid for every degree", () => {
  for (let degree = 0; degree <= 9; degree++) {
    const result = experiment(degree, 31);
    const errors = result.fits.flatMap((f) => f.map((v, i) => (v - target[i]!) ** 2));
    expect(result.total).toBeCloseTo(
      errors.reduce((a, b) => a + b, 0) / errors.length + noiseVariance,
      11,
    );
  }
});

it("replays a sample and fits a constant at degree zero", () => {
  const first = experiment(0, 31);
  expect(first).toEqual(experiment(0, 31));
  expect(first.fits[0]).not.toEqual(experiment(0, 32).fits[0]);
  expect(new Set(first.fits[0]).size).toBe(1);
  expect(experiment(2, 31).biasSquared).toBeLessThan(first.biasSquared);
});

it("recovers the noise-free quadratic across the grid for every degree from 2 to 9", () => {
  // A straight line cannot capture the quadratic term.
  expect(experiment(1, 31, 0).total).toBeGreaterThan(0.01);
  for (let degree = 2; degree <= 9; degree++) {
    const { fits, total } = experiment(degree, 31, 0);
    const errors = fits[0]!.map((v, i) => Math.abs(v - target[i]!));
    expect(Math.max(...errors)).toBeLessThan(1e-9);
    expect(total).toBeLessThan(1e-18);
  }
});
