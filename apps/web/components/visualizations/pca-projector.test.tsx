import { act, fireEvent, render, screen } from "@testing-library/react";
import PcaProjector from "./pca-projector";

import { afterEach, expect, it, vi } from "vitest";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";

afterEach(() => {
  vi.useRealTimers();
});

it("moves the axis and highlights a single observation", () => {
  vi.useFakeTimers();
  render(<PcaProjector />);
  fireEvent.click(screen.getByText("Align with PC1"));
  expect(screen.getByRole("img")).toHaveAccessibleDescription(/At 28°/);
  fireEvent.click(screen.getByText("Perpendicular"));
  fireEvent.change(screen.getByRole("slider", { name: "Highlight point" }), {
    target: { value: "7" },
  });
  expect(screen.getByRole("img")).toHaveAccessibleDescription(/At 118°.*Point 7/);
  expect(liveStatus()).toBeEmptyDOMElement();
  act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
  expect(liveStatus()).toHaveTextContent(/At 118°.*Point 7/);
});
