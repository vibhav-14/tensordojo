"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SAVE_DELAY_MS = 400;

export const codeStorageKey = (slug: string) => `tensordojo:code:${slug}`;

function readSaved(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Code equal to the starter is not worth keeping, so saving it clears the entry. */
function writeSaved(key: string, code: string, starterCode: string): void {
  try {
    if (code === starterCode) localStorage.removeItem(key);
    else localStorage.setItem(key, code);
  } catch {
    // Storage blocked or full: the code still lives in the editor for this visit.
  }
}

/**
 * The editor's code for one problem, kept in localStorage. Writes are debounced while typing
 * and flushed when the page or tab is hidden or the workspace unmounts, so a reload never
 * loses the last keystrokes.
 */
export function useSavedCode(slug: string, starterCode: string) {
  const key = codeStorageKey(slug);
  // Read during the first render: the editor is client-only, so no server markup depends on it.
  const [code, setCode] = useState(() =>
    typeof window === "undefined" ? starterCode : (readSaved(key) ?? starterCode),
  );
  const pending = useRef<string | null>(null);

  const flush = useCallback(() => {
    if (pending.current === null) return;
    writeSaved(key, pending.current, starterCode);
    pending.current = null;
  }, [key, starterCode]);

  const update = useCallback((next: string) => {
    pending.current = next;
    setCode(next);
  }, []);

  const reset = useCallback(() => {
    pending.current = starterCode;
    setCode(starterCode);
    flush();
  }, [flush, starterCode]);

  useEffect(() => {
    if (pending.current === null) return;
    const timer = setTimeout(flush, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [code, flush]);

  useEffect(() => {
    // Mobile browsers often skip pagehide when an app is backgrounded and then killed.
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flushWhenHidden);
      flush();
    };
  }, [flush]);

  return { code, setCode: update, reset };
}
