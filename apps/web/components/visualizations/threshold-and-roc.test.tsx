import { act, fireEvent, render, screen } from "@testing-library/react";
import ThresholdAndRoc from "./threshold-and-roc";
import { afterEach, expect, it, vi } from "vitest";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";

afterEach(() => {
  vi.useRealTimers();
});

it("updates the table, point and accessible description", () => {
  vi.useFakeTimers();
  render(<ThresholdAndRoc />);
  fireEvent.change(screen.getByRole("slider", { name: "Negatives per positive" }), {
    target: { value: "10" },
  });
  expect(screen.getByRole("cell", { name: "60" })).toBeVisible();
  const roc = screen.getByRole("img", { name: /ROC curve/ });
  expect(roc).toHaveAccessibleDescription(/Precision 22.1%/);
  fireEvent.change(screen.getByRole("slider", { name: "Decision threshold" }), {
    target: { value: "100" },
  });
  expect(roc).toHaveAccessibleDescription(/undefined/);
  expect(liveStatus()).toBeEmptyDOMElement();
  act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
  expect(liveStatus()).toHaveTextContent(/undefined/);
});
