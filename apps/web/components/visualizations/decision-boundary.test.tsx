import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";
import DecisionBoundary from "./decision-boundary";
afterEach(() => {
  vi.useRealTimers();
});
it("retains points across models and clamps k when undo reduces the training set", () => {
  vi.useFakeTimers();
  render(<DecisionBoundary />);
  const map = screen.getByRole("button", { name: /decision map/ });
  fireEvent.change(screen.getByRole("slider", { name: "x" }), { target: { value: "0.5" } });
  fireEvent.click(screen.getByText("Add point"));
  fireEvent.click(screen.getByLabelText("k-NN"));
  expect(map).toHaveAccessibleDescription(/9 points .*0.50, 0.00/);
  fireEvent.change(screen.getByRole("slider", { name: /Neighbours/ }), { target: { value: "9" } });
  fireEvent.click(screen.getByText("Undo"));
  expect(screen.getByRole("slider", { name: /Neighbours/ })).toHaveValue("8");
  expect(liveStatus()).toBeEmptyDOMElement();
  act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
  expect(liveStatus()).toHaveTextContent(/8 points .*vote share/);
  fireEvent.click(screen.getByText("Reset"));
  expect(map).toHaveAccessibleDescription(/8 points .*0.00, 0.00/);
});
it("keeps keyboard focus and rejects more points at the limit", () => {
  render(<DecisionBoundary />);
  const map = screen.getByRole("button", { name: /decision map/ });
  map.focus();
  for (let i = 0; i < 41; i++) fireEvent.click(map);
  expect(map).toHaveFocus();
  expect(map).toHaveAttribute("aria-disabled", "true");
  expect(map).toHaveAccessibleDescription(/48 points/);
  fireEvent.click(screen.getByText("Undo"));
  expect(map).toHaveAttribute("aria-disabled", "false");
});
