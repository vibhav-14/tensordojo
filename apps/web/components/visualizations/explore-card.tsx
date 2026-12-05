"use client";

import { Component, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronDownIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { forgetVisualization, getVisualization } from "./registry";

export const exploreStorageKey = (slug: string) => `tensordojo:explore:${slug}`;

// The open state lives in localStorage; this store lets every card read it during render (no
// closed-then-open flash on client navigation) and hear its own writes and other tabs'.
const listeners = new Set<() => void>();
// Used only while storage throws (blocked, private mode), so the card still toggles this visit.
const fallback = new Map<string, boolean>();

function readOpen(key: string): boolean {
  try {
    return localStorage.getItem(key) === "open";
  } catch {
    return fallback.get(key) ?? false;
  }
}

function writeOpen(key: string, open: boolean): void {
  try {
    if (open) localStorage.setItem(key, "open");
    else localStorage.removeItem(key);
  } catch {
    fallback.set(key, open);
  }
  for (const listener of listeners) listener();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Whether the card is open, remembered per problem. Closed on the server, which cannot know. */
function useRememberedOpen(slug: string) {
  const key = exploreStorageKey(slug);
  const open = useSyncExternalStore(
    subscribe,
    () => readOpen(key),
    () => false,
  );
  return [open, () => writeOpen(key, !open)] as const;
}

/**
 * Catches a visualisation (a lab) that fails to load or render, so only its own panel shows
 * the failure, with a Retry. `what` names it in the message.
 */
export class LoadBoundary extends Component<
  { onRetry: () => void; what?: string; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 text-sm text-fg-muted"
      >
        <p>Couldn&apos;t load the {this.props.what ?? "visualisation"}.</p>
        <Button variant="secondary" size="sm" onClick={this.props.onRetry}>
          Retry
        </Button>
      </div>
    );
  }
}

/**
 * A collapsible "Explore" card holding the problem's interactive visualisation. Renders nothing
 * when the problem has none or names one this build does not know. The visualisation mounts,
 * and its code loads, only while the card is open; if that fails, the card offers a retry and
 * the rest of the workspace is untouched.
 */
export function ExploreCard({
  slug,
  visualizationKey,
}: {
  slug: string;
  visualizationKey: string | null;
}) {
  // Bumped by Retry: remounts the boundary, and getVisualization hands out a fresh component.
  const [attempt, setAttempt] = useState(0);
  const Visualization = getVisualization(visualizationKey);
  const [open, toggle] = useRememberedOpen(slug);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const headingId = useId();
  const panelId = useId();
  if (!Visualization || visualizationKey === null) return null;

  const retry = () => {
    forgetVisualization(visualizationKey);
    setAttempt((n) => n + 1);
    // The Retry button is about to disappear; keep keyboard focus in the card.
    toggleRef.current?.focus();
  };

  return (
    <section aria-labelledby={headingId} className="rounded-lg border border-border bg-surface">
      <h2 id={headingId}>
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={toggle}
          className="flex w-full items-center justify-between gap-3 rounded-lg px-4 py-3 text-left transition-colors hover:bg-surface-2"
        >
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold tracking-wide text-fg-muted uppercase">
              Explore
            </span>{" "}
            <span className="text-sm text-fg-subtle">
              An interactive sketch of the maths in this problem
            </span>
          </span>
          <ChevronDownIcon
            className={cn(
              "shrink-0 text-fg-muted motion-safe:transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
      </h2>
      <div id={panelId} hidden={!open} className="border-t border-border p-4">
        {open ? (
          <LoadBoundary key={attempt} onRetry={retry}>
            <Visualization />
          </LoadBoundary>
        ) : null}
      </div>
    </section>
  );
}
