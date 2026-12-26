import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RunDemo } from "./run-demo";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const answerAll = () => {
  for (let i = 0; i < 4; i++) act(() => void vi.advanceTimersByTime(300));
};

// Catches: the replay getting stuck, or claiming that the overflowing version passes.
it("fails on large logits, then passes once the line is added", () => {
  render(<RunDemo />);
  const button = screen.getByRole("button", { name: "Run the tests" });
  button.focus();
  fireEvent.click(button);
  answerAll();
  expect(screen.getAllByText("passed")).toHaveLength(3);
  expect(screen.getByText("Large logits")).toHaveTextContent("Large logitsfailed");
  expect(screen.getByRole("status")).toHaveTextContent("Large logits gave nan");

  fireEvent.click(screen.getByRole("button", { name: "Fix it and run again" }));
  expect(screen.getByLabelText("Example solution")).toHaveTextContent("z = z - z.max");
  answerAll();
  expect(screen.getAllByText("passed")).toHaveLength(4);
  // The same button all along: a keyboard user must not be thrown back to the top of the page.
  expect(button).toHaveFocus();
  expect(screen.getByRole("link", { name: "Solve it yourself" })).toHaveAttribute(
    "href",
    "/problems/stable-softmax",
  );
});
