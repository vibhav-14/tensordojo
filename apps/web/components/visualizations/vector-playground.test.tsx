import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";
import VectorPlayground from "./vector-playground";

const plane = () => screen.getByRole("img", { name: /two vectors u and v/i });
const described = (text: string) =>
  expect(plane()).toHaveAccessibleDescription(expect.stringContaining(text));
const entry = (name: string) => screen.getByRole("spinbutton", { name });
const show = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));

afterEach(() => {
  vi.useRealTimers();
});

describe("VectorPlayground", () => {
  // Catches: a dot product or angle that does not match u = (2, 1), v = (0.5, 2):
  // u · v = 3, |u| = 2.24, |v| = 2.06, θ = 49.4°.
  it("describes the dot product as length times length times cosine", () => {
    render(<VectorPlayground />);
    described("u = (2.00, 1.00) and v = (0.50, 2.00). Their dot product is 3.00");
    described("the angle between them is 49.4°, so u · v = ‖u‖ ‖v‖ cos θ = 2.24 × 2.06 × 0.65");
  });

  // Catches: typed components rounded in the text, so that its dot product looks wrong.
  it("shows typed components in full", () => {
    render(<VectorPlayground />);
    fireEvent.change(entry("u, x component"), { target: { value: "1" } });
    fireEvent.change(entry("v, x component"), { target: { value: "1" } });
    fireEvent.change(entry("v, y component"), { target: { value: "-1.001" } });
    described("u = (1.00, 1.00) and v = (1.00, −1.001). Their dot product is −0.0010");
  });

  // Catches: an overlay that shows the wrong combination for the chosen mode.
  it.each([
    ["u + v", "u + v = (2.50, 3.00)"],
    ["u − v", "u − v = (1.50, −1.00)"],
    [
      "c · u",
      "c · u with c = 1.50 is (3.00, 1.50), 1.50 times as long as u, pointing the same way",
    ],
    ["Norms of u", "‖u‖₁ = 3.00, ‖u‖₂ = 2.24 and ‖u‖∞ = 2.00"],
  ])("%s", (mode, text) => {
    render(<VectorPlayground />);
    show(mode);
    described(text);
  });

  // Catches: projection onto the wrong vector. u · v / v · v = 3 / 4.25, times v.
  it("projects u onto v and names the perpendicular leftover", () => {
    render(<VectorPlayground />);
    show("Project u onto v");
    described("u's shadow on the line through v is (0.35, 1.41), a signed length of 1.46 along v");
    described("what is left, (1.65, −0.41), is perpendicular to v");
  });

  // Catches: an invented angle or a division by zero when v is typed down to zero.
  it("handles a zero vector without an angle or a projection", () => {
    render(<VectorPlayground />);
    show("Project u onto v");
    fireEvent.change(entry("v, x component"), { target: { value: "0" } });
    fireEvent.change(entry("v, y component"), { target: { value: "0" } });
    described("one of them is the zero vector, so there is no angle between them");
    described("v is the zero vector, so there is no line to project onto");
  });

  // Catches: a negative scale factor described as pointing the same way.
  it("follows the scale slider, including a flip", () => {
    render(<VectorPlayground />);
    show("c · u");
    fireEvent.change(screen.getByRole("slider", { name: "Scale factor c" }), {
      target: { value: "-0.5" },
    });
    described(
      "c · u with c = −0.50 is (−1.00, −0.50), 0.50 times as long as u, pointing the opposite way",
    );
  });

  // Catches: the zero vector described as 1.5 times as long as itself and pointing somewhere.
  it("says what scaling the zero vector gives", () => {
    render(<VectorPlayground />);
    show("c · u");
    fireEvent.change(entry("u, x component"), { target: { value: "0" } });
    fireEvent.change(entry("u, y component"), { target: { value: "0" } });
    described("c · u with c = 1.50 is (0.00, 0.00), which is the zero vector, since u is.");
  });

  // Catches: the projection told apart from v only by its colour.
  it("labels the projection in the figure", () => {
    render(<VectorPlayground />);
    show("Project u onto v");
    expect(within(plane()).getByText("shadow")).toBeInTheDocument();
  });

  // Catches: a keyboard edit that changes the picture without a screen-reader user hearing it.
  it("announces a typed component once it settles", () => {
    vi.useFakeTimers();
    render(<VectorPlayground />);
    fireEvent.change(entry("u, y component"), { target: { value: "0" } });
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toHaveTextContent("u = (2.00, 0.00)");
  });

  // Catches: an out-of-range value accepted silently, or left in the box after leaving it.
  it("rejects an out-of-range component and puts back the value in use", () => {
    render(<VectorPlayground />);
    fireEvent.change(entry("u, x component"), { target: { value: "9" } });
    expect(entry("u, x component")).toHaveAttribute("aria-invalid", "true");
    expect(entry("u, x component")).toHaveAccessibleDescription(
      expect.stringContaining("Enter a number between −3 and 3"),
    );
    described("u = (2.00, 1.00)");
    fireEvent.blur(entry("u, x component"));
    expect(entry("u, x component")).toHaveValue(2);
  });
});
