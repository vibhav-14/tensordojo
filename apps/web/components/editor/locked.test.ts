import { completionStatus, currentCompletions, startCompletion } from "@codemirror/autocomplete";
import { defaultKeymap } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { EditorSelection, EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createClipMemory, MAX_REMEMBERED_COPIES, normalizeLineEndings } from "./clip-memory";
import {
  LANGUAGE_KEYWORDS,
  lockedCompletionOptions,
  lockedEditor,
  type LockedEditorOptions,
} from "./locked";

const views: EditorView[] = [];
afterEach(() => {
  for (const view of views.splice(0)) view.destroy();
});

function lockedView(doc: string, options: Partial<LockedEditorOptions> = {}) {
  const onBlocked = vi.fn();
  const view = new EditorView({
    parent: document.body,
    state: EditorState.create({
      doc,
      extensions: [
        python(),
        keymap.of(defaultKeymap),
        lockedEditor({ language: "python", clips: createClipMemory(), onBlocked, ...options }),
      ],
    }),
  });
  views.push(view);
  return { view, onBlocked };
}

/** A paste as the browser fires it, carrying `text` on its clipboard. */
function paste(view: EditorView, text: string) {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", {
    value: { getData: (type: string) => (type === "text/plain" ? text : "") },
  });
  view.contentDOM.dispatchEvent(event);
  return event;
}

/** A copy or cut of the editor's selection; returns what landed on the clipboard. */
function copy(view: EditorView, type: "copy" | "cut" = "copy"): string {
  let copied = "";
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", {
    value: { clearData() {}, setData: (_: string, text: string) => (copied = text) },
  });
  view.contentDOM.dispatchEvent(event);
  return copied;
}

const KEY_CODES = { Enter: 13, Space: 32, ArrowDown: 40 } as const;

/** One key press; Space is pressed with Control, which is what asks for completions. */
function press(view: EditorView, key: keyof typeof KEY_CODES) {
  view.contentDOM.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: key === "Space" ? " " : key,
      code: key,
      keyCode: KEY_CODES[key],
      ctrlKey: key === "Space",
      bubbles: true,
      cancelable: true,
    }),
  );
}

/** One drag event carrying no files, as the browser fires it on the editor. */
function drag(view: EditorView, type: "dragstart" | "dragend" | "drop") {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", {
    value: { files: [], getData: () => "a = 1", setData() {}, clearData() {} },
  });
  view.contentDOM.dispatchEvent(event);
}

function select(view: EditorView, from: number, to: number) {
  view.focus();
  view.dispatch({ selection: EditorSelection.range(from, to) });
}

