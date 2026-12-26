import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SvdStretch from "./svd-stretch";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";

const plane = () => screen.getByRole("img", { name: /the unit circle taken through/i });
const described = (text: string) =>
  expect(plane()).toHaveAccessibleDescription(expect.stringContaining(text));
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const choose = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));

afterEach(() => {
  vi.useRealTimers();
});

describe("SvdStretch", () => {
  // Catches: steps out of order, or a turn that disagrees with the lesson, where v₁ is along
  // (2, 1), 26.6° up, and u₁ is along (1, 1), 45° up.
  it("steps through turn, stretch, turn and back", () => {
    render(<SvdStretch />);
    described("the input directions v₁ = (0.89, 0.45) and v₂ = (−0.45, 0.89) marked");
    press("Next step");
    described("Step 1: Vᵀ turns the plane by 26.6° clockwise");
    press("Next step");
    described(
      "Step 2: Σ stretches the horizontal axis by σ₁ = 3.16 and the vertical axis by σ₂ = 1.58",
    );
    described("The circle becomes an ellipse");
    press("Next step");
    described("Step 3: U turns the plane by 45.0° anticlockwise");
    described("end along u₁ = (0.71, 0.71) and u₂ = (−0.71, 0.71)");
    press("Back to the unit circle");
    described("The unit circle, with the input directions");
  });

  // Catches: the wrong rank-1 matrix or error; half the lesson's [[4, 2], [4, 2]].
  it("gives the rank-1 approximation and its error", () => {
    render(<SvdStretch />);
    choose("Only σ₁ (rank 1)");
    described(
      "the closest rank-1 matrix, [[2.00, 1.00], [2.00, 1.00]], at a Frobenius distance of σ₂ = 1.58",
    );
    choose("2. Σ stretches");
    described("The circle is squashed flat onto a line segment");
  });

  // Catches: special matrices misread: a flip missed, a rotation stretched, a singular matrix
  // given a finite condition number.
  it.each([
    ["Reflection", "Step 3: U flips the plane over the horizontal axis and then turns"],
    ["Rotation", "singular values 1.00 and 1.00"],
    ["Flat", "The condition number σ₁/σ₂ is infinite, because A is singular"],
    ["Symmetric", "The condition number σ₁/σ₂ is 6.00"],
  ])("%s", (preset, text) => {
    render(<SvdStretch />);
    choose("3. U turns");
    press(preset);
    described(text);
  });

  const type = (name: string, value: string) =>
    fireEvent.change(screen.getByRole("spinbutton", { name }), { target: { value } });

  // Catches: the lesson's nearly singular matrix rounded into a singular one, shown with
  // sigma_2 = 0.00 and det = 0.00 next to a finite condition number.
  it("keeps small values visible for an ill-conditioned matrix", () => {
    render(<SvdStretch />);
    type("Row 1, column 1", "1");
    type("Row 1, column 2", "2");
    type("Row 2, column 1", "1");
    type("Row 2, column 2", "2.001");
    described("A = [[1.00, 2.00], [1.00, 2.001]] has singular values 3.16 and 0.00032.");
    described("The condition number σ₁/σ₂ is 1000");
    expect(screen.getByText("0.0010")).toBeInTheDocument(); // |det A|
  });

  // Catches: "the closest rank-1 matrix" claimed when every direction is as good, or for a
  // matrix whose rank is below 2 already.
  it("says when the rank-1 approximation is not unique or not needed", () => {
    render(<SvdStretch />);
    choose("Only σ₁ (rank 1)");
    press("Rotation");
    described("gives a closest rank-1 matrix");
    described("It is not the only one: σ₁ = σ₂");
    press("Flat");
    described("A has rank below 2 already, so dropping σ₂ = 0 changes nothing");
  });

  // Catches: a crash or "NaN" for the zero matrix, which has no condition number.
  it("handles the zero matrix", () => {
    render(<SvdStretch />);
    for (const name of ["Row 1, column 1", "Row 2, column 1", "Row 2, column 2"]) {
      fireEvent.change(screen.getByRole("spinbutton", { name }), { target: { value: "0" } });
    }
    choose("2. Σ stretches");
    described("The circle collapses to a point");
    described("The zero matrix has no condition number");
  });

  // Catches: energy that falls as terms are added, or a full rebuild not called exact.
  it("compresses the picture", () => {
    render(<SvdStretch />);
    choose("Compress a picture");
    const slider = screen.getByRole("slider", { name: "Rank k" });
    const picture = () => screen.getByRole("img", { name: /rank \d+ approximation/i });
    expect(picture()).toHaveAccessibleDescription(
      expect.stringMatching(/^Rank 1 keeps 1 .* The factors hold 33 numbers against 256 pixels/),
    );
    fireEvent.change(slider, { target: { value: slider.getAttribute("max") } });
    expect(picture()).toHaveAccessibleDescription(
      expect.stringMatching(/100\.0% of its energy\. The picture is rebuilt exactly/),
    );
    expect(picture()).toHaveAccessibleDescription(expect.stringContaining("no longer pays off"));
  });

  // Catches: a step that changes the picture without a screen-reader user hearing it.
  it("announces a step once it settles", () => {
    vi.useFakeTimers();
    render(<SvdStretch />);
    press("Next step");
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toHaveTextContent("Step 1: Vᵀ turns the plane");
  });
});
