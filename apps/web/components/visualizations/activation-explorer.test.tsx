import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import ActivationExplorer from "./activation-explorer";

const plot = () => screen.getByRole("img", { name: /activation functions/i });
const described = (text: string) =>
  expect(plot()).toHaveAccessibleDescription(expect.stringContaining(text));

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
});
