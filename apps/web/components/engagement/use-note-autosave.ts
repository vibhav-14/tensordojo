"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { NoteDto } from "@tensordojo/shared";
import { ApiError } from "@/lib/api";
import { noteKey, saveNote } from "./queries";

export const AUTOSAVE_DELAY_MS = 1_000;

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/** The server's reason for refusing a note, which retrying cannot fix; null for other errors. */
function refusalMessage(error: unknown): string | null {
  return error instanceof ApiError && error.code === "VALIDATION" ? error.message : null;
}

/**
 * Saves a note shortly after the last change, one save at a time so an older version never
 * lands after a newer one. When the page is hidden or left, pending changes go out at once with
 * keepalive, without waiting for a save still in flight: the page may not live to see its
 * answer. The query cache only ever holds what the server accepted.
 */
export function useNoteAutosave(viewerId: string, slug: string, hasNote: boolean) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<SaveStatus>(hasNote ? "saved" : "idle");
  const [refusal, setRefusal] = useState<string | null>(null);
  // `undefined` means nothing unsaved; a cleared editor's empty doc is a real change.
  const pending = useRef<unknown>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inFlight = useRef<Promise<void> | null>(null);
  // Numbers each save, so only the answer to the newest one updates the cache and status.
  const lastSent = useRef(0);

  const send = useCallback(
    (content: unknown, keepalive: boolean): Promise<void> => {
      const seq = ++lastSent.current;
      setStatus("saving");
      return saveNote(slug, content, { keepalive }).then(
        (saved) => {
          if (seq !== lastSent.current || pending.current !== undefined) return;
          queryClient.setQueryData<NoteDto>(noteKey(viewerId, slug), saved);
          setRefusal(null);
          setStatus("saved");
        },
        (error: unknown) => {
          console.warn(`could not save the note for ${slug}`, error);
          // A newer save already carries everything this one had.
          if (seq !== lastSent.current) return;
          pending.current ??= content;
          setRefusal(refusalMessage(error));
          setStatus("error");
        },
      );
    },
    [queryClient, slug, viewerId],
  );

  const flush = useCallback(
    async ({ keepalive = false }: { keepalive?: boolean } = {}) => {
      clearTimeout(timer.current);
      if (!keepalive) {
        while (inFlight.current) await inFlight.current;
      }
      const content = pending.current;
      if (content === undefined) return;
      pending.current = undefined;
      const run = send(content, keepalive);
      if (keepalive) return;
      const tracked = run.finally(() => {
        if (inFlight.current === tracked) inFlight.current = null;
      });
      inFlight.current = tracked;
      await tracked;
    },
    [send],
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
  return { status, refusal, change, retry };
}
