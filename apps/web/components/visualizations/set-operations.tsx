"use client";

import { useId, useState, type ReactNode } from "react";
import { fieldClasses } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { LiveStatus, SegmentedControl, Summary, useSvgId } from "./controls";
import {
  SET_RULES,
  UNIVERSE,
  allRegions,
  evaluate,
  formatSet,
  inResult,
  notation,
  regionOf,
  setsShown,
  type Expression,
  type Operation,
  type SetName,
} from "./set-operations-math";
import { useAnnouncer } from "./use-announcer";

const WIDTH = 360;
const HEIGHT = 240;
const PAD = 8;
const ELEMENT_SPACING = 22;

interface Circle {
  cx: number;
  cy: number;
  r: number;
  /** Where the set's letter sits, just outside the circle. */
  label: { x: number; y: number };
}

const CIRCLES: Record<2 | 3, Record<string, Circle>> = {
  2: {
    A: { cx: 140, cy: 122, r: 72, label: { x: 82, y: 50 } },
    B: { cx: 220, cy: 122, r: 72, label: { x: 278, y: 50 } },
  },
  3: {
    A: { cx: 148, cy: 94, r: 64, label: { x: 82, y: 36 } },
    B: { cx: 212, cy: 94, r: 64, label: { x: 278, y: 36 } },
    C: { cx: 180, cy: 152, r: 64, label: { x: 262, y: 214 } },
  },
};

/** Where each region's elements are laid out, keyed by the sets the region lies inside. */
const ANCHORS: Record<2 | 3, Record<string, { x: number; y: number }>> = {
  2: { A: { x: 104, y: 122 }, B: { x: 256, y: 122 }, AB: { x: 180, y: 122 } },
  3: {
    A: { x: 120, y: 76 },
    B: { x: 240, y: 76 },
    C: { x: 180, y: 190 },
    AB: { x: 180, y: 66 },
    AC: { x: 148, y: 140 },
    BC: { x: 212, y: 140 },
    ABC: { x: 180, y: 114 },
  },
};

/** Spots in the universe's corners for the elements outside every circle. */
const OUTSIDE_SLOTS = [
  { x: 28, y: 30 },
  { x: 332, y: 30 },
  { x: 28, y: 214 },
  { x: 332, y: 214 },
  { x: 28, y: 122 },
  { x: 332, y: 122 },
];

const OPERATION_OPTIONS = [
  { value: "union", label: "Union ∪" },
  { value: "intersection", label: "Intersection ∩" },
  { value: "difference", label: "Difference ∖" },
  { value: "complement", label: "Complement ᶜ" },
] as const;

const COUNT_OPTIONS = [
  { value: "2", label: "Two sets" },
  { value: "3", label: "Three sets" },
] as const;

const REGION_WORDS: Record<Operation, string> = {
  union: "everything inside at least one circle",
  intersection: "only the part where every circle overlaps",
  difference: "the part of the focus set outside the others",
  complement: "everything in U outside the focus set",
};

/** Positions for n elements in a small grid centred on (x, y). */
function gridAround({ x, y }: { x: number; y: number }, n: number) {
  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    return {
      x: x + (i - row * cols - (inRow - 1) / 2) * ELEMENT_SPACING,
      y: y + (row - (rows - 1) / 2) * ELEMENT_SPACING,
    };
  });
}

/** Where every element of U is drawn, for the sets shown. */
function elementPositions(count: 2 | 3, shown: SetName[]) {
  const byRegion = new Map<string, number[]>();
  for (const x of UNIVERSE) {
    const key = regionOf(x, shown).join("");
    byRegion.set(key, [...(byRegion.get(key) ?? []), x]);
  }
  const positions = new Map<number, { x: number; y: number }>();
  for (const [key, elements] of byRegion) {
    const spots = key === "" ? OUTSIDE_SLOTS : gridAround(ANCHORS[count][key]!, elements.length);
    elements.forEach((x, i) => positions.set(x, spots[i]!));
  }
  return positions;
}

