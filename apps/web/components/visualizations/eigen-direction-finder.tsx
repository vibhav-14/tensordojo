"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LiveStatus, SegmentedControl, Slider, Summary, useSvgId } from "./controls";
import {
  characteristicPolynomial,
  directionDegrees,
  isSymmetric,
  iterate,
  probe,
  unitVector,
  type Probe,
} from "./eigen-direction-finder-math";
import { apply, determinant, eigen, type Eigen, type Matrix } from "./matrix-math";
import { MatrixGrid } from "./number-grid";
import {
  Arrow,
  LABEL_HALO,
  LineThrough,
  Plane,
  PlaneLabel,
  Shape,
  fmt2,
  fmtMatrix,
  fmtTyped,
  fmtVec,
  type PlaneView,
} from "./plane";
import { formatNumber, functionPath, linearScale, round } from "./plot";
import { useAnnouncer } from "./use-announcer";
import { scale } from "./vector-playground-math";

const VIEW: PlaneView = { width: 360, height: 320, unit: 36 };
const X_COLOR = "var(--accent)";
const IMAGE_COLOR = "var(--verdict-error)";
const EIGEN_COLOR = "var(--verdict-accepted)";
/** Earlier iterates drawn as a fading trail. */
const TRAIL_SHOWN = 6;
/** How far out along its line an eigenvalue is written, in units. */
const LABEL_REACH = 3;
const CIRCLE = Array.from({ length: 72 }, (_, i) => unitVector(i * 5));

const CURVE = { width: 360, height: 230 };
const CURVE_PAD = 14;

type ViewMode = "plane" | "polynomial";
const VIEW_MODES: readonly { value: ViewMode; label: string }[] = [
  { value: "plane", label: "Unit circle" },
  { value: "polynomial", label: "Characteristic polynomial" },
];

const DEFAULT_MATRIX: Matrix = { a: 2, b: 1, c: 2, d: 3 };
const PRESETS: { name: string; matrix: Matrix }[] = [
  { name: "Two directions", matrix: DEFAULT_MATRIX },
  { name: "Symmetric", matrix: { a: 2.5, b: 1, c: 1, d: 1 } },
  { name: "One flips", matrix: { a: 1, b: 2, c: 2, d: 1 } },
  { name: "Projection", matrix: { a: 0.2, b: 0.4, c: 0.4, d: 0.8 } },
  { name: "Shear", matrix: { a: 1, b: 1, c: 0, d: 1 } },
  { name: "Rotation", matrix: { a: 0, b: -1, c: 1, d: 0 } },
  { name: "Scaling", matrix: { a: 2, b: 0, c: 0, d: 2 } },
];

const fmtAngle = (degrees: number) => `${formatNumber(degrees, 1)}°`;
/** The angle between x and A x when they do differ, so it never reads as none. */
const fmtTurn = (degrees: number) => (Math.abs(degrees) < 0.05 ? "<0.1°" : fmtAngle(degrees));

function describeProbe({ x, image, stretch, turn, rayleigh, alignment }: Probe): string {
  const start = `x = ${fmtVec(x)} goes to A x = ${fmtVec(image)}`;
  const length = `${fmt2(stretch)} times as long`;
  switch (alignment) {
    case "zero":
      return `${start}, the zero vector: x is an eigenvector with eigenvalue 0.`;
    case "eigen":
      return `${start}, on the same line${rayleigh < 0 ? " but flipped to the opposite side" : ""}: x is an eigenvector with eigenvalue ${fmt2(rayleigh)}.`;
    case "near":
      return `${start}, ${length} and turned by ${fmtTurn(turn!)}: an eigen-direction is close by.`;
    case "turned":
      return `${start}, ${length} and turned by ${fmtTurn(turn!)}, so x is not an eigenvector.`;
  }
}

