import { fireEvent, render, screen } from "@testing-library/react";
import { it, expect } from "vitest";
import { cloud, embedding, project } from "./pca-projector-math";
import PcaProjector from "./pca-projector";

it("projects centred points and preserves variance across orthogonal axes", () => {
  for (let angle = 0; angle <= 180; angle += 5) {
    const p = project(cloud, angle);
    expect(p.variance + project(cloud, angle + 90).variance).toBeCloseTo(p.total, 12);
    expect(p.projections.reduce((n, v) => n + v.score, 0)).toBeCloseTo(0, 12);
    for (const v of p.projections)
      expect(v.px * (v.x - v.px) + v.py * (v.y - v.py)).toBeCloseTo(0, 12);
  }
});
it("maximises variance on PC1 but identifies distinct neighbours with the same score", () => {
  const p = project(cloud, 28);
  expect(p.pcDegrees).toBeCloseTo(28, 10);
  expect(p.variance).toBeCloseTo(p.maximum, 12);
  expect(p.projections[0]!.score).toBeCloseTo(p.projections[6]!.score, 12);
  expect(embedding[6]).toBeGreaterThan(embedding[0]!);
  const vertical = project(
    [
      { x: 1, y: 1 },
      { x: 1, y: 5 },
    ],
    90,
  );
  expect(vertical.pcDegrees).toBeCloseTo(90);
  expect(vertical.variance).toBeCloseTo(4);
});
it("moves the axis and highlights a single observation", () => {
  render(<PcaProjector />);
  fireEvent.click(screen.getByText("Align with PC1"));
  expect(screen.getByRole("img")).toHaveAccessibleDescription(/At 28°/);
  fireEvent.click(screen.getByText("Perpendicular"));
  fireEvent.change(screen.getByRole("slider", { name: "Highlight point" }), {
    target: { value: "7" },
  });
  expect(screen.getByRole("img")).toHaveAccessibleDescription(/At 118°.*Point 7/);
});
