"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LiveStatus, SegmentedControl, Slider, Summary, useSvgId } from "./controls";
import { apply, determinant, type Matrix, type Vec } from "./matrix-math";
import { MatrixGrid } from "./number-grid";
import {
  Arrow,
  Plane,
  PlaneLabel,
  Shape,
  fmt2,
  fmtMatrix,
  fmtTyped,
  fmtVec,
  type PlaneView,
} from "./plane";
import { formatNumber, round } from "./plot";
import {
  conditionNumber,
  energyKept,
  factorSize,
  stages,
  sumTerms,
  svd2,
  svdTerms,
  truncate,
  type Svd2,
} from "./svd-stretch-math";
import { useAnnouncer } from "./use-announcer";

const VIEW: PlaneView = { width: 360, height: 304, unit: 38 };
const FIRST_COLOR = "var(--accent)";
const SECOND_COLOR = "var(--verdict-error)";
const SHAPE_COLOR = "var(--verdict-accepted)";
const CIRCLE: Vec[] = Array.from({ length: 72 }, (_, i) => {
  const t = (i / 72) * 2 * Math.PI;
  return { x: Math.cos(t), y: Math.sin(t) };
});

type Activity = "matrix" | "picture";
const ACTIVITIES: readonly { value: Activity; label: string }[] = [
  { value: "matrix", label: "Turn, stretch, turn" },
  { value: "picture", label: "Compress a picture" },
];

type Stage = "0" | "1" | "2" | "3";
const STAGES: readonly { value: Stage; label: string }[] = [
  { value: "0", label: "Unit circle" },
  { value: "1", label: "1. Vᵀ turns" },
  { value: "2", label: "2. Σ stretches" },
  { value: "3", label: "3. U turns" },
];
const LAST_STAGE = 3;
/** The names of the two marked arrows at each stage. */
const ARROW_NAMES = [
  ["v₁", "v₂"],
  ["Vᵀv₁", "Vᵀv₂"],
  ["σ₁", "σ₂"],
  ["σ₁u₁", "σ₂u₂"],
] as const;

type RankChoice = "2" | "1";
const RANKS: readonly { value: RankChoice; label: string }[] = [
  { value: "2", label: "Both singular values" },
  { value: "1", label: "Only σ₁ (rank 1)" },
];

const DEFAULT_MATRIX: Matrix = { a: 2.5, b: 0, c: 1.5, d: 2 };
const PRESETS: { name: string; matrix: Matrix }[] = [
  { name: "Example", matrix: DEFAULT_MATRIX },
  { name: "Symmetric", matrix: { a: 2.5, b: 1, c: 1, d: 1 } },
  { name: "Shear", matrix: { a: 1, b: 1, c: 0, d: 1 } },
  { name: "Rotation", matrix: { a: 0, b: -1, c: 1, d: 0 } },
  { name: "Reflection", matrix: { a: 0, b: 1, c: 1, d: 0 } },
  { name: "Nearly flat", matrix: { a: 1, b: 2, c: 1, d: 2.1 } },
  { name: "Flat", matrix: { a: 1, b: 2, c: 0.5, d: 1 } },
];

// A winking face, one digit a pixel: 0 is empty and 9 is full ink.
const PICTURE = [
  "0000044444400000",
  "0004477777744000",
  "0047777777777400",
  "0477777777777740",
  "0477117777777740",
  "4777117771111774",
  "4777117777777774",
  "4777777777777774",
  "4777777777777774",
  "4717777777777174",
  "4711777777771174",
  "0471177777711740",
  "0477111111117740",
  "0047711111177400",
  "0004477777744000",
  "0000044444400000",
].map((row) => Array.from(row, (digit) => Number(digit) / 9));
const PICTURE_SIZE = PICTURE.length;
const PICTURE_TERMS = svdTerms(PICTURE);
const PICTURE_NUMBERS = PICTURE_SIZE * PICTURE_SIZE;

/** Two singular values closer than this count as equal, and a length below it as zero. */
const EPSILON = 1e-9;

