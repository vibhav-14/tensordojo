import { render, screen, fireEvent } from "@testing-library/react";
import { it, expect } from "vitest";
import { logistic, neighbours, region, type Point } from "./decision-boundary-math";
import DecisionBoundary from "./decision-boundary";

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
it("retains points across models and clamps k when undo reduces the training set", () => {
  render(<DecisionBoundary />);
  const map = screen.getByRole("button", { name: /decision map/ });
  fireEvent.change(screen.getByRole("slider", { name: "x" }), { target: { value: "0.5" } });
  fireEvent.click(screen.getByText("Add point"));
  fireEvent.click(screen.getByLabelText("k-NN"));
  expect(map).toHaveAccessibleDescription(/9 points .*0.50, 0.00/);
  fireEvent.change(screen.getByRole("slider", { name: /Neighbours/ }), { target: { value: "9" } });
  fireEvent.click(screen.getByText("Undo"));
  expect(screen.getByRole("slider", { name: /Neighbours/ })).toHaveValue("8");
  fireEvent.click(screen.getByText("Reset"));
  expect(map).toHaveAccessibleDescription(/8 points .*0.00, 0.00/);
});