const and = (names: readonly string[]) =>
  names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

function describeExpression(expression: Expression): string {
  const { shown, operation } = expression;
  const sets = shown.map((name) => `${name} is the ${SET_RULES[name].rule}`).join(", ");
  const result = evaluate(expression);
  return (
    `U is the whole numbers 1 to 12; ${sets}. ${notation(expression)} is ${REGION_WORDS[operation]}: ` +
    `${result.length} element${result.length === 1 ? "" : "s"}, ${formatSet(result)}.`
  );
}

function describeMembership(x: number, expression: Expression): string {
  const region = regionOf(x, expression.shown);
  const where =
    region.length === 0
      ? `${x} is in none of ${and(expression.shown)}`
      : `${x} is in ${and(region)}` +
        (region.length < expression.shown.length
          ? ` but not ${and(expression.shown.filter((n) => !region.includes(n)))}`
          : "");
  const verdict = inResult(region, expression) ? "is in" : "is not in";
  return `${where}, so it ${verdict} ${notation(expression)}.`;
}

/** The shaded part of the diagram: nested clips keep the inside of each circle, a mask cuts out the rest. */
function RegionShape({
  region,
  shown,
  idPrefix,
}: {
  region: SetName[];
  shown: SetName[];
  idPrefix: string;
}) {
  let shape: ReactNode = (
    <rect
      x={PAD}
      y={PAD}
      width={WIDTH - 2 * PAD}
      height={HEIGHT - 2 * PAD}
      fill="var(--accent)"
      fillOpacity={0.24}
      mask={
        region.length < shown.length
          ? `url(#${idPrefix}-mask-${region.join("") || "none"})`
          : undefined
      }
    />
  );
  for (const name of region) {
    shape = <g clipPath={`url(#${idPrefix}-clip-${name})`}>{shape}</g>;
  }
  return shape;
}

