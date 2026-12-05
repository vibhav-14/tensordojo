import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SummationExplorer from "./summation-explorer";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";

const chart = () => screen.getByRole("img", { name: /bar chart of the terms/i });
const described = (text: string) =>
  expect(chart()).toHaveAccessibleDescription(expect.stringContaining(text));
const button = (name: string) => screen.getByRole("button", { name });
const setSlider = (name: string, value: string) =>
  fireEvent.change(screen.getByRole("slider", { name }), { target: { value } });

afterEach(() => {
  vi.useRealTimers();
});

describe("SummationExplorer", () => {
  // Catches: a partial sum or closed form that disagrees with the chosen term and bounds.
  it("starts part-way through the sum of squares with its closed form", () => {
    render(<SummationExplorer />);
    described("Sum of i² for i from 1 to 10. 4 of 10 terms added: 1 + 4 + 9 + 16 = 30.");
    described("gives 385 for the whole sum");
  });

  // Catches: Add next term adding two, or Add all stopping short of the upper bound.
  it("adds one term at a time, then all of them", () => {
    render(<SummationExplorer />);
    fireEvent.click(button("Add next term"));
    described("5 of 10 terms added: 1 + 4 + 9 + 16 + 25 = 55.");
    fireEvent.click(button("Add all"));
    described("10 of 10 terms added: 1 + 4 + 9 + ⋯ + 81 + 100 = 385.");
    expect(button("Add next term")).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(button("Clear"));
    described("No terms added yet; the partial sum is 0.");
  });

  // Catches: a complete chart falling behind when the upper bound grows.
  it("keeps a complete sum complete as the upper bound moves", () => {
    render(<SummationExplorer />);
    fireEvent.click(button("Add all"));
    setSlider("Upper bound b", "12");
    described("12 of 12 terms added");
    described("gives 650 for the whole sum");
  });

  // Catches: alternating signs written as "+ −", and a term without a closed form claiming one.
  it("writes negative terms and says when there is no closed form", () => {
    render(<SummationExplorer />);
    fireEvent.click(screen.getByRole("radio", { name: "(−1)ⁱ" }));
    described("4 of 10 terms added: −1 + 1 − 1 + 1 = 0.");
    fireEvent.click(screen.getByRole("radio", { name: "1 / i" }));
    described("Closed form: none");
  });

  // Catches: an empty range treated as an error or a single term instead of the empty sum.
  it("explains the empty sum when b is below a", () => {
    render(<SummationExplorer />);
    setSlider("Lower bound a", "6");
    setSlider("Upper bound b", "3");
    described("there are no terms and the sum is the empty sum, 0");
  });

  // Catches: discrete actions made silently for a screen-reader user, or sliders flooding the
  // live region.
  it("announces added terms but not slider moves", () => {
    vi.useFakeTimers();
    render(<SummationExplorer />);
    setSlider("Upper bound b", "8");
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toBeEmptyDOMElement();
    fireEvent.click(button("Add next term"));
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toHaveTextContent("5 of 8 terms added");
  });
});
