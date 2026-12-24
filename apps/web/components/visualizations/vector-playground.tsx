"use client";

import { useRef, useState, type PointerEvent } from "react";
import { LiveStatus, SegmentedControl, Slider, Summary, useSvgId } from "./controls";
import { snap, type Vec } from "./matrix-math";
import { NumberGrid } from "./number-grid";
import { formatNumber, linearScale, round } from "./plot";
import { useAnnouncer } from "./use-announcer";
import {
  add,
  angleDegrees,
  dot,
  norm,
  project,
  scale,
  subtract,
  type NormKind,
} from "./vector-playground-math";

const WIDTH = 360;
const HEIGHT = 300;
// 50 px per unit on both axes, so angles and lengths keep their true shape.
const X_DOMAIN: [number, number] = [-3.6, 3.6];
const Y_DOMAIN: [number, number] = [-3, 3];
const ENTRY_LIMIT = 3;
const ENTRY_STEP = 0.1;
const GRID = 4;
const HANDLE_RADIUS = 12;
const ARC_RADIUS = 0.45;
const SCALE_LIMIT = 2;

const sx = linearScale(X_DOMAIN, [0, WIDTH]);
const sy = linearScale(Y_DOMAIN, [HEIGHT, 0]);
const planeX = linearScale([0, WIDTH], X_DOMAIN);
const planeY = linearScale([HEIGHT, 0], Y_DOMAIN);
const toPx = (v: Vec) => `${round(sx(v.x))},${round(sy(v.y))}`;

type Mode = "sum" | "difference" | "scale" | "projection" | "norms";
const MODES: readonly { value: Mode; label: string }[] = [
  { value: "sum", label: "u + v" },
  { value: "difference", label: "u − v" },
  { value: "scale", label: "c · u" },
  { value: "projection", label: "Project u onto v" },
  { value: "norms", label: "Norms of u" },
];

type Cell = "ux" | "uy" | "vx" | "vy";
const CELLS: { key: Cell; label: string }[] = [
  { key: "ux", label: "u, x component" },
  { key: "uy", label: "u, y component" },
  { key: "vx", label: "v, x component" },
  { key: "vy", label: "v, y component" },
];

const U_COLOR = "var(--accent)";
const V_COLOR = "var(--verdict-error)";
const RESULT_COLOR = "var(--verdict-accepted)";
const NORM_STYLE: Record<NormKind, { label: string; color: string; dash: string }> = {
  l1: { label: "‖u‖₁ (diamond)", color: "var(--fg-muted)", dash: "2 3" },
  l2: { label: "‖u‖₂ (circle)", color: "var(--accent)", dash: "none" },
  linf: { label: "‖u‖∞ (square)", color: "var(--verdict-accepted)", dash: "6 3" },
};

const fmt = (value: number) => formatNumber(value, 2);
const fmtVec = (v: Vec) => `(${fmt(v.x)}, ${fmt(v.y)})`;
const fmtAngle = (degrees: number) => `${formatNumber(degrees, 1)}°`;

function describeMode(mode: Mode, u: Vec, v: Vec, c: number): string {
  switch (mode) {
    case "sum":
      return `u + v = ${fmtVec(add(u, v))}: place v's tail on u's tip and the sum runs from the origin to v's new tip.`;
    case "difference":
      return `u − v = ${fmtVec(subtract(u, v))}: the arrow from v's tip to u's tip, moved to start at the origin.`;
    case "scale": {
      const way =
        c === 0
          ? "which is the zero vector"
          : `${fmt(Math.abs(c))} times as long as u, pointing ${c > 0 ? "the same way" : "the opposite way"}`;
      return `c · u with c = ${fmt(c)} is ${fmtVec(scale(c, u))}, ${way}.`;
    }
    case "projection": {
      const p = project(u, v);
      return p
        ? `u's shadow on the line through v is ${fmtVec(p.vector)}, a signed length of ${fmt(p.scalar)} along v; what is left, ${fmtVec(p.residual)}, is perpendicular to v.`
        : "v is the zero vector, so there is no line to project onto.";
    }
    case "norms":
      return (
        `‖u‖₁ = ${fmt(norm(u, "l1"))}, ‖u‖₂ = ${fmt(norm(u, "l2"))} and ‖u‖∞ = ${fmt(norm(u, "linf"))}: ` +
        "u sits on the diamond, the circle and the square of those sizes."
      );
  }
}

