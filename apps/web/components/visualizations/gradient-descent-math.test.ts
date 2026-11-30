import { describe, expect, it } from "vitest";
import {
  DEFAULT_BOWL,
  bowlLoss,
  descentPath,
  gradientStep,
  learningRateRegime,
} from "./gradient-descent-math";

const bowl = DEFAULT_BOWL; // f = (x^2 + 4 y^2) / 2

describe("gradient descent on the bowl", () => {
  // Catches: the gradient's components swapped or its sign flipped (an ascent step).
  it("takes one step against the gradient", () => {
    // gradient at (2, 1) is (2, 4); lr 0.1 moves to (1.8, 0.6)
    const next = gradientStep({ x: 2, y: 1 }, 0.1, bowl);
    expect(next.x).toBeCloseTo(1.8, 12);
    expect(next.y).toBeCloseTo(0.6, 12);
    expect(bowlLoss(next, bowl)).toBeLessThan(bowlLoss({ x: 2, y: 1 }, bowl));
  });

  it("converges to the minimum with a small learning rate", () => {
    const path = descentPath({ x: -4, y: 2 }, 0.1, 100, bowl);
    expect(path).toHaveLength(101);
    expect(bowlLoss(path.at(-1)!, bowl)).toBeLessThan(1e-8);
  });

  // Catches: the widget claiming convergence for a rate past 2 / max curvature (0.5 here).
  it("diverges when the learning rate is too large", () => {
    const path = descentPath({ x: -4, y: 2 }, 0.6, 20, bowl);
    const losses = path.map((p) => bowlLoss(p, bowl));
    expect(losses.at(-1)!).toBeGreaterThan(1000 * losses[0]!);
  });

  it.each([
    { lr: 0.1, regime: "smooth" },
    { lr: 0.25, regime: "smooth" },
    { lr: 0.4, regime: "zigzag" },
    { lr: 0.5, regime: "bounce" },
    { lr: 0.55, regime: "diverge" },
  ] as const)("calls learning rate $lr $regime", ({ lr, regime }) => {
    expect(learningRateRegime(lr, bowl)).toBe(regime);
  });

  // Catches: the regime label disagreeing with what the path really does.
  it("bounces at exactly 2 / b: the y coordinate flips sign with constant size", () => {
    const path = descentPath({ x: 0, y: 2 }, 0.5, 4, bowl);
    expect(path.map((p) => p.y)).toEqual([2, -2, 2, -2, 2]);
  });
});
