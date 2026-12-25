import { expect, it } from "vitest";
import { curve, evaluate } from "./threshold-and-roc-math";

it("switches tied scores together and handles empty predictions", () => {
  expect(evaluate(100, 1)).toMatchObject({ tp: 0, fp: 0, tn: 20, fn: 20, precision: null });
  expect(evaluate(0, 1)).toMatchObject({ tp: 20, fp: 20, tn: 0, fn: 0, precision: 0.5 });
  expect(evaluate(50, 1)).toMatchObject({ tp: 17, fp: 6, tn: 14, fn: 3 });
  expect(evaluate(51, 1)).toMatchObject({ tp: 15, fp: 4 });
});
it("keeps every reachable ROC point unchanged when negatives are replicated", () => {
  for (const weight of [1, 2, 10]) {
    const points = curve(weight);
    for (let t = 0; t <= 100; t++) {
      const m = evaluate(t, weight);
      expect(m.tp + m.fn).toBe(20);
      expect(m.fp + m.tn).toBe(20 * weight);
      expect(points).toContainEqual(m);
      expect(m.fpr).toBe(evaluate(t, 1).fpr);
      expect(m.recall).toBe(evaluate(t, 1).recall);
    }
  }
  expect(evaluate(50, 10).precision).toBeCloseTo(17 / 77);
});
