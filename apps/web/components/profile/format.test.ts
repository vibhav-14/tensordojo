import { describe, expect, it } from "vitest";
import { acceptanceRate, activityLabel, formatDay, formatMonthYear, relativeTime } from "./format";
import { usernameError } from "./username-rules";

describe("activityLabel", () => {
  // Catches: a heatmap cell read out with the wrong day (local time) or bad grammar.
  it.each([
    ["2026-03-12", 3, 2, "3 submissions, 2 accepted on 12 March 2026"],
    ["2026-03-12", 1, 1, "1 submission, 1 accepted on 12 March 2026"],
    ["2026-01-01", 0, 0, "No submissions on 1 January 2026"],
  ])("%s with %i/%i", (date, submissions, accepted, label) => {
    expect(activityLabel(date, submissions, accepted)).toBe(label);
  });

  // Catches: a late-evening UTC time shown as the next or previous day.
  it("formats timestamps in UTC", () => {
    expect(formatDay("2025-12-31T23:30:00.000Z")).toBe("31 December 2025");
    expect(formatMonthYear("2026-03-01T00:10:00.000Z")).toBe("March 2026");
  });
});

describe("relativeTime", () => {
  const now = new Date("2026-03-12T12:00:00Z");
  // Catches: the leaderboard's "last solved" reading wrong units or tense.
  it.each([
    ["2026-03-12T11:59:30Z", "just now"],
    ["2026-03-12T11:55:00Z", "5 minutes ago"],
    ["2026-03-12T09:00:00Z", "3 hours ago"],
    ["2026-03-11T11:00:00Z", "yesterday"],
    ["2026-03-01T12:00:00Z", "last week"],
    ["2025-12-01T12:00:00Z", "3 months ago"],
    ["2024-03-01T12:00:00Z", "2 years ago"],
  ])("%s is %s", (iso, label) => {
    expect(relativeTime(iso, now)).toBe(label);
  });
});

describe("acceptanceRate", () => {
  // Catches: NaN% for a user with no submissions.
  it("rounds to a whole percent and is null without submissions", () => {
    expect(acceptanceRate(2, 3)).toBe(67);
    expect(acceptanceRate(0, 0)).toBeNull();
  });
});

describe("usernameError", () => {
  // Catches: the form accepting a name the API refuses, or refusing one it accepts.
  it.each([
    ["  Ada-L99 ", null],
    ["ab", "3 to 24 characters"],
    ["x".repeat(25), "3 to 24 characters"],
    ["-ada", "start and end with a letter or number"],
    ["ada_l", "only letters, numbers and hyphens"],
    ["ada--l", "two in a row"],
    ["Settings", "reserved"],
  ])("%s", (input, expected) => {
    const error = usernameError(input);
    if (expected === null) expect(error).toBeNull();
    else expect(error).toContain(expected);
  });
});
