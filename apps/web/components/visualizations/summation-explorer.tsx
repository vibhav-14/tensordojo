"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LiveStatus, SegmentedControl, Slider, Summary, useSvgId } from "./controls";
import { formatNumber, linearScale, round } from "./plot";
import { TERMS, TERM_KEYS, closedFormValue, partialSums, type TermKey } from "./summation-math";
import { useAnnouncer } from "./use-announcer";

const WIDTH = 360;
const HEIGHT = 230;
const PAD = { top: 14, right: 12, bottom: 22, left: 44 };
const MAX_LOWER = 10;
const MAX_UPPER = 20;
/** How many terms the written-out sum shows before it switches to "first ... last". */
const MAX_WRITTEN_TERMS = 6;

const TERM_OPTIONS = TERM_KEYS.map((key) => ({ value: key, label: TERMS[key].label }));

/** Whole numbers as they are; fractions to three decimals. A real minus sign either way. */
const fmt = (value: number) => formatNumber(value, Number.isInteger(value) ? 0 : 3);
const fmtBound = (value: number) => String(value);

/** "1 + 4 + 9 = 14", eliding the middle of a long sum. */
function writtenSum(terms: number[], total: number): string {
  const shown =
    terms.length <= MAX_WRITTEN_TERMS
      ? terms.map(fmt)
      : [...terms.slice(0, 3).map(fmt), "⋯", ...terms.slice(-2).map(fmt)];
  return `${shown.join(" + ").replaceAll("+ −", "− ")} = ${fmt(total)}`;
}

/** `added` is a count of terms, or "all" so the chart stays complete while the bounds move. */
type Added = number | "all";

