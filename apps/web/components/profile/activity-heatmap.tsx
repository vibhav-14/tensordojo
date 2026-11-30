"use client";

import type { ActivityDayDto } from "@tensordojo/shared";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { activityLabel, pluralize } from "./format";
import {
  buildHeatmap,
  DAYS_PER_WEEK,
  isNavigationKey,
  moveFocus,
  todayPosition,
  WEEKS,
  type Level,
  type Position,
} from "./heatmap";

const CELL = 11;
const GAP = 3;
const STEP = CELL + GAP;
const LEFT_GUTTER = 30;
const TOP_GUTTER = 16;
const WIDTH = LEFT_GUTTER + WEEKS * STEP;
const HEIGHT = TOP_GUTTER + DAYS_PER_WEEK * STEP;
const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
// Every other weekday is labelled, as the rows are too tight for all seven.
const LABELLED_WEEKDAYS = [1, 3, 5];

// Level 0 is the empty surface; levels 1 to 4 mix in more of the accent, so the scale follows
// the theme's tokens in light and dark mode.
const LEVEL_FILL: Record<Level, string> = {
  0: "var(--surface-2)",
  1: "color-mix(in oklch, var(--accent) 30%, var(--surface-2))",
  2: "color-mix(in oklch, var(--accent) 55%, var(--surface-2))",
  3: "color-mix(in oklch, var(--accent) 78%, var(--surface-2))",
  4: "var(--accent)",
};
const LEVELS: Level[] = [0, 1, 2, 3, 4];

const sameCell = (a: Position, b: Position) => a.week === b.week && a.weekday === b.weekday;

/**
 * A year of submissions as a 53 x 7 grid, one cell per UTC day. The grid is an ARIA grid with
 * a single tab stop: arrow keys move a week or a day, Home and End jump along the row, and
 * each cell's label reads out its counts and date. `today` (YYYY-MM-DD, UTC) comes from the
 * server so the grid renders the same on both sides.
 */
export function ActivityHeatmap({
  activity,
  today,
}: {
  activity: ActivityDayDto[];
  today: string;
}) {
  const model = useMemo(() => buildHeatmap(activity, today), [activity, today]);
  const [active, setActive] = useState<Position>(() => todayPosition(model));
  // The day the caption describes: the hovered cell, else the focused one, else none.
  const [hovered, setHovered] = useState<Position | null>(null);
  const [focusInside, setFocusInside] = useState(false);
  const cellRefs = useRef(new Map<string, SVGRectElement>());
  const scrollRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  // Narrow screens scroll the grid; start at the recent end, where today is.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  useEffect(() => {
    if (!moved.current) return;
    cellRefs.current.get(`${active.week}:${active.weekday}`)?.focus();
  }, [active]);

  const summary = `${pluralize(model.totalSubmissions, "submission")} in the last year`;
  const described = hovered ?? (focusInside ? active : null);
  const describedCell = described ? model.weeks[described.week]?.[described.weekday] : null;
  const caption = describedCell
    ? activityLabel(describedCell.date, describedCell.submissions, describedCell.accepted)
    : summary;

  function onKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    const { key } = event;
    if (!isNavigationKey(key)) return;
    event.preventDefault();
    moved.current = true;
    setActive((from) => moveFocus(model, from, key));
  }

  return (
    <div className="flex flex-col gap-3">
      <div ref={scrollRef} className="overflow-x-auto p-1">
        <svg
          role="grid"
          aria-label={`Submission activity, ${summary}`}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          width={WIDTH}
          height={HEIGHT}
          className="mx-auto block"
          onKeyDown={onKeyDown}
          onFocus={() => setFocusInside(true)}
          onBlur={() => setFocusInside(false)}
          onMouseLeave={() => setHovered(null)}
        >
          <g aria-hidden="true" className="fill-fg-subtle text-[10px]">
            {model.months.map((m) => (
              <text key={m.week} x={LEFT_GUTTER + m.week * STEP} y={10}>
                {m.label}
              </text>
            ))}
            {LABELLED_WEEKDAYS.map((weekday) => (
              <text key={weekday} x={0} y={TOP_GUTTER + weekday * STEP + CELL - 2}>
                {WEEKDAY_NAMES[weekday]!.slice(0, 3)}
              </text>
            ))}
          </g>
          {WEEKDAY_NAMES.map((name, weekday) => (
            <g key={name} role="row" aria-label={name}>
              {model.weeks.map((column, week) => {
                const cell = column[weekday];
                if (!cell) return null;
                const position = { week, weekday };
                return (
                  <rect
                    key={cell.date}
                    ref={(el) => {
                      if (el) cellRefs.current.set(`${week}:${weekday}`, el);
                      else cellRefs.current.delete(`${week}:${weekday}`);
                    }}
                    role="gridcell"
                    aria-label={activityLabel(cell.date, cell.submissions, cell.accepted)}
                    data-date={cell.date}
                    tabIndex={sameCell(position, active) ? 0 : -1}
                    onClick={() => setActive(position)}
                    onMouseEnter={() => setHovered(position)}
                    x={LEFT_GUTTER + week * STEP}
                    y={TOP_GUTTER + weekday * STEP}
                    width={CELL}
                    height={CELL}
                    rx={2}
                    style={{ fill: LEVEL_FILL[cell.level] }}
                    className="stroke-border outline-none focus-visible:stroke-ring focus-visible:[stroke-width:2.5]"
                    strokeWidth={cell.level === 0 ? 1 : 0}
                  />
                );
              })}
            </g>
          ))}
        </svg>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-fg-subtle">
        {/* Screen readers hear each cell's label; this repeats it for sighted users. */}
        <p data-testid="heatmap-caption" aria-hidden="true" className="text-sm text-fg-muted">
          {caption}
        </p>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          <svg aria-hidden="true" width={LEVELS.length * STEP} height={CELL}>
            {LEVELS.map((level) => (
              <rect
                key={level}
                x={level * STEP}
                width={CELL}
                height={CELL}
                rx={2}
                style={{ fill: LEVEL_FILL[level] }}
                className="stroke-border"
                strokeWidth={level === 0 ? 1 : 0}
              />
            ))}
          </svg>
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
