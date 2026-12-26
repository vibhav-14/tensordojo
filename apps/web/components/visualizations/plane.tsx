"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useSvgId } from "./controls";
import type { Matrix, Vec } from "./matrix-math";
import { formatNumber, round } from "./plot";

// The coordinate plane the vector and matrix labs draw on: a grid with the origin in the middle,
// arrows, lines through the origin and tips the pointer can drag.

const ARROW_HEAD = 10;
// Comfortable to hit on a phone, where the figure is drawn at a little under full size.
const HANDLE_RADIUS = 12;
// Clear of the handle a labelled tip may carry.
const LABEL_OFFSET = 11;

/** Keeps text readable where it crosses a line of the figure. */
export const LABEL_HALO = { stroke: "var(--bg)", strokeWidth: 3, paintOrder: "stroke" };

export interface PlaneView {
  width: number;
  height: number;
  /** Pixels per unit, the same on both axes so angles and lengths keep their true shape. */
  unit: number;
}

const toPx = (view: PlaneView, v: Vec): Vec => ({
  x: view.width / 2 + v.x * view.unit,
  y: view.height / 2 - v.y * view.unit,
});

/** Below this a value is rounding noise around zero. */
const NOISE = 1e-9;

/** Two decimals, or two significant digits for a small value that would otherwise read as 0. */
export function fmt2(value: number): string {
  const size = Math.abs(value);
  if (size < NOISE || size >= 0.005) return formatNumber(size < NOISE ? 0 : value, 2);
  return value.toPrecision(2).replaceAll("-", "−");
}
/** A number the learner typed: every decimal of it, and at least two. */
export function fmtTyped(value: number): string {
  const text = String(value);
  return /\.\d{3,}|e/.test(text) ? text.replaceAll("-", "−") : formatNumber(value, 2);
}
export const fmtVec = (v: Vec, format = fmt2) => `(${format(v.x)}, ${format(v.y)})`;
export const fmtMatrix = (m: Matrix, format = fmt2) =>
  `[[${format(m.a)}, ${format(m.b)}], [${format(m.c)}, ${format(m.d)}]]`;

interface ArrowProps {
  view: PlaneView;
  from?: Vec;
  to: Vec;
  color: string;
  dashed?: boolean;
  opacity?: number;
}

/** An arrow between two points. A zero-length one has no direction, so nothing is drawn. */
export function Arrow({ view, from = { x: 0, y: 0 }, to, color, dashed, opacity }: ArrowProps) {
  const a = toPx(view, from);
  const b = toPx(view, to);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length < 0.5) return null;
  const dir = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
  const head = Math.min(ARROW_HEAD, length);
  const neck = { x: b.x - dir.x * head, y: b.y - dir.y * head };
  const side = { x: (-dir.y * head) / 2, y: (dir.x * head) / 2 };
  return (
    <g opacity={opacity}>
      <line
        x1={round(a.x)}
        y1={round(a.y)}
        x2={round(neck.x)}
        y2={round(neck.y)}
        stroke={color}
        strokeWidth={2.5}
        strokeDasharray={dashed ? "5 4" : undefined}
      />
      <path
        d={`M${round(b.x)} ${round(b.y)} L${round(neck.x + side.x)} ${round(neck.y + side.y)} L${round(neck.x - side.x)} ${round(neck.y - side.y)} z`}
        fill={color}
      />
    </g>
  );
}

/** A straight dashed line between two points. */
export function Segment({
  view,
  from,
  to,
  color,
}: {
  view: PlaneView;
  from: Vec;
  to: Vec;
  color: string;
}) {
  const a = toPx(view, from);
  const b = toPx(view, to);
  return (
    <line
      x1={round(a.x)}
      y1={round(a.y)}
      x2={round(b.x)}
      y2={round(b.y)}
      stroke={color}
      strokeWidth={1.5}
      strokeDasharray="6 4"
    />
  );
}

/** The whole line through the origin along a non-zero direction. */
export function LineThrough({
  view,
  direction,
  color,
}: {
  view: PlaneView;
  direction: Vec;
  color: string;
}) {
  const reach =
    Math.hypot(view.width, view.height) / view.unit / Math.hypot(direction.x, direction.y);
  const end = { x: direction.x * reach, y: direction.y * reach };
  return <Segment view={view} from={{ x: -end.x, y: -end.y }} to={end} color={color} />;
}

