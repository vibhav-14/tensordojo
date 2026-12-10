// Contest times and phases. Every "now" here is the server's, as useServerNow keeps it; the
// visitor's own clock only measures the time since the server last said what time it was.
import type { ContestStatus } from "@tensordojo/shared";

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

const two = (n: number) => String(n).padStart(2, "0");

/** Where `now` falls in the window [startsAt, endsAt), as the API decides it. */
export function contestPhase(now: number, startsAt: string, endsAt: string): ContestStatus {
  if (now < Date.parse(startsAt)) return "upcoming";
  return now < Date.parse(endsAt) ? "running" : "ended";
}

/** "2d 03:04:05" from a day up, else "03:04:05"; never negative. Seconds are rounded up. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / SECOND_MS));
  const days = Math.floor(total / (DAY_MS / SECOND_MS));
  const rest = total % (DAY_MS / SECOND_MS);
  const clock = `${two(Math.floor(rest / 3600))}:${two(Math.floor((rest % 3600) / 60))}:${two(rest % 60)}`;
  return days > 0 ? `${days}d ${clock}` : clock;
}

/** "28 Nov 2026, 16:00 UTC". */
export function formatContestTime(iso: string): string {
  return `${timeFormat.format(new Date(iso))} UTC`;
}

/** The window's length: "2 h", "1 h 30 min", "45 min", "3 days". */
export function formatLength(startsAt: string, endsAt: string): string {
  const ms = Date.parse(endsAt) - Date.parse(startsAt);
  if (ms >= DAY_MS && ms % DAY_MS === 0) {
    const days = ms / DAY_MS;
    return `${days} ${days === 1 ? "day" : "days"}`;
  }
  const hours = Math.floor(ms / HOUR_MS);
  const minutes = Math.round((ms % HOUR_MS) / MINUTE_MS);
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

/** A scoreboard entrant's public name: their username when they have one. */
export function entrantName(username: string | null, name: string): string {
  return username ?? name;
}
