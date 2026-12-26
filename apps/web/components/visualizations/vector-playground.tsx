"use client";

import { useState } from "react";
import { LiveStatus, SegmentedControl, Slider, Summary, useSvgId } from "./controls";
import { snap, type Vec } from "./matrix-math";
import { NumberGrid } from "./number-grid";
import {
  Arrow,
  LineThrough,
  Plane,
  PlaneLabel,
  Segment,
  Shape,
  fmt2,
  fmtTyped,
  fmtVec,
  type PlaneView,
} from "./plane";
import { formatNumber, round } from "./plot";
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

// The view reaches past the entry limit, so most sums stay in sight.
const VIEW: PlaneView = { width: 360, height: 304, unit: 38 };
const ENTRY_LIMIT = 3;
const ENTRY_STEP = 0.1;
const ARC_RADIUS_PX = 22;
const SCALE_LIMIT = 2;
const CIRCLE_POINTS = 72;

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
const NORM_STYLE: Record<NormKind, { label: string; color: string; dash?: string }> = {
  l1: { label: "‖u‖₁ (diamond)", color: "var(--fg-muted)", dash: "2 3" },
  l2: { label: "‖u‖₂ (circle)", color: "var(--accent)" },
  linf: { label: "‖u‖∞ (square)", color: "var(--verdict-accepted)", dash: "6 3" },
};

const NORMS = Object.keys(NORM_STYLE) as NormKind[];
const fmtAngle = (degrees: number) => `${formatNumber(degrees, 1)}°`;

