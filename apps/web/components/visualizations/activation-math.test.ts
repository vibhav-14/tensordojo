import { describe, expect, it } from "vitest";
import {
  leakyRelu,
  leakyReluDerivative,
  sigmoid,
  sigmoidDerivative,
  tanhDerivative,
} from "./activation-math";

describe("sigmoid", () => {
  // Catches: a wrong formula or sign, shown to learners as the reference curve.
  it.each([
    [0, 0.5, 0.25],
    [2, 0.8807970779778823, 0.10499358540350662],
    [-2, 0.11920292202211755, 0.10499358540350662],
  ])("sigmoid(%d) = %d with slope %d", (x, value, slope) => {
    expect(sigmoid(x)).toBeCloseTo(value, 12);
    expect(sigmoidDerivative(x)).toBeCloseTo(slope, 12);
  });

  // Catches: a one-formula sigmoid that turns into Infinity / Infinity = NaN at one extreme.
  it("stays finite and saturates for large |x|", () => {
    expect(sigmoid(800)).toBe(1);
    expect(sigmoid(-800)).toBe(0);
    expect(sigmoidDerivative(-800)).toBe(0);
  });
});

describe("tanh derivative", () => {
  it.each([
    [0, 1],
    [1, 0.41997434161402614],
    [-1, 0.41997434161402614],
  ])("tanh'(%d) = %d", (x, slope) => {
    expect(tanhDerivative(x)).toBeCloseTo(slope, 12);
  });
});

describe("leaky ReLU", () => {
  // Catches: max(x, alpha * x), which is wrong for alpha > 1, and the kink handled on the
  // wrong side. The problem defines f(x) = x for x > 0 and alpha * x otherwise.
  it.each([
    { x: 3, alpha: 0.1, value: 3, slope: 1 },
    { x: -2, alpha: 0.1, value: -0.2, slope: 0.1 },
    { x: 0, alpha: 0.1, value: 0, slope: 0.1 },
    { x: -2, alpha: 0, value: 0, slope: 0 },
    { x: -1, alpha: 1.5, value: -1.5, slope: 1.5 },
  ])("f($x; alpha $alpha) = $value with slope $slope", ({ x, alpha, value, slope }) => {
    expect(leakyRelu(x, alpha)).toBeCloseTo(value, 12);
    expect(leakyReluDerivative(x, alpha)).toBe(slope);
  });
});
