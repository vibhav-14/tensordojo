"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const STACK_QUERY = "(max-width: 767.98px)";
const KEY_STEP = 2;
const KEY_STEP_LARGE = 10;

interface ResizableSplitProps {
  left: ReactNode;
  right: ReactNode;
  /** Pane names: the splitter's accessible name and the tab labels on narrow screens. */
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

function subscribeStacked(onChange: () => void): () => void {
  const query = window.matchMedia(STACK_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function readStored(key: string): number | null {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isFinite(value) && value > 0 && value < 100 ? value : null;
  } catch {
    return null;
  }
}

/**
 * Two panes side by side with a draggable, keyboard-operable divider (Arrow keys, Shift for
 * bigger steps, Home/End). Below 768 px it becomes two tabs so each pane gets the full width.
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
  const stacked = useSyncExternalStore(
    subscribeStacked,
    () => window.matchMedia(STACK_QUERY).matches,
    () => false,
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(defaultSize);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const stored = readStored(storageKey);
    if (stored !== null) setSize(stored);
  }, [storageKey]);

  const clamp = useCallback(
    (percent: number) => {
      const width = containerRef.current?.clientWidth ?? 0;
      const minPercent = width > 0 ? Math.min(50, (minPaneWidth / width) * 100) : 0;
      return Math.min(100 - minPercent, Math.max(minPercent, percent));
    },
    [minPaneWidth],
  );

  const commit = useCallback(
    (percent: number) => {
      const next = Math.round(clamp(percent) * 10) / 10;
      setSize(next);
      try {
        localStorage.setItem(storageKey, String(next));
      } catch {
        // Storage blocked: the size still applies for this page view.
      }
    },
    [clamp, storageKey],
  );

  const sizeFromPointer = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    return rect && rect.width > 0 ? ((clientX - rect.left) / rect.width) * 100 : size;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging) setSize(clamp(sizeFromPointer(event.clientX)));
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    commit(sizeFromPointer(event.clientX));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
    const moves: Record<string, number> = {
      ArrowLeft: size - step,
      ArrowRight: size + step,
      Home: 0,
      End: 100,
    };
    const target = moves[event.key];
    if (target === undefined) return;
    event.preventDefault();
    commit(target);
  };

  if (stacked) {
    return (
      <Tabs defaultValue="left" className={cn("flex min-h-0 flex-col", className)}>
        <TabsList>
          <TabsTrigger value="left">{leftLabel}</TabsTrigger>
          <TabsTrigger value="right">{rightLabel}</TabsTrigger>
        </TabsList>
        <TabsContent value="left" className="min-h-0 flex-1 pt-0">
          {left}
        </TabsContent>
        <TabsContent value="right" className="min-h-0 flex-1 pt-0">
          {right}
        </TabsContent>
      </Tabs>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn("flex min-h-0 w-full", dragging && "cursor-col-resize select-none", className)}
    >
      <div className="min-w-0 shrink-0 overflow-auto" style={{ flexBasis: `${size}%` }}>
        {left}
      </div>
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label={`Resize ${leftLabel} and ${rightLabel}`}
        aria-valuenow={Math.round(size)}
        aria-valuemin={0}
        aria-valuemax={100}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onKeyDown={onKeyDown}
        className="group relative w-2 shrink-0 cursor-col-resize touch-none"
      >
        <span
          className={cn(
            "absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border transition-colors group-hover:w-0.5 group-hover:bg-accent group-focus-visible:w-0.5 group-focus-visible:bg-accent",
            dragging && "w-0.5 bg-accent",
          )}
        />
      </div>
      <div className="min-w-0 flex-1 overflow-auto">{right}</div>
    </div>
  );
}
