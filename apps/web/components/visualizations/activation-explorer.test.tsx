import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ActivationExplorer from "./activation-explorer";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";

const plot = () => screen.getByRole("img", { name: /activation functions/i });
const described = (text: string) =>
  expect(plot()).toHaveAccessibleDescription(expect.stringContaining(text));

afterEach(() => {
  vi.useRealTimers();
});

describe("ActivationExplorer", () => {
  // Catches: the text alternative not describing what the plot shows.
  it("describes the plot with the focused curve's value and slope", () => {
    render(<ActivationExplorer />);
    described("At x = 1.00, Sigmoid is 0.731 and its slope f′(x) is 0.197");
  });

  // Catches: the summary going stale when the controls move.
  it("updates the description when x, alpha and the focused curve change", async () => {
    const user = userEvent.setup();
    render(<ActivationExplorer />);

    fireEvent.change(screen.getByRole("slider", { name: "Input x" }), { target: { value: "-2" } });
    described("At x = −2.00, Sigmoid is 0.119");

    await user.click(screen.getByRole("radio", { name: "Leaky ReLU" }));
    fireEvent.change(screen.getByRole("slider", { name: "Leaky slope alpha" }), {
      target: { value: "0.2" },
    });
    described("Leaky ReLU is −0.400 and its slope f′(x) is 0.200");
    described("alpha = 0.20");
  });

  it("explains the missing derivative at the ReLU kink", async () => {
    const user = userEvent.setup();
    render(<ActivationExplorer />);
    await user.click(screen.getByRole("radio", { name: "ReLU" }));
    fireEvent.change(screen.getByRole("slider", { name: "Input x" }), { target: { value: "0" } });
    described("no true derivative");
  });

  // Catches: the readout table disagreeing with the maths: tanh(1) = 0.762, tanh'(1) = 0.420.
  it("tabulates every curve's value and slope at x", () => {
    render(<ActivationExplorer />);
    expect(screen.getByRole("row", { name: /^Tanh/ })).toHaveTextContent("Tanh0.7620.420");
  });

  // Catches: markers told apart by colour alone, which fails for colour-blind readers and in
  // greyscale; each curve's marker and legend entry share a shape no other curve uses.
  it("gives each curve's marker its own shape, matched in the legend", () => {
    render(<ActivationExplorer />);
    const shapes = Array.from(plot().querySelectorAll("[data-marker]"), (m) =>
      m.getAttribute("data-marker"),
    );
    expect(new Set(shapes).size).toBe(4);
    const legend = screen.getByRole("list", { name: "Legend" });
    expect(
      within(legend).getByText("Tanh").closest("li")!.querySelector("[data-marker]"),
    ).toHaveAttribute(
      "data-marker",
      plot().querySelector("[data-curve=tanh] [data-marker]")!.getAttribute("data-marker"),
    );
  });

  // Catches: unfocused curves dimmed below 3:1 against the light background. At 0.55 opacity
  // the light-theme curve tokens fall to about 2.4:1; at 0.8 they keep at least 3.8:1.
  it("dims unfocused curves no further than 0.8 opacity", () => {
    render(<ActivationExplorer />);
    const curves = plot().querySelectorAll("[data-curve] path");
    expect(curves).toHaveLength(4);
    for (const curve of curves) {
      expect(Number(curve.getAttribute("opacity") ?? 1)).toBeGreaterThanOrEqual(0.8);
    }
  });

  // Catches: the slider stopping at 1 while the problem allows alpha above 1, the case where
  // max(x, alpha * x) is wrong.
  it("lets alpha go above 1", async () => {
    const user = userEvent.setup();
    render(<ActivationExplorer />);
    const alpha = screen.getByRole("slider", { name: "Leaky slope alpha" });
    expect(alpha).toHaveAttribute("max", "3");
    await user.click(screen.getByRole("radio", { name: "Leaky ReLU" }));
    fireEvent.change(screen.getByRole("slider", { name: "Input x" }), { target: { value: "-1" } });
    fireEvent.change(alpha, { target: { value: "1.5" } });
    described("Leaky ReLU is \u22121.500 and its slope f\u2032(x) is 1.500");
  });

  // Catches: picking a curve changing the readout silently for a screen-reader user, or
  // slider moves flooding the live region.
  it("announces a change of curve once it settles, but not slider moves", () => {
    vi.useFakeTimers();
    render(<ActivationExplorer />);
    fireEvent.change(screen.getByRole("slider", { name: "Input x" }), { target: { value: "2" } });
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(liveStatus()).toBeEmptyDOMElement();

    fireEvent.click(screen.getByRole("radio", { name: "Tanh" }));
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    // tanh(2) = 0.964
    expect(liveStatus()).toHaveTextContent("At x = 2.00, Tanh is 0.964");
  });
});
