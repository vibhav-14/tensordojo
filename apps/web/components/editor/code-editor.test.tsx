import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
