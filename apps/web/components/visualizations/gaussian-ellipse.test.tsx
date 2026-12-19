import { fireEvent, render, screen } from "@testing-library/react";
import { it, expect } from "vitest";
import { gaussian, normalPairs } from "./gaussian-ellipse-math";
import GaussianEllipse from "./gaussian-ellipse";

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
it("changes tilt independently of resampling and restores the original cloud", () => {
  render(<GaussianEllipse />);
  const chart = screen.getByRole("img");
  fireEvent.change(screen.getByRole("slider", { name: /Correlation/ }), {
    target: { value: "-0.5" },
  });
  expect(chart).toHaveAccessibleDescription(/Covariance -0.48.*downwards.*batch 1/);
  fireEvent.click(screen.getByText("Resample"));
  expect(chart).toHaveAccessibleDescription(/downwards.*batch 2/);
  fireEvent.click(screen.getByText("Reset"));
  expect(chart).toHaveAccessibleDescription(/upwards.*batch 1/);
});
