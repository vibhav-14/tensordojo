"use client";

import dynamic from "next/dynamic";
import type { ProgrammingLanguage } from "@tensordojo/shared";
import { Skeleton } from "@/components/ui/skeleton";
import type { BlockedInput } from "./locked";

/** Tab indents inside the editor; this is the documented way out (CodeMirror's tab-focus mode). */
export const EDITOR_EXIT_HINT = "Press Escape, then Tab, to leave the editor";
/** The same for a fullscreen page, where Escape would leave fullscreen instead. */
export const FULLSCREEN_EDITOR_EXIT_HINT =
  "Press Control+M (Shift+Option+M on a Mac), then Tab, to leave the editor";

export interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  /** Ctrl/Cmd+Enter. */
  onRun?: () => void;
  /** Ctrl/Cmd+Shift+Enter. */
  onSubmit?: () => void;
  ariaLabel: string;
  /** Syntax mode; defaults to Python. */
  language?: ProgrammingLanguage;
  /**
   * The contest editor (see locked.ts): paste only from this editor, no drag-and-drop, and
   * autocomplete from keywords and the buffer only. Off everywhere else.
   */
  locked?: boolean;
  /** How to leave the editor with the keyboard; defaults to EDITOR_EXIT_HINT. */
  exitHint?: string;
  /** A locked editor refused a paste or a drop; it already showed the user why. */
  onBlockedInput?: (kind: BlockedInput, detail: { chars?: number; files?: number }) => void;
}

function EditorSkeleton() {
  return (
    <div className="flex h-full w-full flex-col gap-2 bg-code p-3" aria-busy="true">
      <span className="sr-only">Loading editor</span>
      <Skeleton className="h-4 w-2/5" />
      <Skeleton className="h-4 w-3/5" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-4 w-1/4" />
    </div>
  );
}

/**
 * Python or C++ code editor (CodeMirror 6). Client-only: CodeMirror needs the DOM, so it is
 * code-split and never server-rendered. It fills its parent and scrolls internally; give
 * the parent a height. Tab indents; screen readers announce the exit hint as the way out.
 */
export const CodeEditor = dynamic(() => import("./code-editor-impl"), {
  ssr: false,
  loading: EditorSkeleton,
});