/** A closed outline through points of the plane. */
export function Shape({
  view,
  points,
  color,
  fillOpacity = 0,
  dash,
}: {
  view: PlaneView;
  points: readonly Vec[];
  color: string;
  fillOpacity?: number;
  dash?: string;
}) {
  return (
    <polygon
      points={points
        .map((p) => {
          const px = toPx(view, p);
          return `${round(px.x)},${round(px.y)}`;
        })
        .join(" ")}
      fill={fillOpacity > 0 ? color : "none"}
      fillOpacity={fillOpacity}
      stroke={color}
      strokeWidth={1.5}
      strokeDasharray={dash}
    />
  );
}

export function PlaneLabel({ view, at, children }: { view: PlaneView; at: Vec; children: string }) {
  const p = toPx(view, at);
  // The label sits on the side away from the origin, clear of the arrow it names.
  const right = at.x >= 0;
  return (
    <text
      x={round(p.x + (right ? LABEL_OFFSET : -LABEL_OFFSET))}
      y={round(p.y + (at.y >= 0 ? -LABEL_OFFSET : 2 * LABEL_OFFSET))}
      textAnchor={right ? "start" : "end"}
      fontSize={13}
      fill="var(--fg)"
      {...LABEL_HALO}
    >
      {children}
    </text>
  );
}

export interface PlaneHandle {
  id: string;
  at: Vec;
  color: string;
}

interface PlaneProps {
  view: PlaneView;
  title: string;
  /** The id of the Summary that describes the figure. */
  summaryId: string;
  /** Tips the pointer can drag. Pointer-only: the lab must offer a keyboard control as well. */
  handles?: readonly PlaneHandle[];
  onDrag?: (id: string, point: Vec) => void;
  onDragEnd?: () => void;
  children: ReactNode;
}

export function Plane({
  view,
  title,
  summaryId,
  handles = [],
  onDrag,
  onDragEnd,
  children,
}: PlaneProps) {
  const [dragging, setDragging] = useState<{ id: string; pointerId: number } | null>(null);
  // The handle last grabbed is drawn on top, so it stays reachable when two overlap.
  const [top, setTop] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const titleId = useSvgId();
  const { width, height, unit } = view;
  const origin = toPx(view, { x: 0, y: 0 });

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const ctm = svgRef.current?.getScreenCTM();
    if (dragging?.pointerId !== event.pointerId || !ctm) return;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
    onDrag?.(dragging.id, { x: (p.x - origin.x) / unit, y: (origin.y - p.y) / unit });
  };
  const startDrag = (id: string) => (event: PointerEvent<SVGCircleElement>) => {
    // One pointer at a time, and only its main button: a second finger or a right-click is not a drag.
    if (dragging !== null || event.button !== 0) return;
    svgRef.current?.setPointerCapture(event.pointerId);
    setDragging({ id, pointerId: event.pointerId });
    setTop(id);
  };
  const endDrag = (event: PointerEvent<SVGSVGElement>) => {
    if (dragging?.pointerId !== event.pointerId) return;
    setDragging(null);
    onDragEnd?.();
  };

  const columns = Math.floor(width / 2 / unit);
  const rows = Math.floor(height / 2 / unit);
  const steps = (n: number) => Array.from({ length: 2 * n + 1 }, (_, i) => i - n);
  const ordered = [...handles].sort((a, b) => Number(a.id === top) - Number(b.id === top));

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-labelledby={titleId}
      aria-describedby={summaryId}
      className="h-auto w-full rounded-md border border-border bg-bg select-none"
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <title id={titleId}>{title}</title>
      {steps(columns).map((k) => (
        <line
          key={`x${k}`}
          x1={round(origin.x + k * unit)}
          x2={round(origin.x + k * unit)}
          y1={0}
          y2={height}
          stroke={k === 0 ? "var(--border-strong)" : "var(--border)"}
        />
      ))}
      {steps(rows).map((k) => (
        <line
          key={`y${k}`}
          x1={0}
          x2={width}
          y1={round(origin.y + k * unit)}
          y2={round(origin.y + k * unit)}
          stroke={k === 0 ? "var(--border-strong)" : "var(--border)"}
        />
      ))}
      {children}
      {ordered.map(({ id, at, color }) => {
        const p = toPx(view, at);
        return (
          <circle
            key={id}
            cx={round(p.x)}
            cy={round(p.y)}
            r={HANDLE_RADIUS}
            fill={color}
            fillOpacity={dragging?.id === id ? 0.45 : 0.18}
            stroke={color}
            // Only the handle claims the touch, so a swipe elsewhere still scrolls the page.
            className="cursor-grab touch-none"
            onPointerDown={startDrag(id)}
          />
        );
      })}
    </svg>
  );
}
