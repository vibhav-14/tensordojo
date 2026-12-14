import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import LeastSquaresFit from "./least-squares-fit";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";

afterEach(() => {
  vi.useRealTimers();
});

it("announces the edited fit after a pause and the restored fit after reset", () => {
  vi.useFakeTimers();
  render(<LeastSquaresFit />);
  const plot = screen.getByRole("img");
  const before = screen.getByText(/Fitted y/).textContent!;
  fireEvent.change(screen.getByRole("slider", { name: "y coordinate" }), {
    target: { value: "10" },
  });
  expect(plot).not.toHaveAccessibleDescription(before);
  expect(liveStatus()).toBeEmptyDOMElement();
  act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
  expect(liveStatus()).toHaveTextContent(/Fitted y/);
  expect(plot).toHaveAccessibleDescription(liveStatus().textContent!);

  fireEvent.click(screen.getByRole("button", { name: "Reset points" }));
  expect(plot).toHaveAccessibleDescription(before);
  act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
  expect(liveStatus()).toHaveTextContent(before);
});