function describeMode(mode: Mode, u: Vec, v: Vec, c: number): string {
  switch (mode) {
    case "sum":
      return `u + v = ${fmtVec(add(u, v))}: place v's tail on u's tip and the sum runs from the origin to v's new tip.`;
    case "difference":
      return `u − v = ${fmtVec(subtract(u, v))}: the arrow from v's tip to u's tip, moved to start at the origin.`;
    case "scale": {
      const way =
        c === 0 || norm(u, "l2") === 0
          ? `which is the zero vector${c === 0 ? "" : ", since u is"}`
          : `${fmt2(Math.abs(c))} times as long as u, pointing ${c > 0 ? "the same way" : "the opposite way"}`;
      return `c · u with c = ${fmt2(c)} is ${fmtVec(scale(c, u))}, ${way}.`;
    }
    case "projection": {
      const p = project(u, v);
      return p
        ? `u's shadow on the line through v is ${fmtVec(p.vector)}, a signed length of ${fmt2(p.scalar)} along v; what is left, ${fmtVec(p.residual)}, is perpendicular to v.`
        : "v is the zero vector, so there is no line to project onto.";
    }
    case "norms":
      return (
        `‖u‖₁ = ${fmt2(norm(u, "l1"))}, ‖u‖₂ = ${fmt2(norm(u, "l2"))} and ‖u‖∞ = ${fmt2(norm(u, "linf"))}: ` +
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
        `${fmt2(norm(u, "l2"))} × ${fmt2(norm(v, "l2"))} × ${fmt2(Math.cos((angle * Math.PI) / 180))}`;
  return (
    `u = ${fmtVec(u, fmtTyped)} and v = ${fmtVec(v, fmtTyped)}. Their dot product is ${fmt2(dot(u, v))} and ${angleText}. ` +
    describeMode(mode, u, v, c)
  );
}

/** The boundary of the ball of radius r in a norm (the circle sampled). */
function ballOutline(kind: NormKind, r: number): Vec[] {
  switch (kind) {
    case "l1":
      return [
        { x: r, y: 0 },
        { x: 0, y: r },
        { x: -r, y: 0 },
        { x: 0, y: -r },
      ];
    case "linf":
      return [
        { x: r, y: r },
        { x: -r, y: r },
        { x: -r, y: -r },
        { x: r, y: -r },
      ];
    case "l2":
      return Array.from({ length: CIRCLE_POINTS }, (_, i) => {
        const t = (i / CIRCLE_POINTS) * 2 * Math.PI;
        return { x: r * Math.cos(t), y: r * Math.sin(t) };
      });
  }
}

/** An SVG arc from u's direction to v's, the short way round. */
function anglePath(u: Vec, v: Vec): string {
  const a = Math.atan2(u.y, u.x);
  const b = Math.atan2(v.y, v.x);
  const at = (t: number) =>
    `${round(VIEW.width / 2 + ARC_RADIUS_PX * Math.cos(t))} ${round(VIEW.height / 2 - ARC_RADIUS_PX * Math.sin(t))}`;
  // Sweep flag 0 turns anticlockwise on screen, which is anticlockwise in the plane too.
  const sweep = Math.sin(b - a) >= 0 ? 0 : 1;
  return `M${at(a)} A${ARC_RADIUS_PX} ${ARC_RADIUS_PX} 0 0 ${sweep} ${at(b)}`;
}

/** The arrows and outlines a mode adds to u and v. */
function ModeOverlay({ mode, u, v, c }: { mode: Mode; u: Vec; v: Vec; c: number }) {
  switch (mode) {
    case "sum": {
      const sum = add(u, v);
      return (
        <>
          <Arrow view={VIEW} from={u} to={sum} color={V_COLOR} dashed />
          <Arrow view={VIEW} to={sum} color={RESULT_COLOR} />
          <PlaneLabel view={VIEW} at={sum}>
            u + v
          </PlaneLabel>
        </>
      );
    }
    case "difference": {
      const difference = subtract(u, v);
      return (
        <>
          <Arrow view={VIEW} from={v} to={u} color={RESULT_COLOR} dashed />
          <Arrow view={VIEW} to={difference} color={RESULT_COLOR} />
          <PlaneLabel view={VIEW} at={difference}>
            u − v
          </PlaneLabel>
        </>
      );
    }
    case "scale":
      return (
        <>
          <Arrow view={VIEW} to={scale(c, u)} color={RESULT_COLOR} />
          <PlaneLabel view={VIEW} at={scale(c, u)}>
            c · u
          </PlaneLabel>
        </>
      );
    case "projection": {
      const p = project(u, v);
      return p ? (
        <>
          <LineThrough view={VIEW} direction={v} color={V_COLOR} />
          <Segment view={VIEW} from={p.vector} to={u} color="var(--fg-muted)" />
          <Arrow view={VIEW} to={p.vector} color={RESULT_COLOR} />
          <PlaneLabel view={VIEW} at={p.vector}>
            shadow
          </PlaneLabel>
        </>
      ) : null;
    }
    case "norms":
      return NORMS.map((kind) => (
        <Shape
          key={kind}
          view={VIEW}
          points={ballOutline(kind, norm(u, kind))}
          color={NORM_STYLE[kind].color}
          dash={NORM_STYLE[kind].dash}
        />
      ));
  }
}

/**
 * Whether the overlay's arrow is longer than the arrow it lies along. The longer one goes
 * underneath, so neither hides the other.
 */
function overlayGoesUnder(mode: Mode, u: Vec, v: Vec, c: number): boolean {
  if (mode === "scale") return Math.abs(c) > 1;
  if (mode === "projection") return Math.abs(project(u, v)?.scalar ?? 0) > norm(v, "l2");
  return true;
}

/** Two draggable vectors with their sum, difference, scaling, dot product, angle and projection. */
export default function VectorPlayground() {
  const [u, setU] = useState<Vec>({ x: 2, y: 1 });
  const [v, setV] = useState<Vec>({ x: 0.5, y: 2 });
  const [mode, setMode] = useState<Mode>("sum");
  const [c, setC] = useState(1.5);
  const summaryId = useSvgId();

  const summary = describe(mode, u, v, c);
  const { message, announce } = useAnnouncer(summary);
  const angle = angleDegrees(u, v);
  const overlay = <ModeOverlay mode={mode} u={u} v={v} c={c} />;
  const overlayUnder = overlayGoesUnder(mode, u, v, c);

  const values: Record<Cell, number> = { ux: u.x, uy: u.y, vx: v.x, vy: v.y };
  const commit = (key: Cell, value: number) => {
    if (key === "ux") setU((p) => ({ ...p, x: value }));
    if (key === "uy") setU((p) => ({ ...p, y: value }));
    if (key === "vx") setV((p) => ({ ...p, x: value }));
    if (key === "vy") setV((p) => ({ ...p, y: value }));
    announce();
  };

  const drag = (id: string, point: Vec) => {
    const clamp = (n: number) => Math.max(-ENTRY_LIMIT, Math.min(ENTRY_LIMIT, snap(n, ENTRY_STEP)));
    (id === "u" ? setU : setV)({ x: clamp(point.x), y: clamp(point.y) });
  };

  return (
    <div className="relative flex flex-col gap-4">
      <Plane
        view={VIEW}
        title="Two vectors u and v in the plane and what they combine into"
        summaryId={summaryId}
        handles={[
          { id: "u", at: u, color: U_COLOR },
          { id: "v", at: v, color: V_COLOR },
        ]}
        onDrag={drag}
        onDragEnd={announce}
      >
        {overlayUnder ? overlay : null}
        {angle !== null ? (
          <path d={anglePath(u, v)} fill="none" stroke="var(--fg-muted)" strokeWidth={1.5} />
        ) : null}
        <Arrow view={VIEW} to={u} color={U_COLOR} />
        <Arrow view={VIEW} to={v} color={V_COLOR} />
        {overlayUnder ? null : overlay}
        <PlaneLabel view={VIEW} at={u}>
          u
        </PlaneLabel>
        <PlaneLabel view={VIEW} at={v}>
          v
        </PlaneLabel>
      </Plane>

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
          format={fmt2}
        />
      ) : null}

      <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
        <NumberGrid
          legend="Vectors u (top row) and v (bottom row)"
          hint="Each component from −3 to 3. Dragging a tip does the same."
          cells={CELLS}
          values={values}
          onCommit={commit}
          limit={ENTRY_LIMIT}
          step={ENTRY_STEP}
        />
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-fg-muted">u · v</dt>
          <dd className="font-mono tabular-nums">{fmt2(dot(u, v))}</dd>
          <dt className="text-fg-muted">‖u‖, ‖v‖</dt>
          <dd className="font-mono tabular-nums">
            {fmt2(norm(u, "l2"))}, {fmt2(norm(v, "l2"))}
          </dd>
          <dt className="text-fg-muted">angle θ</dt>
          <dd className="font-mono tabular-nums">{angle === null ? "none" : fmtAngle(angle)}</dd>
          {mode === "norms"
            ? NORMS.map((kind) => (
                <div key={kind} className="contents">
                  <dt className="text-fg-muted">{NORM_STYLE[kind].label}</dt>
                  <dd className="font-mono tabular-nums">{fmt2(norm(u, kind))}</dd>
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
