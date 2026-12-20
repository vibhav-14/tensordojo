import { currentCompletions, startCompletion } from "@codemirror/autocomplete";
import { python } from "@codemirror/lang-python";
import { EditorSelection, EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createClipMemory,
  LANGUAGE_KEYWORDS,
  lockedCompletionOptions,
  lockedEditor,
  normalizeLineEndings,
} from "./locked";

const views: EditorView[] = [];
afterEach(() => {
  for (const view of views.splice(0)) view.destroy();
});

function lockedView(doc: string) {
  const onBlocked = vi.fn();
  const view = new EditorView({
    parent: document.body,
    state: EditorState.create({
      doc,
      extensions: [
        python(),
        lockedEditor({ language: "python", clips: createClipMemory(), onBlocked }),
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

  // Catches: a paste with no readable clipboard slipping through unchecked.
  it("refuses a paste whose text it cannot read", () => {
    const { view, onBlocked } = lockedView("x = 1");
    const event = new Event("paste", { bubbles: true, cancelable: true });
    view.contentDOM.dispatchEvent(event);

    expect(view.state.doc.toString()).toBe("x = 1");
    expect(onBlocked).toHaveBeenCalledWith("paste", { chars: 0 });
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