function describeEigenvalues(e: Eigen): string {
  switch (e.kind) {
    case "complex":
      return `The eigenvalues ${fmt2(e.re)} ± ${fmt2(e.im)}i are complex: A turns every real direction, so there is no eigenvector to find.`;
    case "scalar":
      return `Both eigenvalues are ${fmt2(e.value)} and every direction is an eigenvector.`;
    case "real":
      return e.pairs.length === 1
        ? `The eigenvalue ${fmt2(e.pairs[0]!.value)} is repeated and has a single eigen-direction, so A is defective.`
        : `The eigenvalues are ${fmt2(e.pairs[0]!.value)} and ${fmt2(e.pairs[1]!.value)}, each with its own direction.`;
  }
}

/** A coefficient after the first, with its sign as an operator: "− 5.00". */
const signed = (value: number) => `${value < 0 ? "−" : "+"} ${fmt2(Math.abs(value))}`;

function describePolynomial(m: Matrix, e: Eigen): string {
  const trace = m.a + m.d;
  const det = determinant(m);
  const formula = `p(λ) = λ² ${signed(-trace)}λ ${signed(det)}, from the trace ${fmt2(trace)} and the determinant ${fmt2(det)}.`;
  if (e.kind === "complex") return `${formula} The curve never reaches zero.`;
  if (e.kind === "scalar" || e.pairs.length === 1) {
    return `${formula} The curve touches zero once, at a repeated root.`;
  }
  return `${formula} The curve crosses zero at the two eigenvalues, which add up to the trace and multiply to the determinant.`;
}

