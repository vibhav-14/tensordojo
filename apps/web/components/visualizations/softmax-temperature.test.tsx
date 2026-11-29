import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import SoftmaxTemperature from "./softmax-temperature";

const figure = () => screen.getByRole("figure", { name: "Probabilities" });
const described = (text: string) =>
  expect(figure()).toHaveAccessibleDescription(expect.stringContaining(text));
const logit = (n: number) => screen.getByRole("spinbutton", { name: `Logit ${n}` });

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

  // Catches: the point of the stable_softmax problem going unshown: the naive formula's NaN.
  it("shows the naive overflow and the stable fix for large logits", async () => {
    const user = userEvent.setup();
    render(<SoftmaxTemperature />);
    await user.clear(logit(1));
    await user.type(logit(1), "800");

    expect(screen.getByText(/naive formula would overflow here/i)).toBeInTheDocument();
    described("stable computation");

    await user.click(screen.getByRole("radio", { name: /naive/i }));
    expect(screen.getByText(/^Overflow:/)).toBeInTheDocument();
    described("every probability is NaN");
    expect(figure()).toHaveTextContent("NaN");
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
});