/** Venn diagram of two or three sets over U = {1, ..., 12}, with the four basic operations. */
export default function SetOperations() {
  const [count, setCount] = useState<2 | 3>(2);
  const [operation, setOperation] = useState<Operation>("union");
  const [focus, setFocus] = useState<SetName>("A");
  const [checked, setChecked] = useState(6);
  const idPrefix = useSvgId();
  const titleId = useSvgId();
  const summaryId = useSvgId();
  const selectId = useId();

  const shown = setsShown(count);
  const expression: Expression = { operation, shown, focus };
  const result = evaluate(expression);
  const resultSet = new Set(result);
  const summary = describeExpression(expression);
  const membership = describeMembership(checked, expression);
  const { message, announce } = useAnnouncer(`${summary} ${membership}`);
  const circles = CIRCLES[count];
  const positions = elementPositions(count, shown);
  const usesFocus = operation === "difference" || operation === "complement";

  const changeCount = (next: string) => {
    const nextCount = next === "3" ? 3 : 2;
    setCount(nextCount);
    if (!setsShown(nextCount).includes(focus)) setFocus("A");
    announce();
  };

  return (
    <div className="relative flex flex-col gap-4">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby={titleId}
        aria-describedby={summaryId}
        className="h-auto w-full rounded-md border border-border bg-bg"
      >
        <title
          id={titleId}
        >{`Venn diagram of ${and(shown)} with ${notation(expression)} shaded`}</title>
        <defs>
          {shown.map((name) => (
            <clipPath key={name} id={`${idPrefix}-clip-${name}`}>
              <circle cx={circles[name]!.cx} cy={circles[name]!.cy} r={circles[name]!.r} />
            </clipPath>
          ))}
          {allRegions(shown).map((region) => (
            <mask key={region.join("")} id={`${idPrefix}-mask-${region.join("") || "none"}`}>
              <rect x={0} y={0} width={WIDTH} height={HEIGHT} fill="white" />
              {shown
                .filter((name) => !region.includes(name))
                .map((name) => (
                  <circle
                    key={name}
                    cx={circles[name]!.cx}
                    cy={circles[name]!.cy}
                    r={circles[name]!.r}
                    fill="black"
                  />
                ))}
            </mask>
          ))}
        </defs>

        <rect
          x={PAD}
          y={PAD}
          width={WIDTH - 2 * PAD}
          height={HEIGHT - 2 * PAD}
          rx={6}
          fill="none"
          stroke="var(--border-strong)"
        />
        {/* Top centre: the corners hold the elements outside every set. */}
        <text
          x={WIDTH / 2}
          y={PAD + 15}
          textAnchor="middle"
          fontSize={12}
          fontWeight={600}
          fill="var(--fg-muted)"
        >
          U
        </text>

        {allRegions(shown)
          .filter((region) => inResult(region, expression))
          .map((region) => (
            <RegionShape
              key={region.join("") || "none"}
              region={region}
              shown={shown}
              idPrefix={idPrefix}
            />
          ))}

        {shown.map((name) => {
          const c = circles[name]!;
          const highlighted = usesFocus && name === focus;
          return (
            <g key={name}>
              <circle
                cx={c.cx}
                cy={c.cy}
                r={c.r}
                fill="none"
                stroke={highlighted ? "var(--accent)" : "var(--fg-muted)"}
                strokeWidth={highlighted ? 2.5 : 1.5}
              />
              <text
                x={c.label.x}
                y={c.label.y}
                textAnchor="middle"
                fontSize={14}
                fontWeight={600}
                fill="var(--fg)"
              >
                {name}
              </text>
            </g>
          );
        })}

        {UNIVERSE.map((x) => {
          const p = positions.get(x)!;
          const inside = resultSet.has(x);
          return (
            <g key={x}>
              {x === checked ? (
                <circle
                  cx={p.x}
                  cy={p.y - 4}
                  r={10}
                  fill="none"
                  stroke="var(--fg)"
                  strokeWidth={1.5}
                />
              ) : null}
              <text
                x={p.x}
                y={p.y}
                textAnchor="middle"
                fontSize={12}
                fontWeight={inside ? 700 : 400}
                fill={inside ? "var(--fg)" : "var(--fg-muted)"}
                className="font-mono"
              >
                {x}
              </text>
            </g>
          );
        })}
      </svg>

      <p className="font-mono text-sm break-words text-fg">
        {notation(expression)} = {formatSet(result)}
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <SegmentedControl
          legend="Sets shown"
          value={String(count) as "2" | "3"}
          options={COUNT_OPTIONS}
          onChange={changeCount}
        />
        <SegmentedControl
          legend="Operation"
          value={operation}
          options={OPERATION_OPTIONS}
          onChange={(next) => {
            setOperation(next);
            announce();
          }}
        />
        {usesFocus ? (
          <SegmentedControl
            legend={operation === "difference" ? "Start from" : "Complement of"}
            value={focus}
            options={shown.map((name) => ({ value: name, label: name }))}
            onChange={(next) => {
              setFocus(next);
              announce();
            }}
          />
        ) : null}
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor={selectId} className="text-sm font-medium text-fg">
            Check an element
          </label>
          <select
            id={selectId}
            value={checked}
            onChange={(event) => {
              setChecked(Number(event.target.value));
              announce();
            }}
            className={cn(fieldClasses, "w-28 cursor-pointer")}
          >
            {UNIVERSE.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
          <p className="text-sm text-fg">{membership}</p>
        </div>
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
        {shown.map((name) => (
          <li key={name}>
            <span className="font-semibold text-fg">{name}</span>: {SET_RULES[name].rule}
          </li>
        ))}
      </ul>

      <Summary id={summaryId}>{summary}</Summary>
      <LiveStatus message={message} />
    </div>
  );
}
