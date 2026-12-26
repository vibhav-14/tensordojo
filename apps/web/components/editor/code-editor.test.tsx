import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CodeEditorImpl from "./code-editor-impl";
import { EDITOR_EXIT_HINT } from "./code-editor";

const noop = () => {};

describe("CodeEditor", () => {
  // Tab indents, so without this hint a screen-reader user is trapped in the editor.
  it("describes how to leave the editor with the keyboard", () => {
    render(<CodeEditorImpl value="x = 1" onChange={noop} ariaLabel="Solution code" />);
    expect(screen.getByRole("textbox", { name: "Solution code" })).toHaveAccessibleDescription(
      EDITOR_EXIT_HINT,
    );
  });

  // Rebuilding would drop the user's cursor, selection and undo history.
  it("updates its label without rebuilding the editor", () => {
    const { rerender, container } = render(
      <CodeEditorImpl value="x = 1" onChange={noop} ariaLabel="Solution code" />,
    );
    const editor = container.querySelector(".cm-editor");

    rerender(<CodeEditorImpl value="x = 1" onChange={noop} ariaLabel="Solution for problem 2" />);

    expect(container.querySelector(".cm-editor")).toBe(editor);
    expect(screen.getByRole("textbox", { name: "Solution for problem 2" })).toBeInTheDocument();
  });
});

/** A paste of outside text, as the browser fires it. */
function pasteInto(editor: HTMLElement, text: string) {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: { getData: () => text } });
  act(() => {
    editor.dispatchEvent(event);
  });
}

describe("CodeEditor outside a contest", () => {
  // Catches: the contest lock leaking into practice, where pasting and the editor's normal
  // behaviour must stay exactly as they were.
  it("accepts pasted text and offers no autocomplete", async () => {
    const onChange = vi.fn();
    const { container } = render(
      <CodeEditorImpl value="" onChange={onChange} ariaLabel="Solution code" />,
    );
    const editor = screen.getByRole("textbox", { name: "Solution code" });

    pasteInto(editor, "print(1)");

    expect(onChange).toHaveBeenLastCalledWith("print(1)");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(container.querySelector(".cm-tooltip-autocomplete")).toBeNull();
    expect(editor).not.toHaveAttribute("aria-autocomplete");
  });
});

describe("CodeEditor in a contest", () => {
  // Catches: a refused paste failing silently (the contestant does not know why nothing
  // happened) or never reaching the integrity log.
  it("refuses an outside paste, says why, and reports it", () => {
    const onChange = vi.fn();
    const onBlockedInput = vi.fn();
    render(
      <CodeEditorImpl
        value="x = 1"
        onChange={onChange}
        ariaLabel="Solution code"
        locked
        onBlockedInput={onBlockedInput}
      />,
    );

    pasteInto(screen.getByRole("textbox", { name: "Solution code" }), "import os");

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Pasting is off during the contest, except for code you copied from the contest editor.",
    );
    expect(onBlockedInput).toHaveBeenCalledWith("paste", { chars: 9 });
  });

  // Catches: the lock staying on after the contest ends, or the editor being rebuilt (and
  // the contestant's undo history lost) when it lifts.
  it("lifts the lock in place when it is turned off", () => {
    const onChange = vi.fn();
    const { rerender, container } = render(
      <CodeEditorImpl value="" onChange={onChange} ariaLabel="Solution code" locked />,
    );
    const editor = container.querySelector(".cm-editor");

    rerender(<CodeEditorImpl value="" onChange={onChange} ariaLabel="Solution code" />);
    pasteInto(screen.getByRole("textbox", { name: "Solution code" }), "y = 2");

    expect(container.querySelector(".cm-editor")).toBe(editor);
    expect(onChange).toHaveBeenLastCalledWith("y = 2");
  });

  // Catches: the lock costing keyboard or screen-reader users their way out of the editor.
  it("keeps the label and the keyboard exit hint", () => {
    render(<CodeEditorImpl value="" onChange={noop} ariaLabel="Solution code" locked />);
    expect(screen.getByRole("textbox", { name: "Solution code" })).toHaveAccessibleDescription(
      EDITOR_EXIT_HINT,
    );
  });
});
