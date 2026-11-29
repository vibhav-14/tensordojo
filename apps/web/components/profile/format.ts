// Date and number wording for profiles and the leaderboard. Every date is shown in UTC, the
// time zone the API counts days in, so a heatmap cell and its label always agree.

const DAY_MS = 86_400_000;

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const monthYearFormat = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const relativeFormat = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "12 March 2026" for a YYYY-MM-DD day or an ISO timestamp. */
export function formatDay(value: string): string {
  return dayFormat.format(new Date(value));
}

/** "March 2026". */
export function formatMonthYear(iso: string): string {
  return monthYearFormat.format(new Date(iso));
}

/** "1 day", "3 days". */
export function pluralize(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** "3 submissions, 2 accepted on 12 March 2026", or "No submissions on 12 March 2026". */
export function activityLabel(date: string, submissions: number, accepted: number): string {
  if (submissions === 0) return `No submissions on ${formatDay(date)}`;
  return `${pluralize(submissions, "submission")}, ${accepted} accepted on ${formatDay(date)}`;
}

const RELATIVE_STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * DAY_MS],
  ["month", 30 * DAY_MS],
  ["week", 7 * DAY_MS],
  ["day", DAY_MS],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

/** "3 days ago", "yesterday", "just now": how long before `now` the ISO time `iso` was. */
export function relativeTime(iso: string, now: Date): string {
  const elapsed = now.getTime() - new Date(iso).getTime();
  for (const [unit, size] of RELATIVE_STEPS) {
    if (elapsed >= size) return relativeFormat.format(-Math.floor(elapsed / size), unit);
  }
  return "just now";
}

/** Whole-percent acceptance, or null when there is nothing to divide by. */
export function acceptanceRate(accepted: number, submissions: number): number | null {
  return submissions === 0 ? null : Math.round((accepted / submissions) * 100);
}
