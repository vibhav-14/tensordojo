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
it("steps and resets the mixture, then starts a new batch from its initial fit", () => {
  vi.useFakeTimers();
  render(<GaussianEllipse />);
  fireEvent.click(screen.getByLabelText("Mixture fitting"));
  const plot = screen.getByRole("img");
  expect(plot).toHaveAccessibleDescription(/Log likelihood -6.1739/);
  const step = screen.getByRole("button", { name: "EM step" });
  fireEvent.click(step);
  expect(plot).toHaveAccessibleDescription(/Log likelihood -5.7603/);
  expect(liveStatus()).toBeEmptyDOMElement();
  act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
  expect(liveStatus()).toHaveTextContent(/Step 1 of 6/);
  fireEvent.click(screen.getByText("Reset"));
  expect(plot).toHaveAccessibleDescription(/Log likelihood -6.1739/);
  fireEvent.click(step);
  fireEvent.click(screen.getByLabelText("Two groups"));
  expect(plot).toHaveAccessibleDescription(/Step 0 of 6/);
  expect(screen.getAllByRole("row")).toHaveLength(10);
  for (let i = 0; i < 6; i++) fireEvent.click(step);
  expect(step).toHaveAttribute("aria-disabled", "true");
  step.focus();
  fireEvent.click(step);
  expect(step).toHaveFocus();
  expect(plot).toHaveAccessibleDescription(/Step 6 of 6/);
  fireEvent.click(screen.getByLabelText("Single Gaussian"));
  expect(screen.getByRole("img")).toHaveAccessibleName(/Gaussian samples/);
});
