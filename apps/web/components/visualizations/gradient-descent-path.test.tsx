import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GradientDescentPath from "./gradient-descent-path";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";

const plot = () => screen.getByRole("img", { name: /contours of the bowl/i });
const described = (text: string) =>
  expect(plot()).toHaveAccessibleDescription(expect.stringContaining(text));
const button = (name: string) => screen.getByRole("button", { name });
const setRate = (value: string) =>
  fireEvent.change(screen.getByRole("slider", { name: "Learning rate" }), { target: { value } });

function preferReducedMotion(reduce: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: reduce && query === "(prefers-reduced-motion: reduce)",
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("GradientDescentPath", () => {
  // Catches: the description not following a step: (-4, 2) with lr 0.1 moves to (-3.6, 1.2).
  it("describes each step", () => {
    render(<GradientDescentPath />);
    described("starts at (−4.00, 2.00)");
    fireEvent.click(button("Step"));
    described("After 1 step the point is at (−3.60, 1.20) with loss 9.36, down from 16.00");
  });

  // Catches: the widget calling a too-large rate convergent.
  it("names the regime of the learning rate", () => {
    render(<GradientDescentPath />);
    setRate("0.4");
    described("overshoot the valley floor");
    setRate("0.55");
    described("diverges");
  });

  // Catches: autoplay that never advances, or keeps going after Pause.
  it("plays one step per tick and pauses", () => {
    preferReducedMotion(false);
    vi.useFakeTimers();
    render(<GradientDescentPath />);
    fireEvent.click(button("Play"));
    for (let i = 0; i < 3; i++) act(() => vi.advanceTimersByTime(350));
    described("After 3 steps");

    fireEvent.click(button("Pause"));
    act(() => vi.advanceTimersByTime(5 * 350));
    described("After 3 steps");
  });

  // Catches: animation shown to someone who asked for reduced motion. With lr 0.55 the y
  // coordinate grows by a factor 1.2 per step and leaves the chart (|y| > 3.2) after 3 steps.
  it("jumps straight to the end instead of animating under reduced motion", () => {
    preferReducedMotion(true);
    render(<GradientDescentPath />);
    setRate("0.55");
    fireEvent.click(button("Play"));
    described("After 3 steps the point has left the chart");
    expect(button("Replay")).toBeInTheDocument();
    expect(button("Step")).toHaveAttribute("aria-disabled", "true");
  });

  it("resets to the start", () => {
    render(<GradientDescentPath />);
    fireEvent.click(button("Step"));
    fireEvent.click(button("Reset"));
    described("starts at");
  });

  // Catches: a path left over from the old rate, whose step count and description no longer
  // match the new rate's descent.
  it("starts over when the learning rate changes", () => {
    render(<GradientDescentPath />);
    fireEvent.click(button("Step"));
    fireEvent.click(button("Step"));
    setRate("0.3");
    described("starts at (−4.00, 2.00)");
    expect(screen.getByText("step 0 / 40")).toBeInTheDocument();
  });

  // Catches: Step and Play changing the plot silently for a screen-reader user, a burst of
  // steps spoken once per step, or the rate slider flooding the live region.
  it("announces steps once they settle, but not rate changes", () => {
    preferReducedMotion(false);
    vi.useFakeTimers();
    render(<GradientDescentPath />);
    setRate("0.2");
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toBeEmptyDOMElement();

    fireEvent.click(button("Step"));
    fireEvent.click(button("Step"));
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS - 1));
    expect(liveStatus()).toBeEmptyDOMElement();
    act(() => vi.advanceTimersByTime(1));
    expect(liveStatus()).toHaveTextContent("After 2 steps");
  });

  it("announces where autoplay stopped", () => {
    preferReducedMotion(false);
    vi.useFakeTimers();
    render(<GradientDescentPath />);
    setRate("0.55");
    fireEvent.click(button("Play"));
    // Diverges off the chart after 3 steps, one per tick; then the quiet time.
    for (let i = 0; i < 3; i++) act(() => vi.advanceTimersByTime(350));
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toHaveTextContent("After 3 steps the point has left the chart");
  });
});
