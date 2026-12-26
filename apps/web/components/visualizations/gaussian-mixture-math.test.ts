import { expect, it } from "vitest";
import { fitMixture, contribution } from "./gaussian-mixture-math";
it("reproduces the printer example before and after the first EM step", () => {
  const start = fitMixture("labels", 0);
  expect(start.logLikelihood).toBeCloseTo(-6.17391782, 7);
  expect(start.responsibilities[1]![0]).toBeCloseTo(0.75, 10);
  expect(start.responsibilities[0]![0]).toBeCloseTo(0.40097897, 7);
  const next = fitMixture("labels", 1);
  expect(next.logLikelihood).toBeCloseTo(-5.76027948, 7);
  expect(next.components[0]!.weight).toBeCloseTo(0.517319315, 8);
  expect(next.components[0]!.variance).toBeCloseTo(2.06695793, 7);
  expect(next.components[1]!.variance).toBeCloseTo(3.30941232, 7);
});
it("normalises each label, improves likelihood and keeps both curves in the plot", () => {
  for (const key of ["labels", "groups"] as const) {
    let previous = -Infinity;
    for (let i = 0; i <= 6; i++) {
      const fit = fitMixture(key, i);
      expect(fit.logLikelihood).toBeGreaterThanOrEqual(previous - 1e-12);
      previous = fit.logLikelihood;
      for (const [a, b] of fit.responsibilities) expect(a! + b!).toBeCloseTo(1, 12);
      for (const c of fit.components) expect(c.variance).toBeGreaterThan(0);
      for (let j = 0; j <= 240; j++)
        expect(fit.components.reduce((s, c) => s + contribution(36 + j / 20, c), 0)).toBeLessThan(
          0.4,
        );
    }
  }
  const { components } = fitMixture("groups", 6);
  expect(components[0]!.mean).toBeLessThan(40.5);
  expect(components[1]!.mean).toBeGreaterThan(43.5);
});