/** Pick a term and bounds, then add the terms one at a time and watch the partial sum grow. */
export default function SummationExplorer() {
  const [termKey, setTermKey] = useState<TermKey>("square");
  const [lower, setLower] = useState(1);
  const [upper, setUpper] = useState(10);
  const [added, setAdded] = useState<Added>(4);
  const clipId = useSvgId();
  const titleId = useSvgId();
  const summaryId = useSvgId();

  const term = TERMS[termKey];
  const steps = partialSums(term, lower, upper);
  const count = added === "all" ? steps.length : Math.min(added, steps.length);
  const shownSteps = steps.slice(0, count);
  const partial = shownSteps.at(-1)?.partial ?? 0;
  const closed = closedFormValue(term, lower, upper);
  const complete = count === steps.length;

  const sumName = `Sum of ${term.label} for i from ${lower} to ${upper}`;
  let summary: string;
  if (steps.length === 0) {
    summary = `${sumName}: the upper bound is below the lower bound, so there are no terms and the sum is the empty sum, 0.`;
  } else {
    const progress =
      count === 0
        ? "No terms added yet; the partial sum is 0."
        : `${count} of ${steps.length} terms added: ${writtenSum(
            shownSteps.map((s) => s.term),
            partial,
          )}.`;
    const formula =
      closed === null
        ? `Closed form: ${term.closedFormText}.`
        : `Closed form ${term.closedFormText} gives ${fmt(closed)} for the whole sum.`;
    summary = `${sumName}. ${progress} ${formula}`;
  }
  const { message, announce } = useAnnouncer(summary);

  // The axis covers every term and partial sum up front, so it holds still while terms arrive.
  const values = [0, ...steps.flatMap((s) => [s.term, s.partial])];
  let yMin = Math.min(...values);
  const dataMax = Math.max(...values);
  let yMax = dataMax;
  if (yMin === yMax) yMax = yMin + 1;
  const margin = (yMax - yMin) * 0.06;
  yMin = yMin < 0 ? yMin - margin : 0;
  yMax += margin;
  const sy = linearScale([yMin, yMax], [HEIGHT - PAD.bottom, PAD.top]);
  const slots = Math.max(steps.length, 1);
  const slotWidth = (WIDTH - PAD.left - PAD.right) / slots;
  const barWidth = Math.min(slotWidth * 0.62, 26);
  const centre = (index: number) => PAD.left + slotWidth * (index + 0.5);
  const zero = sy(0);

  const choose = (next: TermKey) => {
    setTermKey(next);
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
        >{`Bar chart of the terms of the sum of ${term.label} with the running partial sum`}</title>
        <defs>
          <clipPath id={clipId}>
            <rect
              x={PAD.left}
              y={PAD.top}
              width={WIDTH - PAD.left - PAD.right}
              height={HEIGHT - PAD.top - PAD.bottom}
            />
          </clipPath>
        </defs>
        <line
          x1={PAD.left}
          x2={WIDTH - PAD.right}
          y1={zero}
          y2={zero}
          stroke="var(--border-strong)"
        />
        <text
          x={PAD.left - 6}
          y={round(zero) + 4}
          textAnchor="end"
          fontSize={10}
          fill="var(--fg-muted)"
        >
          0
        </text>
        {dataMax > 0 ? (
          <text
            x={PAD.left - 6}
            y={round(sy(dataMax)) + 4}
            textAnchor="end"
            fontSize={10}
            fill="var(--fg-muted)"
          >
            {fmt(dataMax)}
          </text>
        ) : null}

        <g clipPath={`url(#${clipId})`}>
          {closed !== null && steps.length > 0 ? (
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={round(sy(closed))}
              y2={round(sy(closed))}
              stroke="var(--verdict-accepted)"
              strokeDasharray="5 4"
              strokeWidth={1.5}
            />
          ) : null}
          {steps.map((s, index) => {
            const top = Math.min(sy(s.term), zero);
            const height = Math.max(Math.abs(sy(s.term) - zero), 1);
            const isAdded = index < count;
            return (
              <rect
                key={s.i}
                x={round(centre(index) - barWidth / 2)}
                y={round(top)}
                width={round(barWidth)}
                height={round(height)}
                rx={2}
                fill={isAdded ? "var(--accent)" : "none"}
                stroke={isAdded ? "none" : "var(--border-strong)"}
                strokeDasharray={isAdded ? undefined : "3 3"}
              />
            );
          })}
          {shownSteps.length > 0 ? (
            <polyline
              points={shownSteps
                .map((s, index) => `${round(centre(index))},${round(sy(s.partial))}`)
                .join(" ")}
              fill="none"
              stroke="var(--fg)"
              strokeWidth={1.75}
              strokeLinejoin="round"
            />
          ) : null}
          {shownSteps.map((s, index) => (
            <circle
              key={s.i}
              cx={round(centre(index))}
              cy={round(sy(s.partial))}
              r={index === count - 1 ? 4.5 : 2.5}
              fill="var(--fg)"
            />
          ))}
        </g>
        {steps.map((s, index) =>
          steps.length <= 10 || index % 2 === 0 ? (
            <text
              key={s.i}
              x={round(centre(index))}
              y={HEIGHT - 7}
              textAnchor="middle"
              fontSize={10}
              fill="var(--fg-muted)"
            >
              {s.i}
            </text>
          ) : null,
        )}
      </svg>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted" aria-label="Chart key">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 rounded-sm bg-accent" /> term added
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 rounded-full bg-fg" /> partial sum
        </li>
        {closed !== null ? (
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="inline-block h-0 w-4 border-t-2 border-dashed border-accepted"
            />{" "}
            closed form
          </li>
        ) : null}
      </ul>

      <p className="font-mono text-sm break-words text-fg">
        partial sum = {fmt(partial)}
        {closed !== null ? <> · closed form = {fmt(closed)}</> : null}
      </p>

      <SegmentedControl legend="Term" value={termKey} options={TERM_OPTIONS} onChange={choose} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Slider
          label="Lower bound a"
          value={lower}
          min={1}
          max={MAX_LOWER}
          step={1}
          onChange={setLower}
          format={fmtBound}
        />
        <Slider
          label="Upper bound b"
          value={upper}
          min={1}
          max={MAX_UPPER}
          step={1}
          onChange={setUpper}
          format={fmtBound}
        />
      </div>

      <div role="group" aria-label="Sum controls" className="flex flex-wrap items-center gap-2">
        {/* aria-disabled, not disabled, so the focused button never leaves the tab order. */}
        <Button
          size="sm"
          variant="secondary"
          aria-disabled={complete || undefined}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          onClick={() => {
            if (complete) return;
            setAdded(count + 1 === steps.length ? "all" : count + 1);
            announce();
          }}
        >
          Add next term
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setAdded("all");
            announce();
          }}
        >
          Add all
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setAdded(0);
            announce();
          }}
        >
          Clear
        </Button>
        <span className="ml-auto font-mono text-xs text-fg-muted tabular-nums">
          {count} / {steps.length} terms
        </span>
      </div>

      <Summary id={summaryId}>{summary}</Summary>
      <LiveStatus message={message} />
    </div>
  );
}