describe("the locked editor's paste guard", () => {
  // Catches: the guard blocking a contestant's own copy-and-paste, the one paste the contest
  // allows, including after Windows turned its line endings into CRLF on the clipboard.
  it.each([
    { name: "as copied", toClipboard: (text: string) => text },
    { name: "with CRLF line endings", toClipboard: (text: string) => text.replace(/\n/g, "\r\n") },
  ])("lets text copied from the editor paste back $name", ({ toClipboard }) => {
    const { view, onBlocked } = lockedView("def f(x):\n    return x\n");
    select(view, 0, 22);
    const copied = copy(view);
    expect(copied).toBe("def f(x):\n    return x");

    view.dispatch({ selection: EditorSelection.cursor(view.state.doc.length) });
    paste(view, toClipboard(copied));

    expect(view.state.doc.toString()).toBe("def f(x):\n    return x\ndef f(x):\n    return x");
    expect(view.state.doc.lines).toBe(4);
    expect(onBlocked).not.toHaveBeenCalled();
  });

  // Catches: cut being treated differently from copy, so moving one's own code is blocked.
  it("lets text cut from the editor paste back", () => {
    const { view } = lockedView("a = 1\nb = 2");
    select(view, 0, 5);
    const cut = copy(view, "cut");
    expect(view.state.doc.toString()).toBe("\nb = 2");

    view.dispatch({ selection: EditorSelection.cursor(view.state.doc.length) });
    paste(view, cut);

    expect(view.state.doc.toString()).toBe("\nb = 2a = 1");
  });

  // Catches: the core rule failing, so code from another tab or an AI tool pastes in.
  it("refuses text from outside the editor and reports it", () => {
    const { view, onBlocked } = lockedView("x = 1");
    select(view, 0, 5);
    copy(view);

    const event = paste(view, "def solve():\n    return 42");

    expect(view.state.doc.toString()).toBe("x = 1");
    expect(event.defaultPrevented).toBe(true);
    expect(onBlocked).toHaveBeenCalledWith("paste", { chars: 26 });
  });

  // Catches: a paste with no readable clipboard slipping through unchecked, or an empty one
  // being logged as if it were outside code.
  it("refuses a paste whose text it cannot read", () => {
    const { view, onBlocked } = lockedView("x = 1");
    const event = new Event("paste", { bubbles: true, cancelable: true });
    view.contentDOM.dispatchEvent(event);

    expect(view.state.doc.toString()).toBe("x = 1");
    expect(onBlocked).toHaveBeenCalledWith("paste", null);
  });

  // Catches: starting a drag replacing the remembered copy, so the contestant's own paste is
  // refused and logged. CodeMirror runs the same clipboard filter for both.
  it("still accepts the last copy after a selection was dragged", () => {
    const { view, onBlocked } = lockedView("a = 1\nb = 2");
    select(view, 0, 5);
    const copied = copy(view);
    select(view, 6, 11);
    drag(view, "dragstart");
    drag(view, "dragend");

    view.dispatch({ selection: EditorSelection.cursor(11) });
    paste(view, copied);

    expect(view.state.doc.toString()).toBe("a = 1\nb = 2a = 1");
    expect(onBlocked).not.toHaveBeenCalled();
  });

  // Catches: a middle click on Linux, which pastes the selection without a copy, being refused.
  it("accepts a middle-click paste of the editor's own selection only", () => {
    const { view, onBlocked } = lockedView("a = 1\n");
    const middleClick = () =>
      view.contentDOM.dispatchEvent(new MouseEvent("mousedown", { button: 1, bubbles: true }));
    select(view, 0, 5);
    middleClick();
    view.dispatch({ selection: EditorSelection.cursor(6) });
    paste(view, "a = 1");
    expect(view.state.doc.toString()).toBe("a = 1\na = 1");

    select(view, 0, 5);
    middleClick();
    paste(view, "outside");
    expect(view.state.doc.toString()).toBe("a = 1\na = 1");
    expect(onBlocked).toHaveBeenCalledOnce();
  });

  // Catches: holding Ctrl+V filling the log with one entry per key repeat, or hiding a second,
  // different paste.
  it("reports a repeated refusal once", () => {
    const { view, onBlocked } = lockedView("");
    for (let i = 0; i < 5; i++) paste(view, "x = 1");
    paste(view, "y = 22");
    expect(onBlocked.mock.calls).toEqual([
      ["paste", { chars: 5 }],
      ["paste", { chars: 6 }],
    ]);
  });

  // Catches: the statement's sample input looking like outside code in the log.
  it("says when a refused paste is the problem's own text", () => {
    const { view, onBlocked } = lockedView("", { isProblemText: (text) => text === "3 4" });
    paste(view, "3 4");
    expect(view.state.doc.toString()).toBe("");
    expect(onBlocked).toHaveBeenCalledWith("paste", { chars: 3, fromProblem: true });
  });

  // Catches: text arriving by a browser edit command with no paste event, such as Ctrl+Y on
  // macOS bringing back text killed in another field.
  it.each(["insertFromYank", "insertFromPaste", "insertFromDrop"])("refuses %s", (inputType) => {
    const { view, onBlocked } = lockedView("x = 1");
    const event = new InputEvent("beforeinput", { inputType, bubbles: true, cancelable: true });
    view.contentDOM.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(onBlocked).toHaveBeenCalledWith(expect.any(String), null);
  });

  // Catches: a reload making the contestant's own copy look foreign, or the copied code itself
  // being written to storage.
  it("remembers a copy across a reload without storing its text", () => {
    createClipMemory("clip-test").remember("secret_name = 1");
    const reloaded = createClipMemory("clip-test");
    expect(reloaded.isOwn("secret_name = 1")).toBe(true);
    expect(reloaded.isOwn("secret_name = 2")).toBe(false);
    expect(createClipMemory("other-contest").isOwn("secret_name = 1")).toBe(false);
    expect(localStorage.getItem("clip-test")).not.toContain("secret");
  });

  // Catches: an honest paste being refused, and logged, because it was copied in another tab of
  // the contest after this one last looked, or came from the system's clipboard history.
  it("knows recent copies, those of another tab included", () => {
    const here = createClipMemory("clip-tabs");
    const there = createClipMemory("clip-tabs");
    here.remember("first");
    expect(there.isOwn("first")).toBe(true);
    there.remember("second");
    expect(here.isOwn("second")).toBe(true);
    expect(here.isOwn("first")).toBe(true);

    for (let i = 0; i < MAX_REMEMBERED_COPIES; i++) there.remember(`later ${i}`);
    expect(createClipMemory("clip-tabs").isOwn("first")).toBe(false);
  });

  // Catches: blocked or damaged storage breaking the contestant's own paste.
  it("works without usable storage", () => {
    localStorage.setItem("clip-damaged", "{not json");
    const clips = createClipMemory("clip-damaged");
    expect(clips.isOwn("a")).toBe(false);
    const blocked = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    clips.remember("a");
    blocked.mockRestore();
    expect(clips.isOwn("a")).toBe(true);
  });

  // Catches: the guard comparing raw text, so "\r\n" and "\n" copies would not match.
  it("compares copies with normalised line endings", () => {
    const clips = createClipMemory();
    expect(clips.isOwn("a")).toBe(false);
    clips.remember("a\r\nb\rc");
    expect(clips.isOwn("a\nb\nc")).toBe(true);
    expect(clips.isOwn("a\nb\nc\n")).toBe(false);
    expect(normalizeLineEndings("1\r\n2\r3\n")).toBe("1\n2\n3\n");
  });
});

