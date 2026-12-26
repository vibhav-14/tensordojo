import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { NumberGrid } from "./number-grid";

const CELLS = [{ key: "x", label: "x component" }] as const;

function Harness({ initial = 2 }: { initial?: number }) {
  const [x, setX] = useState(initial);
  return (
    <>
      <NumberGrid
        legend="Vector"
        hint="From −3 to 3."
        cells={CELLS}
        values={{ x }}
        onCommit={(_key, value) => setX(value)}
        limit={3}
        step={0.1}
      />
      <output aria-label="value in use">{String(x)}</output>
      <button onClick={() => setX(1)}>Preset</button>
    </>
  );
}

const box = () => screen.getByRole("spinbutton", { name: "x component" });
const inUse = () => screen.getByLabelText("value in use");

describe("NumberGrid", () => {
  // Catches: the box rewriting text that already parses while the reader is still typing. "-0"
  // is the number 0 and "1.0" the number 1, so rewriting them loses the minus sign or the
  // decimals, and −0.5 can never be typed.
  it.each([
    ["-0.5", -0.5],
    ["1.05", 1.05],
    ["-2", -2],
  ])("accepts %s typed one key at a time", async (text, value) => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.clear(box());
    await user.type(box(), text);
    expect(box()).toHaveValue(value);
    expect(inUse()).toHaveTextContent(String(value));
  });

  // Catches: a preset or a drag that leaves the old typed text in the box.
  it("shows a value set from outside after typing", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.clear(box());
    await user.type(box(), "0.5");
    await user.click(screen.getByRole("button", { name: "Preset" }));
    expect(box()).toHaveValue(1);
  });

  // Catches: "-0" reaching the maths and being shown as "−0".
  it("commits a typed minus zero as zero", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.clear(box());
    await user.type(box(), "-0");
    expect(inUse()).toHaveTextContent(/^0$/);
  });
});