function describe(mode: Mode, u: Vec, v: Vec, c: number): string {
  const angle = angleDegrees(u, v);
  const angleText =
    angle === null
      ? "one of them is the zero vector, so there is no angle between them"
      : `the angle between them is ${fmtAngle(angle)}, so u · v = ‖u‖ ‖v‖ cos θ = ` +
        `${fmt(norm(u, "l2"))} × ${fmt(norm(v, "l2"))} × ${fmt(Math.cos((angle * Math.PI) / 180))}`;
  return (
    `u = ${fmtVec(u)} and v = ${fmtVec(v)}. Their dot product is ${fmt(dot(u, v))} and ${angleText}. ` +
    describeMode(mode, u, v, c)
  );
}

/** The boundary of the ball of radius r in a norm, as SVG polygon points (the circle sampled). */
function ballPoints(kind: NormKind, r: number): string {
  const corners: Vec[] =
    kind === "l1"
      ? [
          { x: r, y: 0 },
          { x: 0, y: r },
          { x: -r, y: 0 },
          { x: 0, y: -r },
        ]
      : kind === "linf"
        ? [
            { x: r, y: r },
            { x: -r, y: r },
            { x: -r, y: -r },
            { x: r, y: -r },
          ]
        : Array.from({ length: 72 }, (_, i) => {
            const t = (i / 72) * 2 * Math.PI;
            return { x: r * Math.cos(t), y: r * Math.sin(t) };
          });
  return corners.map(toPx).join(" ");
}

/** An SVG arc path from u's direction to v's, the short way round, at a fixed radius. */
function anglePath(u: Vec, v: Vec): string {
  const a = Math.atan2(u.y, u.x);
  const b = Math.atan2(v.y, v.x);
  const from = { x: ARC_RADIUS * Math.cos(a), y: ARC_RADIUS * Math.sin(a) };
  const to = { x: ARC_RADIUS * Math.cos(b), y: ARC_RADIUS * Math.sin(b) };
  // Sweep flag 0 turns counter-clockwise on screen, which is counter-clockwise in the plane too.
  const ccw = Math.sin(b - a) >= 0;
  const r = sx(ARC_RADIUS) - sx(0);
  return `M${toPx(from)} A${r} ${r} 0 0 ${ccw ? 0 : 1} ${toPx(to)}`;
}

function Arrow({
  from = { x: 0, y: 0 },
  to,
  color,
  markerId,
  dashed = false,
}: {
  from?: Vec;
  to: Vec;
  color: string;
  markerId: string;
  dashed?: boolean;
}) {
  return (
    <line
      x1={round(sx(from.x))}
      y1={round(sy(from.y))}
      x2={round(sx(to.x))}
      y2={round(sy(to.y))}
      stroke={color}
      strokeWidth={2.5}
      strokeDasharray={dashed ? "5 4" : undefined}
      markerEnd={`url(#${markerId})`}
    />
  );
}