const fmtPercent = (share: number) => `${formatNumber(share * 100, 1)}%`;

/** "by 26.6° clockwise", or that nothing turns. */
function describeTurn(degrees: number): string {
  if (Math.abs(degrees) < 0.05) return "leaves the plane as it is";
  const way = degrees > 0 ? "anticlockwise" : "clockwise";
  return `turns the plane by ${formatNumber(Math.abs(degrees), 1)}° ${way}`;
}

function describeStage(stage: number, { u, sigma, vt, ...svd }: Svd2): string {
  const [first, second] = sigma;
  switch (stage) {
    case 0:
      return `The unit circle, with the input directions v₁ = ${fmtVec({ x: vt.a, y: vt.b })} and v₂ = ${fmtVec({ x: vt.c, y: vt.d })} marked.`;
    case 1:
      return `Step 1: Vᵀ ${describeTurn(svd.vtDegrees)}. v₁ and v₂ now lie along the axes and the circle is still a circle.`;
    case 2:
      return `Step 2: Σ stretches the horizontal axis by σ₁ = ${fmt2(first)} and the vertical axis by σ₂ = ${fmt2(second)}. ${describeShape(sigma)}`;
    default:
      return `Step 3: U ${svd.flips ? "flips the plane over the horizontal axis and then " : ""}${describeTurn(svd.uDegrees)}. The axes of the shape end along u₁ = ${fmtVec({ x: u.a, y: u.c })} and u₂ = ${fmtVec({ x: u.b, y: u.d })}.`;
  }
}

function describeShape([first, second]: [number, number]): string {
  if (first === 0) return "The circle collapses to a point.";
  if (second === 0) return "The circle is squashed flat onto a line segment.";
  if (first - second < EPSILON) return "It stays a circle.";
  return "The circle becomes an ellipse.";
}

/** What keeping only sigma_1 gives, and whether anything else would be as close. */
function describeRankOne(a1: Matrix, [first, second]: [number, number]): string {
  if (second === 0) return "A has rank below 2 already, so dropping σ₂ = 0 changes nothing.";
  const distance = `${fmtMatrix(a1)}, at a Frobenius distance of σ₂ = ${fmt2(second)} from A`;
  return first - second < EPSILON
    ? `Dropping σ₂ gives a closest rank-1 matrix, ${distance}. It is not the only one: σ₁ = σ₂, so others are just as close.`
    : `Dropping σ₂ gives the closest rank-1 matrix, ${distance}.`;
}

function describeMatrix(matrix: Matrix, stage: number, rank: 1 | 2): string {
  const full = svd2(matrix);
  const shown = truncate(full, rank);
  const [first, second] = full.sigma;
  const kappa = conditionNumber(full.sigma);
  const sensitivity =
    kappa === null
      ? "The zero matrix has no condition number."
      : `The condition number σ₁/σ₂ is ${kappa === Infinity ? "infinite, because A is singular" : fmt2(kappa)}.`;
  const approximation =
    rank === 1 ? ` ${describeRankOne(stages(shown)[LAST_STAGE], full.sigma)}` : "";
  return `A = ${fmtMatrix(matrix, fmtTyped)} has singular values ${fmt2(first)} and ${fmt2(second)}. ${describeStage(stage, shown)}${approximation} ${sensitivity}`;
}

function describePicture(rank: number): string {
  const stored = factorSize(rank, PICTURE_SIZE, PICTURE_SIZE);
  const terms = PICTURE_TERMS.length;
  return (
    `Rank ${rank} keeps ${rank} of the picture's ${terms} non-zero singular values and ${fmtPercent(energyKept(PICTURE_TERMS, rank))} of its energy. ` +
    (rank === terms ? "The picture is rebuilt exactly. " : "") +
    `The factors hold ${stored} numbers against ${PICTURE_NUMBERS} pixels, ` +
    (stored < PICTURE_NUMBERS
      ? "so storing them is cheaper."
      : "so storing them no longer pays off.")
  );
}

