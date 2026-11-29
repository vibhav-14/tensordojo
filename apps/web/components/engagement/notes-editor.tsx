"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import Link from "@tiptap/extension-link";
import StarterKit from "@tiptap/starter-kit";
import { cn } from "@/lib/cn";

/** Absolute http(s) URLs only: the API refuses every other link (apps/api note-content.ts). */
export function isAllowedLink(url: string): boolean {
  return /^https?:\/\//i.test(url) && URL.canParse(url);
}

/**
 * Exactly the nodes and marks the API accepts: doc, paragraph, text, heading (levels 2 and 3),
 * bullet and ordered lists, list items, code blocks, blockquotes and hard breaks; bold, italic,
 * inline code and http(s) links. Anything pasted outside that set is dropped by the schema.
 */
export const NOTE_EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    horizontalRule: false,
    strike: false,
    underline: false,
    link: false,
  }),
  Link.configure({
    openOnClick: false,
    autolink: true,
    linkOnPaste: true,
    defaultProtocol: "https",
    isAllowedUri: (url) => isAllowedLink(url),
    shouldAutoLink: (url) => isAllowedLink(url),
  }),
];

interface ToolbarButtonProps {
  label: string;
  shortcut: string;
  active: boolean;
  onPress: () => void;
  children: ReactNode;
}

function ToolbarButton({ label, shortcut, active, onPress, children }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      aria-keyshortcuts={shortcut}
      title={label}
      // Keep the selection in the editor: a mouse press would otherwise move focus first.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPress}
      className={cn(
        "inline-flex size-7 items-center justify-center rounded-sm text-xs font-semibold text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg",
        active && "bg-accent-soft text-fg",
      )}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      code: e.isActive("code"),
      bulletList: e.isActive("bulletList"),
      orderedList: e.isActive("orderedList"),
    }),
  });
  const chain = () => editor.chain().focus();
  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5">
      <ToolbarButton
        label="Bold"
        shortcut="Control+B"
        active={active.bold}
        onPress={() => chain().toggleBold().run()}
      >
        B
      </ToolbarButton>
      <ToolbarButton
        label="Italic"
        shortcut="Control+I"
        active={active.italic}
        onPress={() => chain().toggleItalic().run()}
      >
        <span className="italic">I</span>
      </ToolbarButton>
      <ToolbarButton
        label="Inline code"
        shortcut="Control+E"
        active={active.code}
        onPress={() => chain().toggleCode().run()}
      >
        <span className="font-mono">{"<>"}</span>
      </ToolbarButton>
      <ToolbarButton
        label="Bulleted list"
        shortcut="Control+Shift+8"
        active={active.bulletList}
        onPress={() => chain().toggleBulletList().run()}
      >
        •≡
      </ToolbarButton>
      <ToolbarButton
        label="Numbered list"
        shortcut="Control+Shift+7"
        active={active.orderedList}
        onPress={() => chain().toggleOrderedList().run()}
      >
        1≡
      </ToolbarButton>
    </div>
  );
}

export interface NotesEditorProps {
  /** The saved document, or null for a new note. */
  initialContent: unknown;
  onChange: (content: unknown) => void;
  /** Rendered beside the toolbar (the save status). */
  status: ReactNode;
}

/**
 * The rich-text note editor (Tiptap). Client-only and code-split: it is loaded the first time
 * the Notes tab opens. Keyboard handling stays inside its own contenteditable, so the code
 * editor's Ctrl+Enter and Ctrl+Shift+Enter are untouched.
 */
export default function NotesEditor({ initialContent, onChange, status }: NotesEditorProps) {
  // The latest callback, read on each update so the editor is never rebuilt when it changes.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  const editor = useEditor({
    extensions: NOTE_EXTENSIONS,
    content: (initialContent as object | null) ?? "",
    immediatelyRender: false,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Notes",
        class: cn(
          "prose-dojo min-h-32 rounded-md border border-border bg-bg px-3 py-2 text-sm outline-none",
          "focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-ring",
        ),
      },
    },
    onUpdate: ({ editor: e }) => onChangeRef.current(e.getJSON()),
  });

  if (!editor) return <div className="min-h-32 rounded-md border border-border" aria-busy="true" />;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Toolbar editor={editor} />
        {status}
      </div>
      <EditorContent editor={editor} />
      <p className="text-xs text-fg-subtle">
        Markdown shortcuts work too: <code className="font-mono">## </code> for a heading,{" "}
        <code className="font-mono">- </code> for a list, <code className="font-mono">```</code> for
        code.
      </p>
    </div>
  );
}