/** p(lambda) around its lowest point, with the real roots marked on the zero line. */
function PolynomialPlot({
  matrix,
  eigenvalues,
  summaryId,
}: {
  matrix: Matrix;
  eigenvalues: readonly number[];
  summaryId: string;
}) {
  const titleId = useSvgId();
  const p = (lambda: number) => characteristicPolynomial(matrix, lambda);
  const middle = (matrix.a + matrix.d) / 2;
  const lowest = p(middle);
  // Wide enough that the roots, half a gap of sqrt(-lowest) from the middle, sit well inside.
  const half = Math.max(1.5, 1.6 * Math.sqrt(Math.abs(lowest)));
  const domain: [number, number] = [middle - half, middle + half];
  const sx = linearScale(domain, [0, CURVE.width]);
  const sy = linearScale(
    [Math.min(lowest, 0), p(middle + half)],
    [CURVE.height - 2 * CURVE_PAD, CURVE_PAD],
  );
  const ticks: number[] = [];
  for (let k = Math.ceil(domain[0]); k <= domain[1]; k++) ticks.push(k);
  return (
    <svg
      viewBox={`0 0 ${CURVE.width} ${CURVE.height}`}
      role="img"
      aria-labelledby={titleId}
      aria-describedby={summaryId}
      className="h-auto w-full rounded-md border border-border bg-bg"
    >
      <title id={titleId}>
        The characteristic polynomial of A, whose real roots are eigenvalues
      </title>
      <line
        x1={0}
        x2={CURVE.width}
        y1={round(sy(0))}
        y2={round(sy(0))}
        stroke="var(--border-strong)"
      />
      {ticks.map((k) => (
        <g key={k}>
          <line
            x1={round(sx(k))}
            x2={round(sx(k))}
            y1={round(sy(0)) - 3}
            y2={round(sy(0)) + 3}
            stroke="var(--border-strong)"
          />
          <text
            x={round(sx(k))}
            y={round(sy(0)) + 15}
            textAnchor="middle"
            fontSize={10}
            fill="var(--fg-muted)"
          >
            {formatNumber(k, 0)}
          </text>
        </g>
      ))}
      <path
        d={functionPath(p, domain, 80, sx, sy)}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={2.5}
      />
      {eigenvalues.map((value, index) => (
        <g key={value}>
          <circle cx={round(sx(value))} cy={round(sy(0))} r={5} fill={EIGEN_COLOR} />
          <text
            x={round(sx(value))}
            y={round(sy(0)) - 11}
            // Two labels lean away from each other, so close roots stay readable.
            textAnchor={eigenvalues.length === 1 ? "middle" : index === 0 ? "start" : "end"}
            fontSize={12}
            fill="var(--fg)"
            {...LABEL_HALO}
          >
            λ = {fmt2(value)}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Turn a unit vector until a 2x2 matrix only stretches it, or let power iteration find it. */
export default function EigenDirectionFinder() {
  const [matrix, setMatrix] = useState<Matrix>(DEFAULT_MATRIX);
  const [keepSymmetric, setKeepSymmetric] = useState(false);
  const [degrees, setDegrees] = useState(0);
  // The directions power iteration has passed through, oldest first; empty before the first step.
  const [trail, setTrail] = useState<number[]>([]);
  // Power iteration was asked to go on from an x that A sends to zero.
  const [stuck, setStuck] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("plane");
  const summaryId = useSvgId();

  const e = eigen(matrix);
  const pairs = e.kind === "real" ? e.pairs : [];
  const roots = e.kind === "scalar" ? [e.value] : pairs.map(({ value }) => value);
  const current = probe(matrix, degrees);
  const steps = trail.length;
  const summary =
    `A = ${fmtMatrix(matrix, fmtTyped)}. ` +
    (viewMode === "plane"
      ? (steps > 0 ? `After ${steps} ${steps === 1 ? "step" : "steps"} of power iteration, ` : "") +
        `${describeProbe(current)} ` +
        (stuck
          ? "The zero vector cannot be rescaled to length 1, so power iteration stops here. "
          : "") +
        describeEigenvalues(e)
      : `${describePolynomial(matrix, e)} ${describeEigenvalues(e)}`);
  const { message, announce } = useAnnouncer(summary);

  const pointAt = (next: number) => {
    setDegrees(next);
    setTrail([]);
    setStuck(false);
  };
  const changeMatrix = (next: Matrix) => {
    setMatrix(next);
    setTrail([]);
    setStuck(false);
    announce();
  };
  const editCell = (cell: keyof Matrix, value: number) => {
    const next = { ...matrix, [cell]: value };
    if (keepSymmetric && cell === "b") next.c = value;
    if (keepSymmetric && cell === "c") next.b = value;
    changeMatrix(next);
  };
  const applyOnce = () => {
    const next = iterate(matrix, degrees);
    if (next !== null) {
      setTrail((past) => [...past, degrees]);
      setDegrees(next);
    }
    setStuck(next === null);
    announce();
  };
  const startAgain = () => {
    pointAt(trail[0] ?? degrees);
    announce();
  };

  const turnText = current.turn === null ? "sent to zero" : `turned ${fmtAngle(current.turn)} by A`;
  const shownTrail = trail.slice(-TRAIL_SHOWN);

  return (
    <div className="relative flex flex-col gap-4">
      {viewMode === "plane" ? (
        <Plane
          view={VIEW}
          title="A unit vector x on the unit circle and where the matrix A sends it"
          summaryId={summaryId}
          handles={[{ id: "x", at: current.x, color: X_COLOR }]}
          onDrag={(_id, point) => {
            if (Math.hypot(point.x, point.y) > 0)
              pointAt(Math.round(directionDegrees(point)) % 360);
          }}
          onDragEnd={announce}
        >
          <Shape view={VIEW} points={CIRCLE} color="var(--fg-muted)" dash="4 3" />
          <Shape
            view={VIEW}
            points={CIRCLE.map((p) => apply(matrix, p))}
            color={IMAGE_COLOR}
            fillOpacity={0.08}
          />
          {revealed
            ? pairs.map(({ value, vector }) => (
                <LineThrough key={value} view={VIEW} direction={vector} color={EIGEN_COLOR} />
              ))
            : null}
          {shownTrail.map((past, index) => (
            <Arrow
              key={steps - shownTrail.length + index}
              view={VIEW}
              to={unitVector(past)}
              color={X_COLOR}
              opacity={0.15 + (0.35 * index) / TRAIL_SHOWN}
            />
          ))}
          <Arrow view={VIEW} to={current.image} color={IMAGE_COLOR} />
          <Arrow view={VIEW} to={current.x} color={X_COLOR} />
          {revealed
            ? pairs.map(({ value, vector }) => (
                <PlaneLabel key={value} view={VIEW} at={scale(LABEL_REACH, vector)}>
                  {`λ = ${fmt2(value)}`}
                </PlaneLabel>
              ))
            : null}
          <PlaneLabel view={VIEW} at={current.x}>
            x
          </PlaneLabel>
          <PlaneLabel view={VIEW} at={current.image}>
            A x
          </PlaneLabel>
        </Plane>
      ) : (
        <PolynomialPlot matrix={matrix} eigenvalues={roots} summaryId={summaryId} />
      )}

      <SegmentedControl
        legend="Picture"
        value={viewMode}
        options={VIEW_MODES}
        onChange={(next) => {
          setViewMode(next);
          announce();
        }}
      />

      {viewMode === "plane" ? (
        <>
          <Slider
            label="Direction of x"
            value={degrees}
            min={0}
            max={360}
            step={1}
            onChange={pointAt}
            format={(value) => `${fmtAngle(value)}, ${turnText}`}
          />
          <div role="group" aria-label="Power iteration" className="flex flex-wrap gap-2">
            <Button size="sm" onClick={applyOnce}>
              Replace x by A x, rescaled
            </Button>
            <Button size="sm" variant="secondary" onClick={startAgain}>
              Back to the start
            </Button>
          </div>
          <label className="flex items-center gap-2 text-sm text-fg">
            <input
              type="checkbox"
              checked={revealed}
              onChange={(event) => setRevealed(event.target.checked)}
              className="size-4 accent-accent"
            />
            Show the eigen-directions
          </label>
          {revealed && pairs.length > 0 ? (
            <div
              role="group"
              aria-label="Jump to an eigen-direction"
              className="flex flex-wrap gap-2"
            >
              {pairs.map(({ value, vector }, index) => (
                <Button
                  key={index}
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    pointAt(directionDegrees(vector));
                    announce();
                  }}
                >
                  Point x along λ = {fmt2(value)}
                </Button>
              ))}
            </div>
          ) : null}
        </>
      ) : null}

      <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-col gap-2">
          <MatrixGrid matrix={matrix} onCommit={editCell} />
          <label className="flex items-center gap-2 text-sm text-fg">
            <input
              type="checkbox"
              checked={keepSymmetric}
              onChange={(event) => {
                setKeepSymmetric(event.target.checked);
                if (event.target.checked && !isSymmetric(matrix)) {
                  changeMatrix({ ...matrix, c: matrix.b });
                }
              }}
              className="size-4 accent-accent"
            />
            Keep A symmetric
          </label>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-fg-muted">eigenvalues</dt>
          <dd className="font-mono tabular-nums">
            {e.kind === "complex" ? `${fmt2(e.re)} ± ${fmt2(e.im)}i` : roots.map(fmt2).join(", ")}
          </dd>
          <dt className="text-fg-muted">trace, det</dt>
          <dd className="font-mono tabular-nums">
            {fmt2(matrix.a + matrix.d)}, {fmt2(determinant(matrix))}
          </dd>
          {viewMode === "plane" ? (
            <>
              <dt className="text-fg-muted">‖A x‖</dt>
              <dd className="font-mono tabular-nums">{fmt2(current.stretch)}</dd>
              <dt className="text-fg-muted">x · A x</dt>
              <dd className="font-mono tabular-nums">{formatNumber(current.rayleigh, 4)}</dd>
            </>
          ) : null}
        </dl>
      </div>

      <div role="group" aria-label="Example matrices" className="flex flex-wrap gap-2">
        {PRESETS.map(({ name, matrix: preset }) => (
          <Button
            key={name}
            size="sm"
            variant="secondary"
            onClick={() => {
              if (!isSymmetric(preset)) setKeepSymmetric(false);
              changeMatrix(preset);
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
