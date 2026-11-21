"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

export interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  /** Ctrl/Cmd+Enter. */
  onRun?: () => void;
  /** Ctrl/Cmd+Shift+Enter. */
  onSubmit?: () => void;
  ariaLabel: string;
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
 * Python code editor (CodeMirror 6). Client-only: CodeMirror needs the DOM, so it is
 * code-split and never server-rendered. It fills its parent and scrolls internally; give
 * the parent a height. Tab indents; press Escape then Tab to move focus out of the editor.
 */
export const CodeEditor = dynamic(() => import("./code-editor-impl"), {
  ssr: false,
  loading: EditorSkeleton,
});