/** One factor of the decomposition, printed as a small matrix. */
function Factor({ name, matrix }: { name: string; matrix: Matrix }) {
  return (
    <div>
      <dt className="text-xs text-fg-muted">{name}</dt>
      <dd className="mt-1 grid grid-cols-2 gap-x-3 rounded-sm border-x-2 border-fg-muted px-2 text-right font-mono text-xs text-fg tabular-nums">
        <span>{fmt2(matrix.a)}</span>
        <span>{fmt2(matrix.b)}</span>
        <span>{fmt2(matrix.c)}</span>
        <span>{fmt2(matrix.d)}</span>
      </dd>
    </div>
  );
}

function Pixels({
  rows,
  label,
  summaryId,
}: {
  rows: number[][];
  label: string;
  summaryId?: string;
}) {
  const titleId = useSvgId();
  return (
    <figure className="min-w-0">
      <svg
        viewBox={`0 0 ${PICTURE_SIZE} ${PICTURE_SIZE}`}
        role="img"
        aria-labelledby={titleId}
        aria-describedby={summaryId}
        shapeRendering="crispEdges"
        className="h-auto w-full rounded-md border border-border bg-bg"
      >
        <title id={titleId}>{label}</title>
        {rows.flatMap((row, y) =>
          row.map((ink, x) => (
            <rect
              key={`${x},${y}`}
              x={x}
              y={y}
              width={1}
              height={1}
              fill="var(--fg)"
              // An approximation can overshoot the range a pixel can show.
              fillOpacity={round(Math.max(0, Math.min(1, ink)))}
            />
          )),
        )}
      </svg>
      <figcaption aria-hidden className="mt-1 text-center text-xs text-fg-muted">
        {label}
      </figcaption>
    </figure>
  );
}

/** The singular values as bars, the kept ones filled. */
function SingularValueBars({ rank }: { rank: number }) {
  const largest = PICTURE_TERMS[0]!.sigma;
  return (
    <div>
      <p className="mb-1 text-xs text-fg-muted">Singular values, kept ones filled</p>
      <div aria-hidden className="flex h-20 items-end gap-1 border-b border-border-strong">
        {PICTURE_TERMS.map(({ sigma }, index) => (
          <span
            key={index}
            className={`min-h-0.5 flex-1 rounded-t-sm border ${index < rank ? "border-accent bg-accent" : "border-dashed border-border-strong"}`}
            style={{ height: `${(sigma / largest) * 100}%` }}
          />
        ))}
      </div>
    </div>
  );
}

