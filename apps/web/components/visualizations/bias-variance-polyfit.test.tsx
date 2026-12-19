import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import BiasVariancePolyfit from "./bias-variance-polyfit";
import { liveStatus } from "./testing";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";

afterEach(() => {
  vi.useRealTimers();
});

it("updates the fit immediately but announces only the last degree in a burst", () => {
  vi.useFakeTimers();
  render(<BiasVariancePolyfit />);
  const slider = screen.getByRole("slider");
  fireEvent.change(slider, { target: { value: "5" } });
  act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS - 1));
  fireEvent.change(slider, { target: { value: "7" } });
  expect(screen.getByRole("img")).toHaveAccessibleDescription(/Degree 7, sample batch 1/);
  act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS - 1));
  expect(liveStatus()).toBeEmptyDOMElement();
  act(() => vi.advanceTimersByTime(1));
  expect(liveStatus()).toHaveTextContent("Degree 7, sample batch 1");

  fireEvent.click(screen.getByRole("button", { name: "Resample training sets" }));
  expect(screen.getByRole("img")).toHaveAccessibleDescription(/Degree 7, sample batch 2/);
  act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
  expect(liveStatus()).toHaveTextContent("Degree 7, sample batch 2");
});
