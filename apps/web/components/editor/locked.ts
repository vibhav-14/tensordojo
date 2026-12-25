// The locked contest editor (Tensor Competes, phase D2): paste only what was copied from this
// editor, no drag-and-drop, and autocomplete limited to the language's keywords and the names
// already in the buffer. Practice editors never load any of this.
import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import type { ProgrammingLanguage } from "@tensordojo/shared";

/** What the locked editor refused. */
export type BlockedInput = "paste" | "drop";

/** Windows and old Mac line endings become "\n", so a copy compares equal after the clipboard. */
export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

/**
 * The text this editor last put on the clipboard (copy or cut). Only the latest matters: the
 * system clipboard holds one thing, so an older copy can only come back by copying it again.
 */
export interface ClipMemory {
  remember(text: string): void;
  /** Whether `text` is what this editor last copied or cut. */
  isOwn(text: string): boolean;
}

export function createClipMemory(): ClipMemory {
  let last: string | null = null;
  return {
    remember(text) {
      last = normalizeLineEndings(text);
    },
    isOwn(text) {
      return last !== null && normalizeLineEndings(text) === last;
    },
  };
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

export interface LockedEditorOptions {
  language: ProgrammingLanguage;
  clips: ClipMemory;
  onBlocked: (kind: BlockedInput, detail: { chars?: number; files?: number }) => void;
}

/** The locked editor's extensions; see the file comment. */
export function lockedEditor({ language, clips, onBlocked }: LockedEditorOptions): Extension {
  return [
    // Sees exactly the text CodeMirror puts on the clipboard for a copy or a cut.
    EditorView.clipboardOutputFilter.of((text) => {
      clips.remember(text);
      return text;
    }),
    EditorView.domEventHandlers({
      paste(event) {
        // Without clipboard data (a very old browser) the text cannot be checked, so it is refused.
        const text = event.clipboardData?.getData("text/plain") ?? null;
        if (text !== null && clips.isOwn(text)) return false;
        event.preventDefault();
        onBlocked("paste", { chars: text?.length ?? 0 });
        return true;
      },
      drop(event) {
        event.preventDefault();
        onBlocked("drop", { files: event.dataTransfer?.files.length ?? 0 });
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
