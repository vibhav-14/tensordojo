"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";

const KEY_STEP = 2;
const KEY_STEP_LARGE = 10;
const MAX_MIN_PERCENT = 50;

type Pane = "left" | "right";

interface ResizableSplitProps {
  left: ReactNode;
  right: ReactNode;
  /** Pane names: the regions' and splitter's accessible names, and the tab labels when stacked. */
  leftLabel: string;
  rightLabel: string;
  /** localStorage key; each split remembers its own size. */
  storageKey: string;
  /** Initial left-pane width in percent. */
  defaultSize?: number;
  /** Minimum width of each pane in pixels. */
  minPaneWidth?: number;
  className?: string;
}

interface Bounds {
  min: number;
  max: number;
}

function readStored(key: string): number | null {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isFinite(value) && value > 0 && value < 100 ? value : null;
  } catch {
    return null;
  }
}

function boundsFor(width: number, minPaneWidth: number): Bounds {
  const min = width > 0 ? Math.min(MAX_MIN_PERCENT, (minPaneWidth / width) * 100) : 0;
  return { min: Math.round(min * 10) / 10, max: Math.round((100 - min) * 10) / 10 };
}

const clampTo = (value: number, { min, max }: Bounds) => Math.min(max, Math.max(min, value));

/**
 * Two panes side by side with a draggable, keyboard-operable divider (Arrow keys, Shift for
 * bigger steps, Home/End). Below 768 px the same panes stack behind a tab bar. Both layouts are
 * one tree switched by CSS, so neither pane ever unmounts (an editor inside keeps its state).
 */
export function ResizableSplit({
  left,
  right,
  leftLabel,
  rightLabel,
  storageKey,
  defaultSize = 50,
  minPaneWidth = 240,
  className,
}: ResizableSplitProps) {
  const id = useId();
  const paneId = (pane: Pane) => `${id}-${pane}`;
  const tabId = (pane: Pane) => `${id}-${pane}-tab`;

  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(defaultSize);
  const [bounds, setBounds] = useState<Bounds>({ min: 0, max: 100 });
  const [dragging, setDragging] = useState(false);
  // Read synchronously: lostpointercapture fires right after pointerup, before React re-renders.
  const draggingRef = useRef(false);
  const [activePane, setActivePane] = useState<Pane>("left");

  useEffect(() => {
    const stored = readStored(storageKey);
    if (stored !== null) setSize(stored);
  }, [storageKey]);

  // Recompute the bounds whenever the container resizes, and pull the size back inside them.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const update = () => {
      const width = container.clientWidth;
      if (width === 0) return; // hidden: keep the last real bounds
      const next = boundsFor(width, minPaneWidth);
      setBounds(next);
      setSize((current) => clampTo(current, next));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(container);
    return () => observer.disconnect();
  }, [minPaneWidth]);

  const commit = useCallback(
    (percent: number) => {
      const next = Math.round(clampTo(percent, bounds) * 10) / 10;
      setSize(next);
      try {
        localStorage.setItem(storageKey, String(next));
      } catch {
        // Storage blocked: the size still applies for this page view.
      }
    },
    [bounds, storageKey],
  );

  const sizeFromPointer = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    return rect && rect.width > 0 ? ((clientX - rect.left) / rect.width) * 100 : size;
  };

  const stopDragging = (finalSize: number) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    commit(finalSize);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    // A move with no button held means the release happened somewhere we never heard about.
    if (!draggingRef.current || event.buttons === 0) return;
    setSize(clampTo(sizeFromPointer(event.clientX), bounds));
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) =>
    stopDragging(sizeFromPointer(event.clientX));
  // Capture lost or gesture cancelled (e.g. a touch scroll): keep the size reached so far.
  const endDrag = () => stopDragging(size);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
    const moves: Record<string, number> = {
      ArrowLeft: size - step,
      ArrowRight: size + step,
      Home: bounds.min,
      End: bounds.max,
    };
    const target = moves[event.key];
    if (target === undefined) return;
    event.preventDefault();
    commit(target);
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next: Pane = activePane === "left" ? "right" : "left";
    setActivePane(next);
    document.getElementById(tabId(next))?.focus();
  };

  const tab = (pane: Pane, label: string) => (
    <button
      type="button"
      role="tab"
      id={tabId(pane)}
      aria-selected={activePane === pane}
      aria-controls={paneId(pane)}
      tabIndex={activePane === pane ? 0 : -1}
      onClick={() => setActivePane(pane)}
      className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-fg-muted transition-colors hover:text-fg aria-selected:border-accent aria-selected:text-fg"
    >
      {label}
    </button>
  );

  return (
    <div
      ref={containerRef}
      style={{ "--split": `${size}%` } as CSSProperties}
      className={cn(
        "flex min-h-0 w-full flex-col md:flex-row",
        dragging && "cursor-col-resize select-none",
        className,
      )}
    >
      <div
        role="tablist"
        aria-label="Panes"
        onKeyDown={onTabKeyDown}
        className="flex shrink-0 gap-1 border-b border-border md:hidden"
      >
        {tab("left", leftLabel)}
        {tab("right", rightLabel)}
      </div>
      <div
        id={paneId("left")}
        role="region"
        aria-label={leftLabel}
        className={cn(
          "min-h-0 min-w-0 overflow-auto max-md:flex-1 md:shrink-0 md:basis-(--split)",
          activePane !== "left" && "max-md:hidden",
        )}
      >
        {left}
      </div>
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label={`Resize ${leftLabel} and ${rightLabel}`}
        aria-controls={paneId("left")}
        aria-valuenow={Math.round(size)}
        aria-valuemin={Math.round(bounds.min)}
        aria-valuemax={Math.round(bounds.max)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onKeyDown={onKeyDown}
        className="group relative w-2 shrink-0 cursor-col-resize touch-none max-md:hidden"
      >
        <span
          className={cn(
            "absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border transition-colors group-hover:w-0.5 group-hover:bg-accent group-focus-visible:w-0.5 group-focus-visible:bg-accent",
            dragging && "w-0.5 bg-accent",
          )}
        />
      </div>
      <div
        id={paneId("right")}
        role="region"
        aria-label={rightLabel}
        className={cn(
          "min-h-0 min-w-0 flex-1 overflow-auto",
          activePane !== "right" && "max-md:hidden",
        )}
      >
        {right}
      </div>
    </div>
  );
}
