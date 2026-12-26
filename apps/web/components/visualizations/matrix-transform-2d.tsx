"use client";

import { useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LiveStatus, Summary, useSvgId } from "./controls";
import {
  apply,
  determinant,
  eigen,
  orientation,
  snap,
  type Eigen,
  type Matrix,
  type Orientation,
  type Vec,
} from "./matrix-math";
import { fmt2, fmtMatrix, fmtTyped, fmtVec } from "./plane";
import { linearScale, round } from "./plot";
import { useAnnouncer } from "./use-announcer";

const WIDTH = 360;
const HEIGHT = 300;
// 50 px per unit on both axes, so angles and areas keep their true shape.
const X_DOMAIN: [number, number] = [-3.6, 3.6];
const Y_DOMAIN: [number, number] = [-3, 3];
const ENTRY_LIMIT = 3;
const ENTRY_STEP = 0.1;
/** Grid lines drawn from -GRID to GRID; far enough that a stretched grid still fills the view. */
const GRID = 8;
// 12 px in the 360 px view: a comfortable target on a phone once the figure is scaled down.
const HANDLE_RADIUS = 12;

const sx = linearScale(X_DOMAIN, [0, WIDTH]);
const sy = linearScale(Y_DOMAIN, [HEIGHT, 0]);
const planeX = linearScale([0, WIDTH], X_DOMAIN);
const planeY = linearScale([HEIGHT, 0], Y_DOMAIN);
const toPx = (v: Vec) => `${round(sx(v.x))},${round(sy(v.y))}`;

type Cell = keyof Matrix;
const CELLS: { cell: Cell; label: string }[] = [
  { cell: "a", label: "Row 1, column 1" },
  { cell: "b", label: "Row 1, column 2" },
  { cell: "c", label: "Row 2, column 1" },
  { cell: "d", label: "Row 2, column 2" },
];

const PRESETS: { name: string; matrix: Matrix }[] = [
  { name: "Identity", matrix: { a: 1, b: 0, c: 0, d: 1 } },
  { name: "Stretch", matrix: { a: 2, b: 0, c: 0, d: 0.5 } },
  { name: "Rotate 90°", matrix: { a: 0, b: -1, c: 1, d: 0 } },
  { name: "Shear", matrix: { a: 1, b: 1, c: 0, d: 1 } },
  { name: "Reflect", matrix: { a: 0, b: 1, c: 1, d: 0 } },
  { name: "Squash flat", matrix: { a: 1, b: 2, c: 0.5, d: 1 } },
];

const DEFAULT_MATRIX: Matrix = { a: 1.5, b: 0.5, c: 0.5, d: 1 };

const draftsOf = (m: Matrix) =>
  Object.fromEntries(CELLS.map(({ cell }) => [cell, String(m[cell])])) as Record<Cell, string>;

/** A typed entry within the editable range, or null while the box holds something else. */
function parseEntry(text: string): number | null {
  if (text.trim() === "") return null;
  const value = Number(text);
  return Number.isFinite(value) && Math.abs(value) <= ENTRY_LIMIT ? value : null;
}

const AREA_COLOR: Record<Orientation, string> = {
  flat: "var(--fg-muted)",
  kept: "var(--accent)",
  flipped: "var(--danger)",
};

function describeArea(det: number): string {
  const area = `the unit square becomes a parallelogram of area ${fmt2(Math.abs(det))}`;
  switch (orientation(det)) {
    case "flat":
      return "the unit square collapses onto a line or a point, area 0";
    case "kept":
      return `${area}, keeping its orientation`;
    case "flipped":
      return `${area}, flipped over (negative orientation)`;
  }
}

function describeEigen(e: Eigen): string {
  switch (e.kind) {
    case "complex":
      return `The eigenvalues are complex, ${fmt2(e.re)} ± ${fmt2(e.im)}i, so no real direction is kept.`;
    case "scalar":
      return `Every direction is an eigenvector, with eigenvalue ${fmt2(e.value)}.`;
    case "real":
      return e.pairs.length === 1
        ? `One eigen-direction: ${fmtVec(e.pairs[0]!.vector)} is scaled by ${fmt2(e.pairs[0]!.value)}.`
        : `Eigenvectors: ${e.pairs
            .map((p) => `${fmtVec(p.vector)} is scaled by ${fmt2(p.value)}`)
            .join(", and ")}.`;
  }
}

function describe(m: Matrix): string {
  const det = determinant(m);
  return (
    `The matrix ${fmtMatrix(m, fmtTyped)} sends î to ${fmtVec({ x: m.a, y: m.c }, fmtTyped)} ` +
    `and ĵ to ${fmtVec({ x: m.b, y: m.d }, fmtTyped)}. Its determinant is ${fmt2(det)}: ${describeArea(det)}. ` +
    describeEigen(eigen(m))
  );
}

