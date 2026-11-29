import { describe, expect, it } from "vitest";
import { formatNumber, functionPath, linearScale } from "./plot";

describe("plot helpers", () => {
  // Catches: a y axis drawn upside down (SVG y grows downwards).
  it("maps a domain onto a flipped range", () => {
    const sy = linearScale([-1, 1], [100, 0]);
    expect(sy(-1)).toBe(100);
    expect(sy(1)).toBe(0);
    expect(sy(0)).toBe(50);
  });

  it("samples a function into an SVG path", () => {
    const sx = linearScale([0, 2], [0, 20]);
    const sy = linearScale([0, 4], [40, 0]);
    expect(functionPath((x) => x * x, [0, 2], 2, sx, sy)).toBe("M0 40 L10 30 L20 0");
  });

  // Catches: "-0.000" or "NaN" leaking into the readouts as confusing text.
  it.each([
    [0.5, "0.500"],
    [-0.25, "−0.250"],
    [-0.0001, "0.000"],
    [Number.NaN, "NaN"],
    [Infinity, "Infinity"],
    [2.5e9, "2.50e+9"],
  ])("formats %d as %s", (value, text) => {
    expect(formatNumber(value)).toBe(text);
  });
});
