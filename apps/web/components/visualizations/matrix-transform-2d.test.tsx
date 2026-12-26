import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MatrixTransform2d from "./matrix-transform-2d";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";

const plane = () => screen.getByRole("img", { name: /the plane under a 2 by 2 matrix/i });
const described = (text: string) =>
  expect(plane()).toHaveAccessibleDescription(expect.stringContaining(text));
const entry = (name: string) => screen.getByRole("spinbutton", { name });
const preset = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

afterEach(() => {
  vi.useRealTimers();
});

describe("MatrixTransform2d", () => {
  // Catches: typed entries rounded away, so the text shows two equal columns and an area of 0.
  it("shows typed entries and a small determinant in full", () => {
    render(<MatrixTransform2d />);
    const typed = [
      ["Row 1, column 1", "1"],
      ["Row 1, column 2", "2"],
      ["Row 2, column 1", "1"],
      ["Row 2, column 2", "2.001"],
    ] as const;
    for (const [name, value] of typed) fireEvent.change(entry(name), { target: { value } });
    described("The matrix [[1.00, 2.00], [1.00, 2.001]] sends î to (1.00, 1.00)");
    described("Its determinant is 0.0010");
  });

  // Catches: a right-click starting a drag, or a second finger moving or ending one.
  it("follows only the pointer that started the drag", () => {
    const svg = render(<MatrixTransform2d />).container.querySelector("svg")!;
    Object.assign(svg, {
      getScreenCTM: () => ({ inverse: () => null }),
      setPointerCapture: () => {},
    });
    vi.stubGlobal(
      "DOMPoint",
      class {
        matrixTransform() {
          return { x: 0, y: 0 };
        }
      },
    );
    const handle = svg.querySelector("circle.touch-none")!;
    const text = () =>
      document.getElementById(plane().getAttribute("aria-describedby")!)!.textContent;
    const before = text();
    fireEvent.pointerDown(handle, { pointerId: 1, button: 2 });
    fireEvent.pointerMove(svg, { pointerId: 1 });
    expect(text()).toBe(before);
    fireEvent.pointerDown(handle, { pointerId: 1, button: 0 });
    fireEvent.pointerMove(svg, { pointerId: 2 });
    fireEvent.pointerUp(svg, { pointerId: 2 });
    expect(text()).toBe(before);
    fireEvent.pointerMove(svg, { pointerId: 1 });
    expect(text()).not.toBe(before);
    vi.unstubAllGlobals();
  });

  // Catches: columns read as rows, or a determinant that is not ad − bc (1.5 − 0.25 = 1.25).
  it("describes where the basis vectors land and the signed area", () => {
    render(<MatrixTransform2d />);
    described("sends î to (1.50, 0.50) and ĵ to (0.50, 1.00)");
    described(
      "Its determinant is 1.25: the unit square becomes a parallelogram of area 1.25, keeping its orientation",
    );
  });

  // Catches: a typed entry not reaching the matrix, an out-of-range one being accepted
  // silently, or a rejected value left in the box after the reader moves on.
  it("applies typed entries, explains a rejected one and puts back the value in use", () => {
    render(<MatrixTransform2d />);
    fireEvent.change(entry("Row 2, column 1"), { target: { value: "0" } });
    described("sends î to (1.50, 0.00)");
    fireEvent.change(entry("Row 2, column 1"), { target: { value: "7" } });
    expect(entry("Row 2, column 1")).toHaveAttribute("aria-invalid", "true");
    expect(entry("Row 2, column 1")).toHaveAccessibleDescription(
      expect.stringContaining("Enter a number between −3 and 3"),
    );
    described("sends î to (1.50, 0.00)");
    fireEvent.blur(entry("Row 2, column 1"));
    expect(entry("Row 2, column 1")).toHaveValue(0);
    expect(entry("Row 2, column 1")).not.toHaveAttribute("aria-invalid");
  });

  // Catches: a typed edit that changes the picture without a screen-reader user hearing it.
  it("announces a valid typed entry once it settles", () => {
    vi.useFakeTimers();
    render(<MatrixTransform2d />);
    fireEvent.change(entry("Row 2, column 1"), { target: { value: "0" } });
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toHaveTextContent("sends î to (1.50, 0.00)");
  });

  // Catches: overlapping handles where the one just grabbed sits underneath and cannot be
  // picked up again.
  it("draws the handle last grabbed on top", () => {
    const { container } = render(<MatrixTransform2d />);
    const topStroke = () =>
      [...container.querySelectorAll("circle")].at(-1)?.getAttribute("stroke");
    expect(topStroke()).toBe("var(--verdict-error)");
    fireEvent.pointerDown(container.querySelector('circle[stroke="var(--accent)"]')!);
    expect(topStroke()).toBe("var(--accent)");
  });

  // Catches: the eigen readout wrong for each kind of matrix the presets cover.
  it.each([
    ["Rotate 90°", "complex, 0.00 ± 1.00i, so no real direction is kept"],
    ["Shear", "One eigen-direction: (1.00, 0.00) is scaled by 1.00"],
    ["Identity", "Every direction is an eigenvector, with eigenvalue 1.00"],
    ["Reflect", "flipped over (negative orientation)"],
    ["Squash flat", "collapses onto a line or a point, area 0"],
    ["Stretch", "(1.00, 0.00) is scaled by 2.00, and (0.00, 1.00) is scaled by 0.50"],
  ])("%s", (name, text) => {
    render(<MatrixTransform2d />);
    preset(name);
    described(text);
  });

  // Catches: a preset that changes the picture but leaves stale numbers in the entry boxes.
  it("writes a preset into the entry boxes", () => {
    render(<MatrixTransform2d />);
    preset("Rotate 90°");
    expect(entry("Row 1, column 2")).toHaveValue(-1);
    expect(entry("Row 2, column 1")).toHaveValue(1);
  });

  it("announces a preset once it settles", () => {
    vi.useFakeTimers();
    render(<MatrixTransform2d />);
    preset("Shear");
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toHaveTextContent("One eigen-direction");
  });
});
