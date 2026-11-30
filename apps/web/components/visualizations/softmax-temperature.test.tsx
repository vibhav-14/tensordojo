import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ANNOUNCE_DELAY_MS } from "./use-announcer";
import SoftmaxTemperature from "./softmax-temperature";
import { liveStatus as status } from "./testing";

const figure = () => screen.getByRole("figure", { name: "Probabilities" });
const described = (text: string) =>
  expect(figure()).toHaveAccessibleDescription(expect.stringContaining(text));
const logit = (n: number) => screen.getByRole("spinbutton", { name: `Logit ${n}` });

afterEach(() => {
  vi.useRealTimers();
});

describe("SoftmaxTemperature", () => {
  it("describes the default distribution", () => {
    render(<SoftmaxTemperature />);
    // softmax([2, 1, 0.5, -1]) = [0.609, 0.224, 0.136, 0.030]
    described("logit 1 (value 2.00) has the largest probability, 0.609");
  });

  // Catches: the summary not following the temperature or an edited logit.
  it("updates the description when a logit and the temperature change", async () => {
    const user = userEvent.setup();
    render(<SoftmaxTemperature />);
    await user.clear(logit(3));
    await user.type(logit(3), "4");
    // softmax([2, 1, 4, -1]) gives 0.839 for the 4
    described("logit 3 (value 4.00) has the largest probability, 0.839");

    fireEvent.change(screen.getByRole("slider", { name: "Temperature T" }), {
      target: { value: "3" },
    });
    described("Temperature 3.0");
    described("flattens");
  });

  // Catches: the point of the stable_softmax problem going unshown, and the summary claiming
  // every probability is NaN when only the overflowed entry is (the finite ones become 0).
  it("shows the naive overflow and the stable fix for large logits", async () => {
    const user = userEvent.setup();
    render(<SoftmaxTemperature />);
    await user.clear(logit(1));
    await user.type(logit(1), "800");

    expect(screen.getByText(/naive formula would overflow here/i)).toBeInTheDocument();
    described("stable computation");

    await user.click(screen.getByRole("radio", { name: /naive/i }));
    expect(screen.getByText(/^Overflow:/)).toBeInTheDocument();
    // naive softmax([800, 1, 0.5, -1]) = [NaN, 0, 0, 0]
    described("1 of 4 probabilities is NaN");
    described("the other 3 are 0");
    expect(figure()).not.toHaveAccessibleDescription(expect.stringContaining("every probability"));
    expect(figure()).toHaveTextContent("NaN");
  });

  // Catches: a naive sum that underflowed to 0 going unflagged while the summary still says the
  // probabilities sum to 1. Every logit at -800 is below exp's underflow point (about -745).
  it("shows the naive underflow when every logit is very negative", async () => {
    const user = userEvent.setup();
    render(<SoftmaxTemperature />);
    for (let n = 1; n <= 4; n++) {
      await user.clear(logit(n));
      await user.type(logit(n), "-800");
    }
    expect(screen.getByText(/naive formula would underflow here/i)).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: /naive/i }));
    expect(screen.getByText(/^Underflow:/)).toBeInTheDocument();
    described("every exp(z / T) underflows to 0");
    described("all 4 probabilities are NaN");
    expect(figure()).not.toHaveAccessibleDescription(expect.stringContaining("sum to 1"));
  });

  // Catches: the 3 to 6 logit limits not enforced.
  it("keeps between three and six logits", async () => {
    const user = userEvent.setup();
    render(<SoftmaxTemperature />);
    const add = screen.getByRole("button", { name: "Add logit" });
    await user.click(add);
    await user.click(add);
    expect(screen.getAllByRole("spinbutton")).toHaveLength(6);
    expect(add).toBeDisabled();

    for (let i = 0; i < 3; i++) {
      await user.click(screen.getByRole("button", { name: "Remove logit 1" }));
    }
    expect(screen.getAllByRole("spinbutton")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Remove logit 1" })).toBeDisabled();
  });

  // Catches: rows keyed by position, which hand the removed row's input (and its focus or
  // half-typed text) to its neighbour instead of removing it.
  it("removes the row itself, not the last input", async () => {
    const user = userEvent.setup();
    render(<SoftmaxTemperature />);
    const second = logit(2);
    await user.click(screen.getByRole("button", { name: "Remove logit 1" }));
    expect(logit(1)).toBe(second);
    expect(logit(1)).toHaveValue(1);
  });

  // Catches: a half-typed or empty box turning into NaN probabilities or a crash.
  it("flags a box that holds no number and keeps using its last value", async () => {
    const user = userEvent.setup();
    render(<SoftmaxTemperature />);
    await user.clear(logit(1));
    expect(logit(1)).toHaveAttribute("aria-invalid", "true");
    expect(logit(1)).toHaveAccessibleDescription(expect.stringContaining("Enter a number"));
    described("value 2.00");

    await user.tab();
    expect(logit(1)).toHaveValue(2);
    expect(logit(1)).not.toHaveAttribute("aria-invalid");
  });

  // Catches: adding a logit or switching computation changing the result silently for a
  // screen-reader user; and slider drags flooding the live region.
  it("announces discrete changes once they settle, but not slider moves", () => {
    vi.useFakeTimers();
    render(<SoftmaxTemperature />);
    fireEvent.change(screen.getByRole("slider", { name: "Temperature T" }), {
      target: { value: "2" },
    });
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(status()).toBeEmptyDOMElement();

    fireEvent.click(screen.getByRole("button", { name: "Add logit" }));
    expect(status()).toBeEmptyDOMElement();
    act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(status()).toHaveTextContent("the 5 probabilities sum to 1");
  });
});
