"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { isAuthRequired, noteQuery } from "./queries";
import { useNoteAutosave, type SaveStatus } from "./use-note-autosave";

function EditorSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true">
      <span className="sr-only">Loading your notes</span>
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}

// Tiptap is only downloaded once someone opens the Notes tab.
const NotesEditor = dynamic(() => import("./notes-editor"), {
  ssr: false,
  loading: EditorSkeleton,
});

interface StatusLineProps {
  status: SaveStatus;
  /** Why the server refused the last save, when it did. */
  refusal: string | null;
  onRetry: () => void;
}

function StatusLine({ status, refusal, onRetry }: StatusLineProps) {
  return (
    <p role="status" className="text-xs text-fg-muted">
      {status === "idle" ? "Private to you, saved as you type" : null}
      {status === "saving" ? "Saving…" : null}
      {status === "saved" ? "Saved" : null}
      {status === "error" ? (
        <>
          <span className="text-danger">Couldn&apos;t save</span> —{" "}
          <button
            type="button"
            onClick={onRetry}
            className="rounded-sm font-medium text-fg underline underline-offset-2 hover:text-accent"
          >
            retry
          </button>
          {refusal ? <span className="mt-0.5 block text-fg">{refusal}</span> : null}
        </>
      ) : null}
    </p>
  );
}

function LoadedNote({
  viewerId,
  slug,
  content,
}: {
  viewerId: string;
  slug: string;
  content: unknown;
}) {
  const autosave = useNoteAutosave(viewerId, slug, content !== null);
  return (
    <NotesEditor
      initialContent={content}
      onChange={autosave.change}
      status={
        <StatusLine status={autosave.status} refusal={autosave.refusal} onRetry={autosave.retry} />
      }
    />
  );
}

interface NotesPanelProps {
  slug: string;
  /**
   * The signed-in user's id (or UNKNOWN_VIEWER when the session lookup failed, so the API
   * decides), null for a visitor, undefined while the session loads.
   */
  viewerId: string | null | undefined;
  signInHref: string;
}

/** The workspace's Notes tab: one private rich-text note per problem, saved as you type. */
export function NotesPanel({ slug, viewerId, signInHref }: NotesPanelProps) {
  const note = useQuery({ ...noteQuery(viewerId ?? "", slug), enabled: !!viewerId });

  if (viewerId === undefined) return <EditorSkeleton />;
  if (viewerId === null || isAuthRequired(note.error)) {
    return (
      <EmptyState
        title="Sign in to keep notes"
        description="Jot down the idea that cracked it, an edge case, or a link to read later. Notes are private and stay with your account."
        action={
          <Link href={signInHref} className={buttonClasses("primary", "sm")}>
            Sign in
          </Link>
        }
      />
    );
  }
  if (note.isPending) return <EditorSkeleton />;
  if (note.isError) {
    return (
      <div className="flex flex-col items-start gap-2 text-sm">
        <p className="text-fg-muted">We could not load your notes just now.</p>
        <Button size="sm" variant="secondary" onClick={() => void note.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  return <LoadedNote viewerId={viewerId} slug={slug} content={note.data.content} />;
}
