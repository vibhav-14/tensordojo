"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Quiet time before a change is spoken, so a burst (repeated Step, autoplay) is spoken once. */
export const ANNOUNCE_DELAY_MS = 500;

/**
 * Speaks a visualisation's summary through a polite live region after discrete actions
 * (a button, a radio), never on every slider step. Call `announce()` after the action; the
 * summary current when the quiet time ends is what gets spoken.
 */
export function useAnnouncer(summary: string) {
  const [message, setMessage] = useState("");
  const latest = useRef(summary);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    latest.current = summary;
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  const announce = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(latest.current), ANNOUNCE_DELAY_MS);
  }, []);

  return { message, announce };
}
