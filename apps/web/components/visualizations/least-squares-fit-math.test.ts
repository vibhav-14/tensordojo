import { expect, it } from "vitest";
import { fitLine } from "./least-squares-fit-math";

it("fits a sloping line with an intercept and signed residuals", () => {
  const fit = fitLine([
    { x: 0, y: 2 },
    { x: 1, y: 1 },
    { x: 2, y: 6 },
  ]);
  expect(fit.slope).toBe(2);
  expect(fit.intercept).toBe(1);
  expect(fit.residuals).toEqual([1, -2, 1]);
  expect(fit.squaredError).toBe(6);
});

it("shows a finite horizontal minimiser when every x coincides", () => {
  const fit = fitLine([1, 2, 3].map((y) => ({ x: 0.1, y })));
  expect(fit.unique).toBe(false);
  expect(fit.squaredError).toBe(2);
});
