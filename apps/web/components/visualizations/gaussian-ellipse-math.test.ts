import { it, expect } from "vitest";
import { gaussian, normalPairs } from "./gaussian-ellipse-math";

it("keeps a positive determinant and matches the requested covariance at both extremes", () => {
  for (const rho of [-0.95, 0, 0.95]) {
    const g = gaussian({ mx: 1, my: -1, sx: 0.25, sy: 1.75, rho });
    expect(g.determinant).toBeGreaterThan(0);
    expect(g.transform(0, 0)).toEqual([1, -1]);
    const [x, y] = g.transform(1, 0);
    const [u, v] = g.transform(0, 1);
    expect((x - 1) ** 2 + (u - 1) ** 2).toBeCloseTo(g.xx, 12);
    expect((y + 1) ** 2 + (v + 1) ** 2).toBeCloseTo(g.yy, 12);
    expect((x - 1) * (y + 1) + (u - 1) * (v + 1)).toBeCloseTo(rho * 0.25 * 1.75, 12);
  }
});
it("replays each seed and produces centred unit-variance draws", () => {
  const pairs = normalPairs(1, 10000);
  expect(pairs[0]).toEqual(normalPairs(1, 1)[0]);
  expect(pairs[0]).not.toEqual(normalPairs(2, 1)[0]);
  for (const j of [0, 1] as const) {
    expect(Math.abs(pairs.reduce((s, p) => s + p[j], 0) / pairs.length)).toBeLessThan(0.04);
    expect(Math.abs(pairs.reduce((s, p) => s + p[j] ** 2, 0) / pairs.length - 1)).toBeLessThan(
      0.04,
    );
  }
});
it("keeps successive batches nearly uncorrelated on both coordinates", () => {
  for (const seed of [1, 2, 3]) {
    const a = normalPairs(seed, 1000),
      b = normalPairs(seed + 1, 1000);
    for (const j of [0, 1] as const) {
      const centre = (pairs: typeof a) => {
        const mean = pairs.reduce((sum, p) => sum + p[j], 0) / pairs.length;
        return pairs.map((p) => p[j] - mean);
      };
      const x = centre(a),
        y = centre(b);
      const dot = x.reduce((sum, v, i) => sum + v * y[i]!, 0);
      expect(Math.abs(dot) / (Math.hypot(...x) * Math.hypot(...y))).toBeLessThan(0.1);
    }
  }
});

it("avoids a smooth drift in the first radius across consecutive seeds", () => {
  // Adjacent raw LCG seeds differ by only 1664525 / 2^32 on the first draw.
  const radii = Array.from({ length: 128 }, (_, i) => Math.hypot(...normalPairs(i + 1, 1)[0]!));
  const jumps = radii.slice(1).map((r, i) => Math.abs(r - radii[i]!));
  expect(jumps.filter((delta) => delta > 0.1).length).toBeGreaterThan(jumps.length / 2);
});
