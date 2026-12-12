import { fireEvent, render, screen } from "@testing-library/react";
import { it, expect } from "vitest";
import BiasVariancePolyfit from "./bias-variance-polyfit";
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
it("updates degree without resampling until requested", () => {
  render(<BiasVariancePolyfit />);
  fireEvent.change(screen.getByRole("slider"), { target: { value: "7" } });
  expect(screen.getByRole("img")).toHaveAccessibleDescription(/Degree 7, sample batch 1/);
  fireEvent.click(screen.getByRole("button", { name: "Resample training sets" }));
  expect(screen.getByRole("img")).toHaveAccessibleDescription(/Degree 7, sample batch 2/);
});
