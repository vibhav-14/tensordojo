"use client";

import { useEffect, useId, useState } from "react";
import { ChevronDownIcon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { getVisualization } from "./registry";

export const exploreStorageKey = (slug: string) => `tensordojo:explore:${slug}`;

function readOpen(key: string): boolean {
  try {
    return localStorage.getItem(key) === "open";
  } catch {
    return false;
  }
}

function writeOpen(key: string, open: boolean): void {
  try {
    if (open) localStorage.setItem(key, "open");
    else localStorage.removeItem(key);
  } catch {
    // Storage blocked: the card still opens and closes, it just forgets on reload.
  }
}

/**
 * Whether the card is open, remembered per problem. Starts closed and reads storage after
 * mount, because the server renders this pane too and cannot know the stored choice.
 */
function useRememberedOpen(slug: string) {
  const key = exploreStorageKey(slug);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(readOpen(key)), [key]);
  const toggle = () => {
    setOpen(!open);
    writeOpen(key, !open);
  };
  return [open, toggle] as const;
}

/**
 * A collapsible "Explore" card holding the problem's interactive visualisation. Renders nothing
 * when the problem has none or names one this build does not know. The visualisation mounts,
 * and its code loads, only while the card is open.
 */
export function ExploreCard({
  slug,
  visualizationKey,
}: {
  slug: string;
  visualizationKey: string | null;
}) {
  const Visualization = getVisualization(visualizationKey);
  const [open, toggle] = useRememberedOpen(slug);
  const headingId = useId();
  const panelId = useId();
  if (!Visualization) return null;

  return (
    <section aria-labelledby={headingId} className="rounded-lg border border-border bg-surface">
      <h2 id={headingId}>
        <button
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
        {open ? <Visualization /> : null}
      </div>
    </section>
  );
}
