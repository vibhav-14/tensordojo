"use client";

import type { TopicMapNodeDto } from "@tensordojo/shared";
import { memo, useCallback, useEffect, useRef, type KeyboardEvent } from "react";
import { CheckIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { courseInitials, courseName, LABEL_CHARS, LABEL_LINES, wrapLabel } from "./graph";
import { edgePath, NODE_HEIGHT, NODE_WIDTH, type Layout, type PlacedNode } from "./layout";
import { usePanZoom } from "./use-pan-zoom";

const LABEL_X = 52;
const LINE_HEIGHT = 15;

/** The selector of a node's element; ids are kebab-case slugs joined by "/", safe to quote. */
const nodeSelector = (id: string) => `[data-node-id="${id}"]`;

/** Focuses a node under `root` without scrolling; the graph pans it into view on focus. */
export function focusNodeIn(root: Element | null, id: string): void {
  root?.querySelector<SVGGElement>(nodeSelector(id))?.focus({ preventScroll: true });
}

/** Which lessons to emphasise: the selected one, its ancestors and its descendants. */
export interface Highlight {
  selected: string;
  ancestors: ReadonlySet<string>;
  descendants: ReadonlySet<string>;
}

interface GraphViewProps {
  layout: Layout;
  nodes: ReadonlyMap<string, TopicMapNodeDto>;
  edges: readonly { from: string; to: string }[];
  /** Every lesson's prerequisites, including ones the course filter hides. */
  preds: ReadonlyMap<string, readonly string[]>;
  colours: ReadonlyMap<string, string>;
  highlight: Highlight | null;
  /** The node that holds the graph's single tab stop. */
  activeId: string | null;
  onActiveChange: (id: string) => void;
  onSelect: (id: string) => void;
  /** The graph's accessible name. */
  label: string;
}

function inChain(h: Highlight, from: string, to: string): boolean {
  const up = (id: string) => id === h.selected || h.ancestors.has(id);
  const down = (id: string) => id === h.selected || h.descendants.has(id);
  return (up(from) && up(to)) || (down(from) && down(to));
}

function nodeLabel(node: TopicMapNodeDto, preds: number): string {
  const parts = [node.title, `${courseName(node.courseSlug)}, ${node.moduleTitle}`];
  if (node.completed) parts.push("completed");
  parts.push(preds === 0 ? "no prerequisites" : `${preds} prerequisite${preds === 1 ? "" : "s"}`);
  return parts.join(". ");
}

interface NodeProps {
  placed: PlacedNode;
  node: TopicMapNodeDto;
  colour: string;
  preds: number;
  active: boolean;
  selected: boolean;
  dimmed: boolean;
  onSelect: (id: string) => void;
  onFocusNode: (id: string) => void;
}

/** One lesson: a card with the course initials, the title and a tick once completed. */
const GraphNode = memo(function GraphNode({
  placed,
  node,
  colour,
  preds,
  active,
  selected,
  dimmed,
  onSelect,
  onFocusNode,
}: NodeProps) {
  const lines = wrapLabel(node.title, LABEL_CHARS, LABEL_LINES);
  const firstLineY = NODE_HEIGHT / 2 - ((lines.length - 1) * LINE_HEIGHT) / 2 + 4;
  return (
    <g
      data-node-id={node.id}
      role="button"
      tabIndex={active ? 0 : -1}
      aria-label={nodeLabel(node, preds)}
      aria-pressed={selected}
      data-dimmed={dimmed || undefined}
      transform={`translate(${placed.x} ${placed.y})`}
      className="group cursor-pointer outline-none"
      onClick={() => onSelect(node.id)}
      onFocus={() => onFocusNode(node.id)}
    >
      <rect
        width={NODE_WIDTH}
        height={NODE_HEIGHT}
        rx={8}
        style={{
          fill: selected ? "var(--surface-2)" : dimmed ? "var(--bg)" : "var(--surface)",
          stroke: selected ? colour : dimmed ? "var(--border)" : "var(--border-strong)",
          strokeWidth: selected ? 2 : 1,
        }}
      />
      {/* Dimming fades the decoration only: the text keeps a readable contrast. */}
      <rect
        x={0}
        y={0}
        width={6}
        height={NODE_HEIGHT}
        rx={3}
        className={cn(dimmed && "opacity-35")}
        style={{ fill: colour }}
      />
      <rect x={12} y={NODE_HEIGHT / 2 - 9} width={32} height={18} rx={4} style={{ fill: colour }} />
      <text
        x={28}
        y={NODE_HEIGHT / 2 + 4}
        textAnchor="middle"
        className="font-mono text-[10px] font-bold"
        style={{ fill: "var(--bg)" }}
      >
        {courseInitials(node.courseSlug)}
      </text>
      <text
        className="text-[12.5px] font-medium"
        style={{ fill: dimmed ? "var(--fg-subtle)" : "var(--fg)" }}
      >
        {lines.map((line, i) => (
          <tspan key={i} x={LABEL_X} y={firstLineY + i * LINE_HEIGHT}>
            {line}
          </tspan>
        ))}
      </text>
      {node.completed ? (
        <g
          transform={`translate(${NODE_WIDTH - 22} 6)`}
          style={{ color: "var(--verdict-accepted)" }}
        >
          <circle cx={8} cy={8} r={8} style={{ fill: "var(--bg)", stroke: "currentColor" }} />
          <CheckIcon x={3} y={3} width={10} height={10} strokeWidth={3} />
        </g>
      ) : null}
      {/* The focus ring: SVG groups have no outline of their own in every browser. */}
      <rect
        x={-4}
        y={-4}
        width={NODE_WIDTH + 8}
        height={NODE_HEIGHT + 8}
        rx={11}
        className="pointer-events-none opacity-0 group-focus-visible:opacity-100"
        style={{ fill: "none", stroke: "var(--ring)", strokeWidth: 2 }}
      />
    </g>
  );
});

interface EdgesProps {
  layout: Layout;
  edges: readonly { from: string; to: string }[];
  highlight: Highlight | null;
}

/** The arrows. Memoised: panning re-renders the view every frame, and these do not move. */
const Edges = memo(function Edges({ layout, edges, highlight }: EdgesProps) {
  return (
    <g aria-hidden="true">
      {edges.map((e) => {
        const from = layout.byId.get(e.from);
        const to = layout.byId.get(e.to);
        if (!from || !to) return null;
        const on = highlight !== null && inChain(highlight, e.from, e.to);
        return (
          <path
            key={`${e.from}>${e.to}`}
            data-edge={`${e.from}>${e.to}`}
            d={edgePath(from, to)}
            markerEnd={`url(#${on ? "topic-map-arrow-on" : "topic-map-arrow"})`}
            className={cn(highlight && !on && "opacity-25")}
            style={{
              fill: "none",
              stroke: on ? "var(--accent)" : "var(--border-strong)",
              strokeWidth: on ? 2 : 1.25,
            }}
          />
        );
      })}
    </g>
  );
});

/** The node in the next or previous drawn column nearest in height to `from`. */
function sideways(layout: Layout, from: PlacedNode, step: 1 | -1): PlacedNode | null {
  const target = from.column + step;
  let best: PlacedNode | null = null;
  for (const n of layout.nodes) {
    if (n.column !== target) continue;
    if (!best || Math.abs(n.y - from.y) < Math.abs(best.y - from.y)) best = n;
  }
  return best;
}

/**
 * The prerequisite graph as a pannable, zoomable SVG. It is one tab stop: arrow keys move
 * through the lessons (up and down in reading order, left and right to the nearest lesson in
 * the neighbouring column), Home and End jump to the ends, and Enter or Space selects.
 */
export function GraphView({
  layout,
  nodes,
  edges,
  colours,
  preds,
  highlight,
  activeId,
  onActiveChange,
  onSelect,
  label,
}: GraphViewProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const { transform, fit, zoomIn, zoomOut, reveal, wasDrag, handlers } = usePanZoom(
    viewport,
    layout.width,
    layout.height,
  );

  // Keyboard focus follows the active node.
  const focusOnChange = useRef(false);
  useEffect(() => {
    if (!focusOnChange.current || !activeId) return;
    focusOnChange.current = false;
    focusNodeIn(svg.current, activeId);
  }, [activeId]);

  // A focused node is panned into view. Focus itself must not scroll: the viewport clips its
  // overflow, and a scrolled viewport would put the drawing out of step with the pan.
  const onFocusNode = useCallback(
    (id: string) => {
      const placed = layout.byId.get(id);
      if (placed) reveal(placed.x, placed.y, NODE_WIDTH, NODE_HEIGHT);
      onActiveChange(id);
    },
    [layout, reveal, onActiveChange],
  );

  const moveTo = (node: PlacedNode | null | undefined) => {
    if (!node) return;
    focusOnChange.current = true;
    onActiveChange(node.id);
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    // Alt + Left is "back", Ctrl + Home and the like are the browser's: leave them alone.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const current = activeId ? layout.byId.get(activeId) : undefined;
    if (!current) return;
    const index = layout.nodes.indexOf(current);
    const moves: Record<string, () => PlacedNode | null | undefined> = {
      ArrowDown: () => layout.nodes[index + 1],
      ArrowUp: () => layout.nodes[index - 1],
      ArrowRight: () => sideways(layout, current, 1),
      ArrowLeft: () => sideways(layout, current, -1),
      Home: () => layout.nodes[0],
      End: () => layout.nodes.at(-1),
    };
    if (event.key in moves) {
      event.preventDefault();
      moveTo(moves[event.key]!());
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(current.id);
    }
  };

  // Stable, so panning (which re-renders the view) does not re-render every memoised node.
  const selectUnlessDragged = useCallback(
    (id: string) => {
      if (!wasDrag()) onSelect(id);
    },
    [onSelect, wasDrag],
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Zoom">
        <Button variant="secondary" size="sm" onClick={zoomIn} aria-label="Zoom in">
          +
        </Button>
        <Button variant="secondary" size="sm" onClick={zoomOut} aria-label="Zoom out">
          −
        </Button>
        <Button variant="secondary" size="sm" onClick={fit}>
          Fit to view
        </Button>
        <span className="text-xs text-fg-subtle tabular-nums" aria-hidden="true">
          {Math.round(transform.k * 100)}%
        </span>
        <span className="ml-auto hidden text-xs text-fg-subtle sm:inline">
          Drag to pan · Ctrl + scroll or pinch to zoom · Arrow keys to move
        </span>
      </div>
      <div
        ref={viewport}
        className="relative h-[70vh] min-h-[420px] touch-none overflow-hidden rounded-lg border border-border bg-surface-2/40 select-none"
        {...handlers}
      >
        <svg
          ref={svg}
          role="group"
          aria-label={label}
          className="block size-full cursor-grab active:cursor-grabbing"
          onKeyDown={onKeyDown}
        >
          <defs>
            {[
              ["topic-map-arrow", "var(--border-strong)"],
              ["topic-map-arrow-on", "var(--accent)"],
            ].map(([id, fill]) => (
              <marker
                key={id}
                id={id}
                viewBox="0 0 10 10"
                refX={9}
                refY={5}
                markerWidth={7}
                markerHeight={7}
                orient="auto-start-reverse"
              >
                <path d="M0 0L10 5L0 10z" style={{ fill }} />
              </marker>
            ))}
          </defs>
          <g transform={`translate(${transform.x} ${transform.y}) scale(${transform.k})`}>
            <Edges layout={layout} edges={edges} highlight={highlight} />
            {layout.nodes.map((placed) => {
              const node = nodes.get(placed.id)!;
              const isSelected = highlight?.selected === placed.id;
              const related =
                isSelected ||
                highlight?.ancestors.has(placed.id) ||
                highlight?.descendants.has(placed.id);
              return (
                <GraphNode
                  key={placed.id}
                  placed={placed}
                  node={node}
                  colour={colours.get(node.courseSlug)!}
                  preds={preds.get(placed.id)?.length ?? 0}
                  active={placed.id === activeId}
                  selected={isSelected}
                  dimmed={highlight !== null && !related}
                  onSelect={selectUnlessDragged}
                  onFocusNode={onFocusNode}
                />
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}
