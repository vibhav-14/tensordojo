import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";
import GaussianEllipse from "./gaussian-ellipse";
afterEach(() => {
  vi.useRealTimers();
});
it("changes tilt independently of resampling and restores the original cloud", () => {
  vi.useFakeTimers();
  render(<GaussianEllipse />);
  const chart = screen.getByRole("img");
  fireEvent.change(screen.getByRole("slider", { name: /Correlation/ }), {
    target: { value: "-0.5" },
  });
  expect(chart).toHaveAccessibleDescription(/Covariance -0.48.*downwards.*batch 1/);
  fireEvent.click(screen.getByText("Resample"));
  expect(chart).toHaveAccessibleDescription(/downwards.*batch 2/);
  expect(liveStatus()).toBeEmptyDOMElement();
  act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
  expect(liveStatus()).toHaveTextContent(/downwards.*batch 2/);
  fireEvent.click(screen.getByText("Reset"));
  expect(chart).toHaveAccessibleDescription(/upwards.*batch 1/);
});
