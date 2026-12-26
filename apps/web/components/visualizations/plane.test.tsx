import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Plane, fmt2, fmtTyped } from "./plane";

describe("fmt2", () => {
  // Catches: a small value shown as 0.00, or rounding noise shown as a value.
  it.each([
    [1.005, "1.00"],
    [-2.5, "−2.50"],
    [0.005, "0.01"],
    [0.000316, "0.00032"],
    [-0.001, "−0.0010"],
    [1.2e-7, "1.2e−7"],
    [4e-17, "0.00"],
    [-0, "0.00"],
  ])("%d is %s", (value, text) => {
    expect(fmt2(value)).toBe(text);
  });
});

describe("fmtTyped", () => {
  // Catches: a typed entry shown as a different number.
  it.each([
    [2, "2.00"],
    [-1.5, "−1.50"],
    [2.001, "2.001"],
    [-0.0005, "−0.0005"],
    [0.0000001, "1e−7"],
  ])("%d is %s", (value, text) => {
    expect(fmtTyped(value)).toBe(text);
  });
});

describe("Plane", () => {
  function setup() {
    const onDrag = vi.fn();
    const onDragEnd = vi.fn();
    const { container } = render(
      <Plane
        view={{ width: 100, height: 100, unit: 10 }}
        title="A plane"
        summaryId="none"
        handles={[
          { id: "u", at: { x: 1, y: 1 }, color: "red" },
          { id: "v", at: { x: -1, y: 1 }, color: "blue" },
        ]}
        onDrag={onDrag}
        onDragEnd={onDragEnd}
      >
        {null}
      </Plane>,
    );
    const svg = screen.getByRole<HTMLElement & SVGSVGElement>("img");
    // jsdom has no layout: one client pixel is one unit of the view box.
    svg.setPointerCapture = vi.fn();
    svg.getScreenCTM = () => ({ inverse: () => null }) as unknown as DOMMatrix;
    vi.stubGlobal(
      "DOMPoint",
      class {
        constructor(
          public x: number,
          public y: number,
        ) {}
        matrixTransform() {
          return this;
        }
      },
    );
    const handle = (color: string) => container.querySelector(`circle[fill="${color}"]`)!;
    return { svg, handle, onDrag, onDragEnd };
  }

  // Catches: a second finger moving or ending someone else's drag, or a right-click starting one.
  it("follows only the pointer that started the drag", () => {
    const { svg, handle, onDrag, onDragEnd } = setup();
    fireEvent.pointerDown(handle("red"), { pointerId: 1, button: 2 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 70, clientY: 40 });
    expect(onDrag).not.toHaveBeenCalled();

    fireEvent.pointerDown(handle("red"), { pointerId: 1, button: 0 });
    fireEvent.pointerDown(handle("blue"), { pointerId: 2, button: 0 });
    fireEvent.pointerMove(svg, { pointerId: 2, clientX: 0, clientY: 0 });
    fireEvent.pointerUp(svg, { pointerId: 2 });
    expect(onDrag).not.toHaveBeenCalled();
    expect(onDragEnd).not.toHaveBeenCalled();

    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 70, clientY: 40 });
    expect(onDrag).toHaveBeenCalledExactlyOnceWith("u", { x: 2, y: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(onDragEnd).toHaveBeenCalledOnce();
  });

  // Catches: the whole figure swallowing swipes, so a phone cannot scroll past it.
  it("claims touches on the handles only", () => {
    const { svg, handle } = setup();
    expect(svg).not.toHaveClass("touch-none");
    expect(handle("red")).toHaveClass("touch-none");
  });
});