/** Two draggable vectors with their sum, difference, scaling, dot product, angle and projection. */
export default function VectorPlayground() {
  const [u, setU] = useState<Vec>({ x: 2, y: 1 });
  const [v, setV] = useState<Vec>({ x: 0.5, y: 2 });
  const [mode, setMode] = useState<Mode>("sum");
  const [c, setC] = useState(1.5);
  const [dragging, setDragging] = useState<"u" | "v" | null>(null);
  const [topHandle, setTopHandle] = useState<"u" | "v">("v");
  const svgRef = useRef<SVGSVGElement>(null);
  const titleId = useSvgId();
  const summaryId = useSvgId();
  const markerU = useSvgId();
  const markerV = useSvgId();
  const markerResult = useSvgId();
  const clipId = useSvgId();

  const summary = describe(mode, u, v, c);
  const { message, announce } = useAnnouncer(summary);
  const angle = angleDegrees(u, v);
  const projection = project(u, v);

  const values: Record<Cell, number> = { ux: u.x, uy: u.y, vx: v.x, vy: v.y };
  const commit = (key: Cell, value: number) => {
    if (key === "ux") setU((p) => ({ ...p, x: value }));
    if (key === "uy") setU((p) => ({ ...p, y: value }));
    if (key === "vx") setV((p) => ({ ...p, x: value }));
    if (key === "vy") setV((p) => ({ ...p, y: value }));
    announce();
  };

  const pointerToPlane = (event: PointerEvent<SVGSVGElement>): Vec | null => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
    const clamp = (n: number) => Math.max(-ENTRY_LIMIT, Math.min(ENTRY_LIMIT, snap(n, ENTRY_STEP)));
    return { x: clamp(planeX(p.x)), y: clamp(planeY(p.y)) };
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const p = pointerToPlane(event);
    if (!p) return;
    (dragging === "u" ? setU : setV)(p);
  };

  const startDrag = (which: "u" | "v") => (event: PointerEvent<SVGCircleElement>) => {
    svgRef.current?.setPointerCapture(event.pointerId);
    setDragging(which);
    setTopHandle(which);
  };

  const endDrag = () => {
    if (!dragging) return;
    setDragging(null);
    announce();
  };

  const gridLines: { from: Vec; to: Vec }[] = [];
  for (let k = -GRID; k <= GRID; k++) {
    gridLines.push({ from: { x: k, y: -GRID }, to: { x: k, y: GRID } });
    gridLines.push({ from: { x: -GRID, y: k }, to: { x: GRID, y: k } });
  }
  const uHandle = { which: "u" as const, at: u, color: U_COLOR };
  const vHandle = { which: "v" as const, at: v, color: V_COLOR };
  const handles = topHandle === "u" ? [vHandle, uHandle] : [uHandle, vHandle];

  return (
    <div className="relative flex flex-col gap-4">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby={titleId}
        aria-describedby={summaryId}
        className="h-auto w-full touch-none rounded-md border border-border bg-bg select-none"
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <title id={titleId}>Two vectors u and v in the plane and what they combine into</title>
        <defs>
          <clipPath id={clipId}>
            <rect x={0} y={0} width={WIDTH} height={HEIGHT} />
          </clipPath>
          {[
            { id: markerU, color: U_COLOR },
            { id: markerV, color: V_COLOR },
            { id: markerResult, color: RESULT_COLOR },
          ].map((m) => (
            <marker
              key={m.id}
              id={m.id}
              viewBox="0 0 10 10"
              refX={8}
              refY={5}
              markerWidth={6}
              markerHeight={6}
              orient="auto-start-reverse"
            >
              <path d="M0 0 L10 5 L0 10 z" fill={m.color} />
            </marker>
          ))}
        </defs>
        <g clipPath={`url(#${clipId})`}>
          {gridLines.map(({ from, to }, index) => (
            <line
              key={index}
              x1={sx(from.x)}
              y1={sy(from.y)}
              x2={sx(to.x)}
              y2={sy(to.y)}
              stroke="var(--border)"
              strokeWidth={1}
            />
          ))}
          <line x1={0} x2={WIDTH} y1={sy(0)} y2={sy(0)} stroke="var(--border-strong)" />
          <line x1={sx(0)} x2={sx(0)} y1={0} y2={HEIGHT} stroke="var(--border-strong)" />

          {mode === "norms"
            ? (Object.keys(NORM_STYLE) as NormKind[]).map((kind) => (
                <polygon
                  key={kind}
                  points={ballPoints(kind, norm(u, kind))}
                  fill="none"
                  stroke={NORM_STYLE[kind].color}
                  strokeWidth={1.5}
                  strokeDasharray={NORM_STYLE[kind].dash}
                />
              ))
            : null}

          {mode === "projection" && projection ? (
            <>
              <line
                x1={round(sx(-GRID * 2 * v.x))}
                y1={round(sy(-GRID * 2 * v.y))}
                x2={round(sx(GRID * 2 * v.x))}
                y2={round(sy(GRID * 2 * v.y))}
                stroke={V_COLOR}
                strokeOpacity={0.4}
                strokeDasharray="6 4"
              />
              <line
                x1={round(sx(projection.vector.x))}
                y1={round(sy(projection.vector.y))}
                x2={round(sx(u.x))}
                y2={round(sy(u.y))}
                stroke="var(--fg-muted)"
                strokeDasharray="3 3"
              />
              <Arrow to={projection.vector} color={RESULT_COLOR} markerId={markerResult} />
            </>
          ) : null}

          {mode === "sum" ? (
            <>
              <Arrow from={u} to={add(u, v)} color={V_COLOR} markerId={markerV} dashed />
              <Arrow to={add(u, v)} color={RESULT_COLOR} markerId={markerResult} />
            </>
          ) : null}

          {mode === "difference" ? (
            <>
              <Arrow from={v} to={u} color={RESULT_COLOR} markerId={markerResult} dashed />
              <Arrow to={subtract(u, v)} color={RESULT_COLOR} markerId={markerResult} />
            </>
          ) : null}

          {mode === "scale" && c !== 0 ? (
            <Arrow to={scale(c, u)} color={RESULT_COLOR} markerId={markerResult} />
          ) : null}

          {angle !== null ? (
            <path d={anglePath(u, v)} fill="none" stroke="var(--fg-muted)" strokeWidth={1.5} />
          ) : null}
          <Arrow to={u} color={U_COLOR} markerId={markerU} />
          <Arrow to={v} color={V_COLOR} markerId={markerV} />
          <text x={round(sx(u.x)) + 8} y={round(sy(u.y)) - 8} fontSize={13} fill="var(--fg)">
            u
          </text>
          <text x={round(sx(v.x)) + 8} y={round(sy(v.y)) - 8} fontSize={13} fill="var(--fg)">
            v
          </text>
        </g>
        {/* Pointer-only shortcuts; the number boxes below do the same from the keyboard. */}
        {handles.map(({ which, at, color }) => (
          <circle
            key={which}
            cx={round(sx(at.x))}
            cy={round(sy(at.y))}
            r={HANDLE_RADIUS}
            fill={color}
            fillOpacity={dragging === which ? 0.45 : 0.18}
            stroke={color}
            className="cursor-grab"
            onPointerDown={startDrag(which)}
          />
        ))}
      </svg>

      <SegmentedControl
        legend="Show"
        value={mode}
        options={MODES}
        onChange={(next) => {
          setMode(next);
          announce();
        }}
      />

      {mode === "scale" ? (
        <Slider
          label="Scale factor c"
          value={c}
          min={-SCALE_LIMIT}
          max={SCALE_LIMIT}
          step={0.1}
          onChange={(next) => setC(snap(next, 0.1))}
          format={fmt}
        />
      ) : null}

      <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
        <NumberGrid
          legend="Vectors u (top row) and v (bottom row)"
          hint="Each component from −3 to 3, or drag the tips."
          cells={CELLS}
          values={values}
          onCommit={commit}
          limit={ENTRY_LIMIT}
          step={ENTRY_STEP}
        />
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-fg-muted">u · v</dt>
          <dd className="font-mono tabular-nums">{fmt(dot(u, v))}</dd>
          <dt className="text-fg-muted">‖u‖, ‖v‖</dt>
          <dd className="font-mono tabular-nums">
            {fmt(norm(u, "l2"))}, {fmt(norm(v, "l2"))}
          </dd>
          <dt className="text-fg-muted">angle θ</dt>
          <dd className="font-mono tabular-nums">{angle === null ? "none" : fmtAngle(angle)}</dd>
          {mode === "norms"
            ? (Object.keys(NORM_STYLE) as NormKind[]).map((kind) => (
                <div key={kind} className="contents">
                  <dt className="text-fg-muted">{NORM_STYLE[kind].label}</dt>
                  <dd className="font-mono tabular-nums">{fmt(norm(u, kind))}</dd>
                </div>
              ))
            : null}
        </dl>
      </div>

      <Summary id={summaryId}>{summary}</Summary>
      <LiveStatus message={message} />
    </div>
  );
}