/** A 2x2 matrix taken apart into turn, stretch, turn, and a picture rebuilt from few terms. */
export default function SvdStretch() {
  const [activity, setActivity] = useState<Activity>("matrix");
  const [matrix, setMatrix] = useState<Matrix>(DEFAULT_MATRIX);
  const [stage, setStage] = useState<Stage>("0");
  const [rankChoice, setRankChoice] = useState<RankChoice>("2");
  const [pictureRank, setPictureRank] = useState(1);
  const summaryId = useSvgId();

  const rank = rankChoice === "1" ? 1 : 2;
  const step = Number(stage);
  const full = svd2(matrix);
  const shown = truncate(full, rank);
  const soFar = stages(shown)[step]!;
  // The two input directions, carried along by the steps taken so far.
  const arrows = [
    apply(soFar, { x: shown.vt.a, y: shown.vt.b }),
    apply(soFar, { x: shown.vt.c, y: shown.vt.d }),
  ] as const;
  const kappa = conditionNumber(full.sigma);
  const summary =
    activity === "matrix" ? describeMatrix(matrix, step, rank) : describePicture(pictureRank);
  const { message, announce } = useAnnouncer(summary);

  const changeMatrix = (next: Matrix) => {
    setMatrix(next);
    announce();
  };
  const goTo = (next: Stage) => {
    setStage(next);
    announce();
  };

  return (
    <div className="relative flex flex-col gap-4">
      <SegmentedControl
        legend="Activity"
        value={activity}
        options={ACTIVITIES}
        onChange={(next) => {
          setActivity(next);
          announce();
        }}
      />

      {activity === "matrix" ? (
        <>
          <Plane
            view={VIEW}
            title="The unit circle taken through the steps of the singular value decomposition"
            summaryId={summaryId}
          >
            <Shape view={VIEW} points={CIRCLE} color="var(--fg-muted)" dash="4 3" />
            <Shape
              view={VIEW}
              points={CIRCLE.map((p) => apply(soFar, p))}
              color={SHAPE_COLOR}
              fillOpacity={0.15}
            />
            <Arrow view={VIEW} to={arrows[0]} color={FIRST_COLOR} />
            <Arrow view={VIEW} to={arrows[1]} color={SECOND_COLOR} />
            {arrows.map((at, index) =>
              Math.hypot(at.x, at.y) > EPSILON ? (
                <PlaneLabel key={index} view={VIEW} at={at}>
                  {ARROW_NAMES[step]![index]!}
                </PlaneLabel>
              ) : null,
            )}
          </Plane>

          <SegmentedControl legend="Step" value={stage} options={STAGES} onChange={goTo} />
          <div>
            <Button
              size="sm"
              onClick={() => goTo(String(step === LAST_STAGE ? 0 : step + 1) as Stage)}
            >
              {step === LAST_STAGE ? "Back to the unit circle" : "Next step"}
            </Button>
          </div>
          <SegmentedControl
            legend="Keep"
            value={rankChoice}
            options={RANKS}
            onChange={(next) => {
              setRankChoice(next);
              announce();
            }}
          />

          <dl className="flex flex-wrap gap-x-4 gap-y-3">
            <Factor name="U" matrix={shown.u} />
            <Factor name="Σ" matrix={{ a: shown.sigma[0], b: 0, c: 0, d: shown.sigma[1] }} />
            <Factor name="Vᵀ" matrix={shown.vt} />
            {rank === 1 ? <Factor name="A₁ = U Σ Vᵀ" matrix={stages(shown)[LAST_STAGE]} /> : null}
          </dl>

          <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
            <MatrixGrid
              matrix={matrix}
              onCommit={(cell, value) => changeMatrix({ ...matrix, [cell]: value })}
            />
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-fg-muted">σ₁, σ₂</dt>
              <dd className="font-mono tabular-nums">{full.sigma.map(fmt2).join(", ")}</dd>
              <dt className="text-fg-muted">|det A| = σ₁σ₂</dt>
              <dd className="font-mono tabular-nums">{fmt2(Math.abs(determinant(matrix)))}</dd>
              <dt className="text-fg-muted">condition number</dt>
              <dd className="font-mono tabular-nums">
                {kappa === null ? "undefined" : kappa === Infinity ? "infinite" : fmt2(kappa)}
              </dd>
            </dl>
          </div>

          <div role="group" aria-label="Example matrices" className="flex flex-wrap gap-2">
            {PRESETS.map(({ name, matrix: preset }) => (
              <Button key={name} size="sm" variant="secondary" onClick={() => changeMatrix(preset)}>
                {name}
              </Button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="grid max-w-md grid-cols-2 gap-3">
            <Pixels rows={PICTURE} label="Original picture" />
            <Pixels
              rows={sumTerms(PICTURE_TERMS.slice(0, pictureRank), PICTURE_SIZE, PICTURE_SIZE)}
              label={`Rank ${pictureRank} approximation`}
              summaryId={summaryId}
            />
          </div>
          <Slider
            label="Rank k"
            value={pictureRank}
            min={1}
            max={PICTURE_TERMS.length}
            step={1}
            onChange={setPictureRank}
            format={(k) => `${k}: ${fmtPercent(energyKept(PICTURE_TERMS, k))} of the energy`}
          />
          <SingularValueBars rank={pictureRank} />
        </>
      )}

      <Summary id={summaryId}>{summary}</Summary>
      <LiveStatus message={message} />
    </div>
  );
}