function Arrow({ to, color, markerId }: { to: Vec; color: string; markerId: string }) {
  return (
    <line
      x1={sx(0)}
      y1={sy(0)}
      x2={round(sx(to.x))}
      y2={round(sy(to.y))}
      stroke={color}
      strokeWidth={2.5}
      markerEnd={`url(#${markerId})`}
    />
  );
}

/** A 2x2 matrix acting on the plane: edit it or drag the basis vectors and watch the grid move. */
export default function MatrixTransform2d() {
  const [matrix, setMatrix] = useState<Matrix>(DEFAULT_MATRIX);
  const [drafts, setDrafts] = useState(() => draftsOf(DEFAULT_MATRIX));
  const [dragging, setDragging] = useState<{ which: "i" | "j"; pointerId: number } | null>(null);
  // The handle last grabbed is drawn on top, so it stays reachable when the two overlap.
  const [topHandle, setTopHandle] = useState<"i" | "j">("j");
  const svgRef = useRef<SVGSVGElement>(null);
  const titleId = useSvgId();
  const summaryId = useSvgId();
  const markerI = useSvgId();
  const markerJ = useSvgId();
  const clipId = useSvgId();
  const entryErrorId = useSvgId();

  const summary = describe(matrix);
  const { message, announce } = useAnnouncer(summary);
  const det = determinant(matrix);
  const e = eigen(matrix);
  const iHat = { x: matrix.a, y: matrix.c };
  const jHat = { x: matrix.b, y: matrix.d };

  const setAll = (next: Matrix) => {
    setMatrix(next);
    setDrafts(draftsOf(next));
  };

  const editCell = (cell: Cell, text: string) => {
    setDrafts((current) => ({ ...current, [cell]: text }));
    const value = parseEntry(text);
    if (value === null) return;
    setMatrix((current) => ({ ...current, [cell]: value }));
    announce();
  };

  // Leaving a box that holds no usable number puts back the value in use.
  const settleCell = (cell: Cell) =>
    setDrafts((current) => ({ ...current, [cell]: String(matrix[cell]) }));

  /** The pointer's position in plane coordinates, snapped and kept inside the editable range. */
  const pointerToPlane = (event: PointerEvent<SVGSVGElement>): Vec | null => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
    const clamp = (v: number) => Math.max(-ENTRY_LIMIT, Math.min(ENTRY_LIMIT, snap(v, ENTRY_STEP)));
    return { x: clamp(planeX(p.x)), y: clamp(planeY(p.y)) };
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (dragging?.pointerId !== event.pointerId) return;
    const p = pointerToPlane(event);
    if (!p) return;
    setAll(dragging.which === "i" ? { ...matrix, a: p.x, c: p.y } : { ...matrix, b: p.x, d: p.y });
  };

  const startDrag = (which: "i" | "j") => (event: PointerEvent<SVGCircleElement>) => {
    // One pointer at a time, and only its main button, as in Plane.
    if (dragging !== null || event.button !== 0) return;
    svgRef.current?.setPointerCapture(event.pointerId);
    setDragging({ which, pointerId: event.pointerId });
    setTopHandle(which);
  };

  const endDrag = (event: PointerEvent<SVGSVGElement>) => {
    if (dragging?.pointerId !== event.pointerId) return;
    setDragging(null);
    announce();
  };

  const gridLines: { from: Vec; to: Vec }[] = [];
  for (let k = -GRID; k <= GRID; k++) {
    gridLines.push({ from: { x: k, y: -GRID }, to: { x: k, y: GRID } });
    gridLines.push({ from: { x: -GRID, y: k }, to: { x: GRID, y: k } });
  }
  const square = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];
  const areaColor = AREA_COLOR[orientation(det)];
  const iHandle = { which: "i" as const, at: iHat, color: "var(--accent)" };
  const jHandle = { which: "j" as const, at: jHat, color: "var(--verdict-error)" };
  // SVG paints in document order, so the handle drawn last is on top.
  const handles = topHandle === "i" ? [jHandle, iHandle] : [iHandle, jHandle];
  const anyInvalid = CELLS.some(({ cell }) => parseEntry(drafts[cell]) === null);

  return (
    <div className="relative flex flex-col gap-4">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby={titleId}
        aria-describedby={summaryId}
        className="h-auto w-full rounded-md border border-border bg-bg select-none"
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <title id={titleId}>
          The plane under a 2 by 2 matrix: the transformed grid, unit square and basis vectors
        </title>
        <defs>
          <clipPath id={clipId}>
            <rect x={0} y={0} width={WIDTH} height={HEIGHT} />
          </clipPath>
          {[
            { id: markerI, color: "var(--accent)" },
            { id: markerJ, color: "var(--verdict-error)" },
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
              key={`o${index}`}
              x1={sx(from.x)}
              y1={sy(from.y)}
              x2={sx(to.x)}
              y2={sy(to.y)}
              stroke="var(--border)"
              strokeWidth={1}
            />
          ))}
          {gridLines.map(({ from, to }, index) => {
            const a = apply(matrix, from);
            const b = apply(matrix, to);
            return (
              <line
                key={`t${index}`}
                x1={round(sx(a.x))}
                y1={round(sy(a.y))}
                x2={round(sx(b.x))}
                y2={round(sy(b.y))}
                stroke="var(--accent)"
                strokeOpacity={0.3}
                strokeWidth={1}
              />
            );
          })}
          <line x1={0} x2={WIDTH} y1={sy(0)} y2={sy(0)} stroke="var(--border-strong)" />
          <line x1={sx(0)} x2={sx(0)} y1={0} y2={HEIGHT} stroke="var(--border-strong)" />

          {e.kind === "real"
            ? e.pairs.map(({ value, vector }) => (
                <g key={value}>
                  <line
                    x1={round(sx(-GRID * vector.x))}
                    y1={round(sy(-GRID * vector.y))}
                    x2={round(sx(GRID * vector.x))}
                    y2={round(sy(GRID * vector.y))}
                    stroke="var(--verdict-accepted)"
                    strokeWidth={1.5}
                    strokeDasharray="6 4"
                  />
                  <text
                    x={round(sx(2.4 * vector.x)) + 4}
                    y={round(sy(2.4 * vector.y)) - 4}
                    fontSize={11}
                    fill="var(--fg)"
                  >
                    λ = {fmt2(value)}
                  </text>
                </g>
              ))
            : null}

          <polygon
            points={square.map(toPx).join(" ")}
            fill="none"
            stroke="var(--fg-muted)"
            strokeDasharray="4 3"
          />
          <polygon
            points={square.map((p) => toPx(apply(matrix, p))).join(" ")}
            fill={areaColor}
            fillOpacity={0.22}
            stroke={areaColor}
            strokeWidth={1.5}
          />
          <Arrow to={iHat} color="var(--accent)" markerId={markerI} />
          <Arrow to={jHat} color="var(--verdict-error)" markerId={markerJ} />
        </g>
        {/* Pointer-only shortcuts; the matrix entries below do the same from the keyboard. */}
        {handles.map(({ which, at, color }) => (
          <circle
            key={which}
            cx={round(sx(at.x))}
            cy={round(sy(at.y))}
            r={HANDLE_RADIUS}
            fill={color}
            fillOpacity={dragging?.which === which ? 0.45 : 0.18}
            stroke={color}
            className="cursor-grab touch-none"
            onPointerDown={startDrag(which)}
          />
        ))}
      </svg>

      <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-sm font-medium text-fg">Matrix entries</legend>
          <div className="flex items-stretch gap-1.5">
            <span
              aria-hidden
              className="w-1.5 rounded-l-sm border-y-2 border-l-2 border-fg-muted"
            />
            <div className="grid grid-cols-2 gap-1.5">
              {CELLS.map(({ cell, label }) => {
                const invalid = parseEntry(drafts[cell]) === null;
                return (
                  <Input
                    key={cell}
                    type="number"
                    inputMode="decimal"
                    aria-label={label}
                    min={-ENTRY_LIMIT}
                    max={ENTRY_LIMIT}
                    step={ENTRY_STEP}
                    value={drafts[cell]}
                    aria-invalid={invalid || undefined}
                    aria-describedby={invalid ? entryErrorId : undefined}
                    onChange={(event) => editCell(cell, event.target.value)}
                    onBlur={() => settleCell(cell)}
                    className="font-mono tabular-nums"
                  />
                );
              })}
            </div>
            <span
              aria-hidden
              className="w-1.5 rounded-r-sm border-y-2 border-r-2 border-fg-muted"
            />
          </div>
          <p className="mt-1.5 text-xs text-fg-muted">
            Each entry from −3 to 3. Column 1 is where î lands, column 2 where ĵ lands.
          </p>
          {anyInvalid ? (
            <p id={entryErrorId} className="mt-1.5 text-sm text-danger">
              Enter a number between −{ENTRY_LIMIT} and {ENTRY_LIMIT}; the last valid value is used
              until then.
            </p>
          ) : null}
        </fieldset>

        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-fg-muted">det</dt>
          <dd className="font-mono tabular-nums">{fmt2(det)}</dd>
          <dt className="text-fg-muted">î lands at</dt>
          <dd className="font-mono tabular-nums">{fmtVec(iHat, fmtTyped)}</dd>
          <dt className="text-fg-muted">ĵ lands at</dt>
          <dd className="font-mono tabular-nums">{fmtVec(jHat, fmtTyped)}</dd>
        </dl>
      </div>

      <div role="group" aria-label="Example matrices" className="flex flex-wrap gap-2">
        {PRESETS.map(({ name, matrix: preset }) => (
          <Button
            key={name}
            size="sm"
            variant="secondary"
            onClick={() => {
              setAll(preset);
              announce();
            }}
          >
            {name}
          </Button>
        ))}
      </div>

      <Summary id={summaryId}>{summary}</Summary>
      <LiveStatus message={message} />
    </div>
  );
}
