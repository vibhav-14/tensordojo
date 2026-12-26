"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ProgrammingLanguage } from "@tensordojo/shared";

const SAVE_DELAY_MS = 400;

/**
 * Where a problem's draft is kept. A program problem keeps one draft per language; a function
 * problem (always Python) keeps the key it has always had, so existing drafts survive.
 */
export const codeStorageKey = (slug: string, language?: ProgrammingLanguage) =>
  language ? `tensordojo:code:${slug}:${language}` : `tensordojo:code:${slug}`;

/**
 * Where a contest problem's draft is kept: apart from the practice draft of the same problem,
 * which may hold pasted code, and never seeded from it. Also per account, so that two entrants
 * sharing a computer never open each other's code.
 */
export const contestCodeStorageKey = (
  contestSlug: string,
  label: string,
  viewerId: string | null,
) => `tensordojo:contest-code:${contestSlug}:${label}:${viewerId ?? "visitor"}`;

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

// Read during render: the editor is client-only, so no server markup depends on it.
const initialCode = (key: string, starterCode: string) =>
  typeof window === "undefined" ? starterCode : (readSaved(key) ?? starterCode);

/**
 * The editor's code under one storage key (see the key functions above), kept in localStorage. Writes
 * are debounced while typing and flushed when the page or tab is hidden, the workspace
 * unmounts or the key changes (another language), so a draft is never lost.
 */
export function useSavedCode(key: string, starterCode: string) {
  const [state, setState] = useState(() => ({ key, code: initialCode(key, starterCode) }));
  const pending = useRef<{ key: string; starter: string; code: string } | null>(null);
  if (state.key !== key) {
    // Another key loads its own draft. The pending edit keeps the key it was typed under.
    setState({ key, code: initialCode(key, starterCode) });
  }
  const code = state.key === key ? state.code : initialCode(key, starterCode);

  const flush = useCallback(() => {
    if (pending.current === null) return;
    writeSaved(pending.current.key, pending.current.code, pending.current.starter);
    pending.current = null;
  }, []);

  const update = useCallback(
    (next: string) => {
      if (pending.current && pending.current.key !== key) flush();
      pending.current = { key, starter: starterCode, code: next };
      setState({ key, code: next });
    },
    [flush, key, starterCode],
  );

  const reset = useCallback(() => {
    pending.current = { key, starter: starterCode, code: starterCode };
    setState({ key, code: starterCode });
    flush();
  }, [flush, key, starterCode]);

  // Switching key writes the previous key's last edit at once.
  useEffect(() => flush, [key, flush]);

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
