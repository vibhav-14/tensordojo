import { describe, expect, it } from "vitest";
import { extent, niceAxis, rollingWindow } from "./plot-math";

describe("niceAxis", () => {
  // Catches: data drawn outside the plot, unreadable tick values, or an axis zoomed into noise.
  it.each([
    [0, 1, 0.1, [0, 0.5, 1]],
    [-13, 17, 1, [-20, -10, 0, 10, 20]],
    [2, 2, 4, [0, 1, 2, 3, 4]],
  ])("[%f, %f] with a span of at least %f", (low, high, span, ticks) => {
    niceAxis(low, high, span).forEach((tick, i) => expect(tick).toBeCloseTo(ticks[i]!, 10));
    expect(niceAxis(low, high, span)).toHaveLength(ticks.length);
  });
});

// Catches: the plot squeezing its first seconds, or running off its right edge later.
it("the window fills from zero, then rolls", () => {
  expect(rollingWindow(3, 10)).toEqual([0, 10]);
  expect(rollingWindow(25, 10)).toEqual([15, 25]);
});

// Catches: a missing reading (NaN) blanking the whole plot.
it("extent skips missing values", () => {
  expect(extent([Number.NaN, 3, -1])).toEqual([-1, 3]);
  expect(extent([Number.NaN])).toBeNull();
});
