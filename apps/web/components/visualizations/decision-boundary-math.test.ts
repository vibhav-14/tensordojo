import { it, expect } from "vitest";
import { logistic, neighbours, region, type Point } from "./decision-boundary-math";

const pair: Point[] = [
  { x: 1, y: 0, label: 1 },
  { x: -1, y: 0, label: 0 },
];
it("breaks distance ties by input order and vote ties towards class zero", () => {
  expect(neighbours(pair, 1)(0, 0)).toBe(1);
  const tied: Point[] = [
    { x: -0.25, y: 0.25, label: 0 },
    { x: 0.4, y: -0.3, label: 1 },
  ];
  expect(neighbours(tied, 1)(-0.75, -1)).toBe(0);
  expect(neighbours([...pair].reverse(), 1)(0, 0)).toBe(0);
  expect(neighbours(pair, 2)(1, 0)).toBe(0.5);
  expect(region(neighbours(pair, 2), 2)).toBe("");
  expect(region(neighbours(pair, 1), 2)).toBe("M1 0H2v1H1ZM1 1H2v1H1Z");
});
it("shrinks the slope while leaving an intercept-only fit at the class fraction", () => {
  const weak = logistic(pair, 0.01);
  expect(weak(1, 0)).toBeGreaterThan(logistic(pair, 1)(1, 0));
  expect(weak(0, 1)).toBeCloseTo(0.5);
  expect(weak(-1, 0)).toBeCloseTo(1 - weak(1, 0));
  const points = pair.concat(pair[0]!).map((p) => ({ ...p, x: 0 }));
  expect(logistic(points, 1)(0, 0)).toBeCloseTo(2 / 3, 7);
});
it("converges on overlapping asymmetric data and strongly regularised corners", () => {
  const corners: Point[] = [
    { x: -1, y: -1, label: 0 },
    { x: 1, y: 1, label: 1 },
    { x: -1, y: 1, label: 1 },
    { x: 1, y: -1, label: 0 },
  ];
  const overlap: Point[] = [
    ...corners,
    { x: 0.65, y: 0.4, label: 0 },
    { x: -0.2, y: 0.8, label: 1 },
    { x: 0.1, y: -0.1, label: 1 },
  ];
  for (const [points, lambda] of [
    [overlap, 0.05],
    [corners, 1],
  ] as const) {
    const fit = logistic(points, lambda);
    const logit = (q: number) => Math.log(q / (1 - q));
    const c = logit(fit(0, 0));
    let dx = lambda * (logit(fit(1, 0)) - c),
      dy = lambda * (logit(fit(0, 1)) - c),
      dc = 0;
    for (const { x, y, label } of points) {
      const e = (fit(x, y) - label) / points.length;
      dx += e * x;
      dy += e * y;
      dc += e;
    }
    expect(Math.hypot(dx, dy, dc)).toBeLessThan(1e-6);
  }
});
