"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Compartment, EditorState, Prec } from "@codemirror/state";
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import {
  HighlightStyle,
  bracketMatching,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { cpp } from "@codemirror/lang-cpp";
import { python } from "@codemirror/lang-python";
import type { ProgrammingLanguage } from "@tensordojo/shared";
import { tags as t } from "@lezer/highlight";
import { EDITOR_EXIT_HINT, type CodeEditorProps } from "./code-editor";
import { createClipMemory } from "./clip-memory";
import { lockedEditor, type BlockedInput } from "./locked";

/** How long the note about a refused paste or drop stays on screen. */
const BLOCKED_NOTICE_MS = 5_000;

const BLOCKED_NOTICES: Record<BlockedInput, string> = {
  paste: "Pasting is off during the contest, except for code you copied from the contest editor.",
  drop: "Dragging text or files into the editor is off during the contest.",
};

// Every colour is a design-token CSS variable, so a theme flip restyles the editor live
// without reconfiguring CodeMirror.
const tokenTheme = EditorView.theme({
  "&": {
    height: "100%",
    color: "var(--fg)",
    backgroundColor: "var(--code-bg)",
    fontSize: "13.5px",
  },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.65", overflow: "auto" },
  ".cm-content": { caretColor: "var(--accent)", padding: "10px 0" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--accent)", borderLeftWidth: "2px" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground":
    { backgroundColor: "var(--editor-selection)" },
  ".cm-gutters": {
    backgroundColor: "var(--code-bg)",
    color: "var(--fg-subtle)",
    border: "none",
    borderRight: "1px solid var(--border)",
  },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 12px 0 14px" },
  ".cm-activeLine": { backgroundColor: "var(--editor-active-line)" },
  ".cm-activeLineGutter": { backgroundColor: "var(--editor-active-line)", color: "var(--fg)" },
  "&.cm-focused .cm-matchingBracket": {
    backgroundColor: "var(--accent-soft)",
    outline: "1px solid var(--accent)",
  },
  "&.cm-focused .cm-nonmatchingBracket": { outline: "1px solid var(--danger)" },
});

const tokenHighlight = HighlightStyle.define([
  {
    tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword],
    color: "var(--syntax-keyword)",
  },
  { tag: [t.string, t.special(t.string)], color: "var(--syntax-string)" },
  { tag: [t.number, t.integer, t.float], color: "var(--syntax-number)" },
  { tag: [t.bool, t.null, t.self, t.atom], color: "var(--syntax-constant)" },
  { tag: [t.comment, t.lineComment], color: "var(--syntax-comment)", fontStyle: "italic" },
  {
    tag: [
      t.function(t.variableName),
      t.function(t.definition(t.variableName)),
      t.definition(t.className),
    ],
    color: "var(--syntax-function)",
  },
  { tag: [t.operator, t.punctuation, t.bracket], color: "var(--syntax-operator)" },
  { tag: t.className, color: "var(--syntax-function)" },
]);

const LANGUAGE_SUPPORT = { python, cpp } satisfies Record<ProgrammingLanguage, unknown>;

export default function CodeEditorImpl({
  value,
  onChange,
  readOnly = false,
  onRun,
  onSubmit,
  ariaLabel,
  language = "python",
  locked = false,
  exitHint = EDITOR_EXIT_HINT,
  clips,
  isProblemText,
  onBlockedInput,
  autoFocus = false,
  focusRef,
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const readOnlyCompartment = useRef(new Compartment());
  const labelCompartment = useRef(new Compartment());
  const languageCompartment = useRef(new Compartment());
  const lockedCompartment = useRef(new Compartment());
  // Lives as long as the editor, so a copy still pastes after the language changes.
  const ownClips = useRef(createClipMemory());
  // `seq` restarts the timer, and has the note announced again, when the same input is refused
  // twice in a row.
  const [notice, setNotice] = useState<{ kind: BlockedInput; seq: number } | null>(null);
  const hintId = useId();
  // Tab indents inside the editor, so screen-reader users need to hear how to leave it.
  const contentAttributes = (label: string) =>
    EditorView.contentAttributes.of({ "aria-label": label, "aria-describedby": hintId });
  // Latest callbacks, read by the keymap so the editor is never rebuilt when a handler changes.
  const handlers = useRef({ onChange, onRun, onSubmit, isProblemText, onBlockedInput });
  useEffect(() => {
    handlers.current = { onChange, onRun, onSubmit, isProblemText, onBlockedInput };
  });
  const lockedExtension = (on: boolean, lang: typeof language) =>
    on
      ? lockedEditor({
          language: lang,
          clips: clips ?? ownClips.current,
          isProblemText: (text) => handlers.current.isProblemText?.(text) ?? false,
          onBlocked: (kind, detail) => {
            setNotice((previous) => ({ kind, seq: (previous?.seq ?? 0) + 1 }));
            if (detail) handlers.current.onBlockedInput?.(kind, detail);
          },
        })
      : [];

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const runKeys = Prec.highest(
      keymap.of([
        { key: "Mod-Enter", run: () => (handlers.current.onRun?.(), true) },
        { key: "Shift-Mod-Enter", run: () => (handlers.current.onSubmit?.(), true) },
      ]),
    );

    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          runKeys,
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          indentUnit.of("    "),
          EditorState.tabSize.of(4),
          languageCompartment.current.of(LANGUAGE_SUPPORT[language]()),
          syntaxHighlighting(tokenHighlight),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          tokenTheme,
          readOnlyCompartment.current.of(EditorState.readOnly.of(readOnly)),
          labelCompartment.current.of(contentAttributes(ariaLabel)),
          lockedCompartment.current.of(lockedExtension(locked, language)),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) handlers.current.onChange(update.state.doc.toString());
          }),
        ],
      }),
    });
    viewRef.current = view;
    if (focusRef) focusRef.current = () => view.focus();
    if (autoFocus) view.focus();
    return () => {
      if (focusRef) focusRef.current = null;
      view.destroy();
      viewRef.current = null;
    };
    // Created once per mount; value, readOnly, ariaLabel, language and locked sync through the
    // effects below.
  }, []);

  // Controlled value: only push changes that did not come from the editor itself.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    }
  }, [value]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: readOnlyCompartment.current.reconfigure(EditorState.readOnly.of(readOnly)),
    });
  }, [readOnly]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: labelCompartment.current.reconfigure(contentAttributes(ariaLabel)),
    });
  }, [ariaLabel]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: languageCompartment.current.reconfigure(LANGUAGE_SUPPORT[language]()),
    });
  }, [language]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: lockedCompartment.current.reconfigure(lockedExtension(locked, language)),
    });
  }, [locked, language]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), BLOCKED_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div className="relative h-full min-h-0 w-full">
      <span id={hintId} className="sr-only">
        {exitHint}
      </span>
      <div ref={hostRef} className="h-full min-h-0 w-full overflow-hidden" />
      {/* Present from the start in a locked editor, so screen readers announce what appears. */}
      {locked ? (
        <div
          role="status"
          className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-end"
        >
          {notice ? (
            <p
              key={notice.seq}
              className="rounded-md border border-border bg-surface px-3 py-2 text-sm shadow-sm"
            >
              {BLOCKED_NOTICES[notice.kind]}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
