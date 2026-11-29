"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { NoteDto } from "@tensordojo/shared";
import { noteKey, saveNote } from "./queries";

export const AUTOSAVE_DELAY_MS = 1_000;

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * Saves a note shortly after the last change. Saves run one at a time, so an older version can
 * never land after a newer one. Pending changes are flushed when the tab is hidden, the page
 * is left, or the editor unmounts; a failed save keeps its content until the next change or a
 * retry. The query cache holds the latest content, so reopening the note shows it.
 */
export function useNoteAutosave(viewerId: string, slug: string, hasNote: boolean) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<SaveStatus>(hasNote ? "saved" : "idle");
  // `undefined` means nothing unsaved; a cleared editor's empty doc is a real change.
  const pending = useRef<unknown>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inFlight = useRef<Promise<void> | null>(null);

  const flush = useCallback(
    async ({ keepalive = false }: { keepalive?: boolean } = {}) => {
      clearTimeout(timer.current);
      if (inFlight.current) await inFlight.current;
      const content = pending.current;
      if (content === undefined) return;
      pending.current = undefined;
      setStatus("saving");
      const key = noteKey(viewerId, slug);
      queryClient.setQueryData<NoteDto>(key, (old) => ({
        slug,
        content,
        updatedAt: old?.updatedAt ?? null,
      }));
      const run = saveNote(slug, content, { keepalive })
        .then(
          (saved) => {
            if (pending.current !== undefined) return;
            queryClient.setQueryData<NoteDto>(key, saved);
            setStatus("saved");
          },
          (error: unknown) => {
            console.warn(`could not save the note for ${slug}`, error);
            pending.current ??= content;
            setStatus("error");
          },
        )
        .finally(() => {
          inFlight.current = null;
        });
      inFlight.current = run;
      await run;
    },
    [queryClient, slug, viewerId],
  );

  const change = useCallback(
    (content: unknown) => {
      pending.current = content;
      setStatus("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
    },
    [flush],
  );

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush({ keepalive: true });
    };
    const onPageHide = () => void flush({ keepalive: true });
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      void flush();
    };
  }, [flush]);

  const retry = useCallback(() => void flush(), [flush]);
  return { status, change, retry };
}