describe("the locked editor's drop guard", () => {
  // Catches: dragging code from another window, or a file, into the editor.
  it.each([
    { name: "text", files: [] as unknown[], detail: { files: 0 } },
    { name: "a file", files: [new File(["print(1)"], "a.py")], detail: { files: 1 } },
  ])("refuses dropped $name", ({ files, detail }) => {
    const { view, onBlocked } = lockedView("x = 1");
    const event = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "dataTransfer", {
      value: { files, getData: () => "import os", types: ["text/plain"] },
    });

    view.contentDOM.dispatchEvent(event);

    expect(view.state.doc.toString()).toBe("x = 1");
    expect(event.defaultPrevented).toBe(true);
    expect(onBlocked).toHaveBeenCalledWith("drop", detail);
  });
});

describe("dragging the editor's own selection", () => {
  // Catches: an honest drag inside the editor being logged like a drop from outside, or a drag
  // that ended elsewhere excusing the next drop from outside.
  it("is refused but not reported, and only until the drag ends", () => {
    const { view, onBlocked } = lockedView("a = 1\n");
    select(view, 0, 5);
    drag(view, "dragstart");
    drag(view, "drop");
    drag(view, "dragstart");
    drag(view, "dragend");
    drag(view, "drop");

    expect(view.state.doc.toString()).toBe("a = 1\n");
    expect(onBlocked.mock.calls).toEqual([
      ["drop", null],
      ["drop", { files: 0 }],
    ]);
  });
});

describe("the locked editor's autocomplete", () => {
  // Catches: suggestions beyond keywords and the buffer's own names (builtins, snippets,
  // other languages' keywords), which would hand contestants code they did not write.
  it("offers only the language's keywords and the buffer's identifiers", () => {
    const python = lockedCompletionOptions("python", "def total(prices):\n    return sum(prices)");
    const labels = python.map((o) => o.label);
    expect(labels).toEqual(expect.arrayContaining(["def", "return", "lambda", "total", "prices"]));
    expect(labels).toContain("sum");
    expect(labels).not.toContain("print");
    expect(labels).not.toContain("nullptr");
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).toHaveLength(LANGUAGE_KEYWORDS.python.length + 3);

    const cpp = lockedCompletionOptions("cpp", "int main() { return 0; }").map((o) => o.label);
    expect(cpp).toEqual(expect.arrayContaining(["nullptr", "int", "main"]));
    expect(cpp).not.toContain("def");
  });

  // Catches: Enter rewriting correct code. With CodeMirror's defaults the popup opens while
  // typing with its first entry selected, so "import re" + Enter became "import return" and
  // "import math" + Enter became "import match".
  it.each(["import re", "import math"])("leaves %s alone when Enter follows it", async (line) => {
    const { view } = lockedView("");
    view.focus();
    for (const char of line) {
      const at = view.state.selection.main.head;
      view.dispatch({
        changes: { from: at, insert: char },
        selection: { anchor: at + 1 },
        userEvent: "input.type",
      });
    }
    // Long enough for a popup that opens on typing (100 ms) to open and take keys (75 ms more).
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(completionStatus(view.state)).toBeNull();
    press(view, "Enter");
    expect(view.state.doc.toString()).toBe(`${line}\n`);

    // Asked for, the list opens with nothing selected, so Enter is still a new line.
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: line },
      selection: { anchor: line.length },
    });
    press(view, "Space");
    await new Promise((resolve) => setTimeout(resolve, 400));
    press(view, "Enter");
    expect(view.state.doc.toString()).toBe(`${line}\n`);
  });

  // Catches: the list being unusable once nothing is preselected.
  it("inserts the entry the user picks with the arrow keys", async () => {
    const { view } = lockedView("prices = []\npri");
    view.focus();
    view.dispatch({ selection: EditorSelection.cursor(view.state.doc.length) });
    press(view, "Space");
    await vi.waitFor(() => expect(completionStatus(view.state)).toBe("active"));
    await new Promise((resolve) => setTimeout(resolve, 100));
    press(view, "ArrowDown");
    press(view, "Enter");
    expect(view.state.doc.toString()).toBe("prices = []\nprices");
  });

  // Catches: the language's own sources (Python's builtins and snippets) still being active
  // next to ours in a real editor.
  it("replaces the language's completion sources in the editor", async () => {
    const { view } = lockedView("prices = []\npr");
    view.focus();
    view.dispatch({ selection: EditorSelection.cursor(view.state.doc.length) });

    startCompletion(view);

    await vi.waitFor(() => expect(currentCompletions(view.state).length).toBeGreaterThan(0));
    const options = currentCompletions(view.state);
    expect(options.map((o) => o.label)).toContain("prices");
    expect(options.map((o) => o.label)).not.toContain("print");
    expect(options.every((o) => o.detail === undefined && o.apply === undefined)).toBe(true);
  });
});
