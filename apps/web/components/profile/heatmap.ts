// The activity heatmap's layout, apart from rendering: 53 week columns of 7 days (Sunday on
// top), the last column holding today. Only the 365 days ending today are cells; slots
// before that window and after today stay empty, so no cell claims a day the data skips.
import type { ActivityDayDto } from "@tensordojo/shared";

export const WEEKS = 53;
export const DAYS_PER_WEEK = 7;
export const WINDOW_DAYS = 365;
const DAY_MS = 86_400_000;

/** Submission counts at which a cell reaches levels 1 to 4 (level 0 is no submissions). */
const LEVEL_THRESHOLDS = [1, 2, 4, 7] as const;
export type Level = 0 | 1 | 2 | 3 | 4;

export interface HeatmapCell {
  date: string;
  submissions: number;
  accepted: number;
  level: Level;
}

export interface HeatmapModel {
  /** weeks[week][weekday]; null for a slot outside the window. */
  weeks: (HeatmapCell | null)[][];
  /** Where each month starts, for the labels above the grid. */
  months: { week: number; label: string }[];
  totalSubmissions: number;
}

export interface Position {
  week: number;
  weekday: number;
}

const shortMonth = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
// Labels closer than this would overlap.
const MIN_WEEKS_BETWEEN_MONTH_LABELS = 3;

export function levelOf(submissions: number): Level {
  let level: Level = 0;
  LEVEL_THRESHOLDS.forEach((threshold, i) => {
    if (submissions >= threshold) level = (i + 1) as Level;
  });
  return level;
}

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Lays out `activity` (UTC days, any order) around `today` (YYYY-MM-DD, UTC). */
export function buildHeatmap(activity: ActivityDayDto[], today: string): HeatmapModel {
  const byDate = new Map(activity.map((d) => [d.date, d]));
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  const firstWindowMs = todayMs - (WINDOW_DAYS - 1) * DAY_MS;
  const gridStartMs =
    todayMs - ((WEEKS - 1) * DAYS_PER_WEEK + new Date(todayMs).getUTCDay()) * DAY_MS;

  const weeks: (HeatmapCell | null)[][] = [];
  const months: HeatmapModel["months"] = [];
  let totalSubmissions = 0;
  let labelledMonth = "";
  for (let week = 0; week < WEEKS; week++) {
    const column: (HeatmapCell | null)[] = [];
    for (let weekday = 0; weekday < DAYS_PER_WEEK; weekday++) {
      const ms = gridStartMs + (week * DAYS_PER_WEEK + weekday) * DAY_MS;
      if (ms < firstWindowMs || ms > todayMs) {
        column.push(null);
        continue;
      }
      const date = isoDay(ms);
      const day = byDate.get(date);
      const submissions = day?.submissions ?? 0;
      totalSubmissions += submissions;
      column.push({ date, submissions, accepted: day?.accepted ?? 0, level: levelOf(submissions) });
    }
    // A week is labelled with its first day's month when that month is new.
    const first = column.find((cell) => cell !== null);
    const month = first?.date.slice(0, 7);
    const previous = months.at(-1);
    if (first && month !== labelledMonth) {
      labelledMonth = month!;
      // Too close to the previous label: only the first column's partial month can be, so the
      // new, full month replaces it.
      if (previous && week - previous.week < MIN_WEEKS_BETWEEN_MONTH_LABELS) months.pop();
      months.push({ week, label: shortMonth.format(Date.parse(first.date)) });
    }
    weeks.push(column);
  }
  return { weeks, months, totalSubmissions };
}

export type NavigationKey = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Home" | "End";

export function isNavigationKey(key: string): key is NavigationKey {
  return ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(key);
}

/**
 * Where a key moves focus from `from`: left and right by a week, up and down by a day, Home and
 * End to the first and last day of that weekday's row. A move onto an empty slot stays put.
 */
export function moveFocus(model: HeatmapModel, from: Position, key: NavigationKey): Position {
  const has = (p: Position) => model.weeks[p.week]?.[p.weekday] != null;
  let to: Position;
  switch (key) {
    case "ArrowLeft":
      to = { week: from.week - 1, weekday: from.weekday };
      break;
    case "ArrowRight":
      to = { week: from.week + 1, weekday: from.weekday };
      break;
    case "ArrowUp":
      to = { week: from.week, weekday: from.weekday - 1 };
      break;
    case "ArrowDown":
      to = { week: from.week, weekday: from.weekday + 1 };
      break;
    case "Home": {
      const week = model.weeks.findIndex((column) => column[from.weekday] != null);
      to = { week, weekday: from.weekday };
      break;
    }
    case "End": {
      const week = model.weeks.findLastIndex((column) => column[from.weekday] != null);
      to = { week, weekday: from.weekday };
      break;
    }
  }
  return has(to) ? to : from;
}

/** Today's position: the last day of the last week. */
export function todayPosition(model: HeatmapModel): Position {
  const week = WEEKS - 1;
  return { week, weekday: model.weeks[week]!.findLastIndex((cell) => cell !== null) };
}

/**
 * The UTC day the grid ends on: today by this server's clock, or the API's latest active day
 * when the API's clock has already passed midnight UTC and this one has not.
 */
export function heatmapToday(activity: ActivityDayDto[], now: Date): string {
  const today = now.toISOString().slice(0, 10);
  return activity.reduce((latest, day) => (day.date > latest ? day.date : latest), today);
}
