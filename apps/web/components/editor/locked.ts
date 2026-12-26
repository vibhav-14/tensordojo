// The locked contest editor (Tensor Competes, phase D2): paste only what was copied from the
// contest editor, no drag-and-drop, and autocomplete limited to the language's keywords and the
// names already in the buffer. Practice editors share this code but never turn it on.
import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import type { ProgrammingLanguage } from "@tensordojo/shared";
import { type ClipMemory, normalizeLineEndings } from "./clip-memory";

/** What the locked editor refused. */
export type BlockedInput = "paste" | "drop";

/** What is worth logging about a refusal. */
export interface BlockedDetail {
  /** The length of a refused paste. */
  chars?: number;
  /** What was refused is part of the contest's own problem text. */
  fromProblem?: true;
  /** How many files were dropped; 0 for text. */
  files?: number;
}

// Reserved words only: builtins such as print or std::vector are not keywords.
const PYTHON_KEYWORDS = [
  "False",
  "None",
  "True",
  "and",
  "as",
  "assert",
  "async",
  "await",
  "break",
  "case",
  "class",
  "continue",
  "def",
  "del",
  "elif",
  "else",
  "except",
  "finally",
  "for",
  "from",
  "global",
  "if",
  "import",
  "in",
  "is",
  "lambda",
  "match",
  "nonlocal",
  "not",
  "or",
  "pass",
  "raise",
  "return",
  "try",
  "while",
  "with",
  "yield",
];

const CPP_KEYWORDS = [
  "alignas",
  "alignof",
  "auto",
  "bool",
  "break",
  "case",
  "catch",
  "char",
  "class",
  "const",
  "const_cast",
  "consteval",
  "constexpr",
  "constinit",
  "continue",
  "decltype",
  "default",
  "delete",
  "do",
  "double",
  "dynamic_cast",
  "else",
  "enum",
  "explicit",
  "extern",
  "false",
  "float",
  "for",
  "friend",
  "goto",
  "if",
  "inline",
  "int",
  "long",
  "mutable",
  "namespace",
  "new",
  "noexcept",
  "nullptr",
  "operator",
  "private",
  "protected",
  "public",
  "reinterpret_cast",
  "return",
  "short",
  "signed",
  "sizeof",
  "static",
  "static_assert",
  "static_cast",
  "struct",
  "switch",
  "template",
  "this",
  "throw",
  "true",
  "try",
  "typedef",
  "typename",
  "union",
  "unsigned",
  "using",
  "virtual",
  "void",
  "volatile",
  "while",
];

export const LANGUAGE_KEYWORDS: Record<ProgrammingLanguage, readonly string[]> = {
  python: PYTHON_KEYWORDS,
  cpp: CPP_KEYWORDS,
};

