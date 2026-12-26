import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import EigenDirectionFinder from "./eigen-direction-finder";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";

const described = (text: string) =>
  expect(screen.getByRole("img")).toHaveAccessibleDescription(expect.stringContaining(text));
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const slider = () => screen.getByRole("slider", { name: "Direction of x" });
const entry = (name: string) => screen.getByRole("spinbutton", { name });

afterEach(() => {
  vi.useRealTimers();
});

describe("EigenDirectionFinder", () => {
  // Catches: the wrong image, length or turn for (1, 0) under [[2, 1], [2, 3]], or eigenvalues
  // that are not 4 and 1.
  it("describes a vector that is turned", () => {
    render(<EigenDirectionFinder />);
    described(
      "x = (1.00, 0.00) goes to A x = (2.00, 2.00), 2.83 times as long and turned by 45.0°",
    );
    described("The eigenvalues are 4.00 and 1.00, each with its own direction");
  });

  // Catches: a slider a keyboard or screen-reader user cannot search with, because it reads out
  // only the angle and never how far A turned the vector.
  it("reads out the turn as the slider moves", () => {
    render(<EigenDirectionFinder />);
    fireEvent.change(slider(), { target: { value: "63" } });
    expect(slider()).toHaveAttribute("aria-valuetext", "63.0°, turned 0.3° by A");
    described("an eigen-direction is close by");
  });

  // Catches: the jump buttons landing beside the direction instead of on it.
  it("jumps onto an eigen-direction once the directions are shown", () => {
    render(<EigenDirectionFinder />);
    expect(screen.queryByRole("button", { name: /point x along/i })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Show the eigen-directions" }));
    press("Point x along λ = 4.00");
    described("x = (0.45, 0.89) goes to A x = (1.79, 3.58), on the same line");
    described("x is an eigenvector with eigenvalue 4.00");
  });

  // Catches: a vector called turned by 0.0°, or typed entries rounded until the matrix looks scalar.
  it("never reads a small turn as none", () => {
    render(<EigenDirectionFinder />);
    const cells = screen.getAllByRole("spinbutton");
    ["3", "0", "0", "2.999"].forEach((value, i) =>
      fireEvent.change(cells[i]!, { target: { value } }),
    );
    fireEvent.change(slider(), { target: { value: "45" } });
    described("A = [[3.00, 0.00], [0.00, 2.999]]");
    described("turned by <0.1°, so x is not an eigenvector");
  });

  // Catches: each kind of matrix described as if it had two ordinary eigenvalues.
  it.each([
    ["Rotation", "The eigenvalues 0.00 ± 1.00i are complex: A turns every real direction"],
    [
      "Shear",
      "The eigenvalue 1.00 is repeated and has a single eigen-direction, so A is defective",
    ],
    ["Scaling", "Both eigenvalues are 2.00 and every direction is an eigenvector"],
    ["Projection", "The eigenvalues are 1.00 and 0.00"],
    ["One flips", "The eigenvalues are 3.00 and −1.00"],
  ])("%s", (preset, text) => {
    render(<EigenDirectionFinder />);
    press(preset);
    described(text);
  });

  // Catches: power iteration that forgets to rescale, miscounts, or cannot be restarted.
  it("iterates towards the dominant direction and goes back", () => {
    render(<EigenDirectionFinder />);
    press(/replace x by A x/i);
    described("After 1 step of power iteration, x = (0.71, 0.71)");
    press(/replace x by A x/i);
    described("After 2 steps of power iteration, x = (0.51, 0.86)");
    press("Back to the start");
    described(". x = (1.00, 0.00)");
  });

  // Catches: a crash or a NaN when the vector is in the null space and cannot be rescaled.
  it("stays put when A sends x to zero", () => {
    render(<EigenDirectionFinder />);
    press("Projection");
    fireEvent.click(screen.getByRole("checkbox", { name: "Show the eigen-directions" }));
    press("Point x along λ = 0.00");
    described("the zero vector: x is an eigenvector with eigenvalue 0");
    press(/replace x by A x/i);
    described("The zero vector cannot be rescaled to length 1, so power iteration stops here");
    expect(screen.getByRole("img")).not.toHaveAccessibleDescription(
      expect.stringContaining("of power iteration, x"),
    );
    fireEvent.change(slider(), { target: { value: "10" } });
    expect(screen.getByRole("img")).not.toHaveAccessibleDescription(
      expect.stringContaining("cannot be rescaled"),
    );
  });

  // Catches: "keep symmetric" letting the off-diagonal entries drift apart.
  it("mirrors the off-diagonal entries while symmetric", () => {
    render(<EigenDirectionFinder />);
    const box = screen.getByRole("checkbox", { name: "Keep A symmetric" });
    fireEvent.click(box);
    expect(entry("Row 2, column 1")).toHaveValue(1);
    fireEvent.change(entry("Row 2, column 1"), { target: { value: "-1.5" } });
    expect(entry("Row 1, column 2")).toHaveValue(-1.5);
    fireEvent.change(entry("Row 1, column 2"), { target: { value: "0.5" } });
    expect(entry("Row 2, column 1")).toHaveValue(0.5);
    press("Shear");
    expect(box).not.toBeChecked();
  });

  // Catches: the polynomial written with a wrong sign, or real roots claimed for a rotation.
  it("shows the characteristic polynomial", () => {
    render(<EigenDirectionFinder />);
    fireEvent.click(screen.getByRole("radio", { name: "Characteristic polynomial" }));
    described("p(λ) = λ² − 5.00λ + 4.00, from the trace 5.00 and the determinant 4.00");
    described("The curve crosses zero at the two eigenvalues");
    press("Rotation");
    described("The curve never reaches zero");
    press("Shear");
    described("The curve touches zero once");
  });

  // Catches: a button that changes the picture without a screen-reader user hearing it, or a
  // slider that speaks the whole summary at every step.
  it("announces buttons but not slider steps", () => {
    vi.useFakeTimers();
    render(<EigenDirectionFinder />);
    fireEvent.change(slider(), { target: { value: "20" } });
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toBeEmptyDOMElement();
    press("Rotation");
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toHaveTextContent("are complex");
  });
});
