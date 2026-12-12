import { fireEvent, render, screen } from "@testing-library/react";
import { it, expect } from "vitest";
import LeastSquaresFit from "./least-squares-fit";
import { fitLine } from "./least-squares-fit-math";

it("fits a sloping line with an intercept and signed residuals", () => {
  const fit = fitLine([
    { x: 0, y: 2 },
    { x: 1, y: 1 },
    { x: 2, y: 6 },
  ]);
  expect(fit.slope).toBe(2);
  expect(fit.intercept).toBe(1);
  expect(fit.residuals).toEqual([1, -2, 1]);
  expect(fit.squaredError).toBe(6);
});
it("shows a finite horizontal minimiser when every x coincides", () => {
  const fit = fitLine([1, 2, 3].map((y) => ({ x: 0.1, y })));
  expect(fit.unique).toBe(false);
  expect(fit.squaredError).toBe(2);
});
it("updates and restores the accessible fit via keyboard controls", () => {
  render(<LeastSquaresFit />);
  const plot = screen.getByRole("img");
  const before = screen.getByText(/Fitted y/).textContent!;
  fireEvent.change(screen.getByRole("slider", { name: "y coordinate" }), {
    target: { value: "10" },
  });
  expect(plot).not.toHaveAccessibleDescription(before);
  fireEvent.click(screen.getByRole("button", { name: "Reset points" }));
  expect(plot).toHaveAccessibleDescription(before);
});