const IDENTIFIER = /[A-Za-z_][A-Za-z0-9_]*/g;
const WORD_BEFORE_CURSOR = /[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Everything the locked editor may suggest: the language's keywords and the identifiers in
 * `text`, deduplicated. Pass the buffer without the word being typed, so a half-typed name is
 * not offered back to itself.
 */
export function lockedCompletionOptions(language: ProgrammingLanguage, text: string): Completion[] {
  const keywords = new Set(LANGUAGE_KEYWORDS[language]);
  const identifiers = new Set(text.match(IDENTIFIER) ?? []);
  for (const keyword of keywords) identifiers.delete(keyword);
  return [
    ...[...keywords].map((label) => ({ label, type: "keyword" })),
    ...[...identifiers].map((label) => ({ label, type: "variable" })),
  ];
}

function lockedCompletionSource(language: ProgrammingLanguage) {
  return (context: CompletionContext): CompletionResult => {
    const word = context.matchBefore(WORD_BEFORE_CURSOR);
    const from = word?.from ?? context.pos;
    const doc = context.state.doc;
    const rest = doc.sliceString(0, from) + " " + doc.sliceString(context.pos);
    return { from, options: lockedCompletionOptions(language, rest), validFor: /^\w*$/ };
  };
}

/** A held-down Ctrl+V refuses the same text many times a second; that is one refusal. */
const REPEAT_MS = 1_000;

/**
 * Edits the browser would make by itself without a paste or drop event, such as Ctrl+Y (yank)
 * on macOS. CodeMirror handles real pastes and drops before the browser gets this far.
 */
const BROWSER_INSERTIONS: Record<string, BlockedInput> = {
  insertFromPaste: "paste",
  insertFromYank: "paste",
  insertFromDrop: "drop",
};

export interface LockedEditorOptions {
  language: ProgrammingLanguage;
  clips: ClipMemory;
  /** Whether `text` appears in the problem itself, so that refusing it can say so. */
  isProblemText?: (text: string) => boolean;
  /**
   * `detail` is null when the refusal says nothing about outside code: the contestant's own
   * selection dragged, or a paste without text. The contestant is told, but it is not logged.
   */
  onBlocked: (kind: BlockedInput, detail: BlockedDetail | null) => void;
}

/** The locked editor's extensions; see the file comment. */
export function lockedEditor({
  language,
  clips,
  isProblemText = () => false,
  onBlocked,
}: LockedEditorOptions): Extension {
  let copying = false;
  let draggingOwn = false;
  /** The selection when the middle button went down: on Linux that click pastes it. */
  let middleClicked: string | null = null;
  let lastRefused: { text: string; at: number } | null = null;

  const refusePaste = (text: string) => {
    const now = performance.now();
    const repeated = lastRefused?.text === text && now - lastRefused.at < REPEAT_MS;
    lastRefused = { text, at: now };
    if (repeated) return;
    if (text === "") onBlocked("paste", null);
    else {
      onBlocked("paste", {
        chars: text.length,
        ...(isProblemText(text) ? { fromProblem: true } : {}),
      });
    }
  };

  return [
    // Sees exactly the text CodeMirror puts on the clipboard. It also runs when a drag starts,
    // which leaves the clipboard alone, hence `copying`.
    EditorView.clipboardOutputFilter.of((text) => {
      if (copying) clips.remember(text);
      copying = false;
      return text;
    }),
    EditorView.domEventHandlers({
      copy() {
        copying = true;
        return false;
      },
      cut() {
        copying = true;
        return false;
      },
      dragstart() {
        copying = false;
        draggingOwn = true;
        return false;
      },
      dragend() {
        draggingOwn = false;
        return false;
      },
      mousedown(event, view) {
        const { from, to } = view.state.selection.main;
        middleClicked = event.button === 1 ? view.state.sliceDoc(from, to) : null;
        return false;
      },
      paste(event) {
        // Without clipboard data (a very old browser) the text cannot be checked, so it is refused.
        const text = event.clipboardData?.getData("text/plain") ?? "";
        const ownSelection = middleClicked === normalizeLineEndings(text);
        middleClicked = null;
        if (text !== "" && (ownSelection || clips.isOwn(text))) return false;
        event.preventDefault();
        refusePaste(text);
        return true;
      },
      drop(event) {
        event.preventDefault();
        const text = event.dataTransfer?.getData("text/plain") ?? "";
        onBlocked(
          "drop",
          draggingOwn
            ? null
            : {
                files: event.dataTransfer?.files.length ?? 0,
                ...(text !== "" && isProblemText(text) ? { fromProblem: true } : {}),
              },
        );
        draggingOwn = false;
        return true;
      },
      beforeinput(event) {
        const kind = BROWSER_INSERTIONS[event.inputType];
        if (!kind) return false;
        event.preventDefault();
        onBlocked(kind, null);
        return true;
      },
    }),
    // CodeMirror already sets these; restated so a future default cannot switch them back on.
    EditorView.contentAttributes.of({
      spellcheck: "false",
      autocorrect: "off",
      autocapitalize: "off",
      writingsuggestions: "false",
    }),
    // `override` replaces every other source, including the language's snippets. The list opens
    // on Ctrl+Space only, with nothing selected and no fuzzy matches, so Enter stays a new line
    // until the user picks an entry: it must never change code by itself.
    autocompletion({
      override: [lockedCompletionSource(language)],
      icons: false,
      activateOnTyping: false,
      selectOnOpen: false,
      filterStrict: true,
    }),
  ];
}
