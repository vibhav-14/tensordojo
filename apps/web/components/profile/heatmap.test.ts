import { describe, expect, it } from "vitest";
import {
  buildHeatmap,
  DAYS_PER_WEEK,
  levelOf,
  heatmapToday,
  moveFocus,
  todayPosition,
  WEEKS,
  WINDOW_DAYS,
  type HeatmapModel,
} from "./heatmap";

// 2026-03-12 is a Thursday (weekday 4).
const TODAY = "2026-03-12";

const cells = (model: HeatmapModel) => model.weeks.flat().filter((c) => c !== null);

describe("buildHeatmap", () => {
  // Catches: a grid that is not 53 x 7, today outside the last column, a window wider or
  // narrower than 365 days, or days skipped or repeated.
  it("lays out exactly the 365 days ending today, today last", () => {
    const model = buildHeatmap([], TODAY);
    expect(model.weeks).toHaveLength(WEEKS);
    for (const column of model.weeks) expect(column).toHaveLength(DAYS_PER_WEEK);
    const days = cells(model).map((c) => c.date);
    expect(days).toHaveLength(WINDOW_DAYS);
    expect(days[0]).toBe("2025-03-13");
    expect(days.at(-1)).toBe(TODAY);
    expect(new Set(days).size).toBe(WINDOW_DAYS);
    expect(todayPosition(model)).toEqual({ week: WEEKS - 1, weekday: 4 });
    expect(model.weeks[WEEKS - 1]!.slice(5)).toEqual([null, null]);
  });

  // Catches: activity placed on the wrong day (a time zone shift), or totals miscounted.
  it("places each day's counts on its cell", () => {
    const model = buildHeatmap(
      [
        { date: "2025-12-31", submissions: 3, accepted: 2 },
        { date: TODAY, submissions: 1, accepted: 1 },
        { date: "2024-01-01", submissions: 9, accepted: 9 }, // outside the window
      ],
      TODAY,
    );
    const byDate = new Map(cells(model).map((c) => [c.date, c]));
    expect(byDate.get("2025-12-31")).toEqual({
      date: "2025-12-31",
      submissions: 3,
      accepted: 2,
      level: 2,
    });
    expect(byDate.get(TODAY)).toMatchObject({ submissions: 1, accepted: 1, level: 1 });
    expect(byDate.get("2026-01-01")).toMatchObject({ submissions: 0, level: 0 });
    expect(model.totalSubmissions).toBe(4);
  });

  // Catches: month labels missing, out of order, or crowding each other.
  it("labels months in order without crowding", () => {
    const { months } = buildHeatmap([], TODAY);
    // The first column starts on 2025-03-13, so March appears at both ends.
    expect(months.map((m) => m.label)).toEqual([
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sept",
      "Oct",
      "Nov",
      "Dec",
      "Jan",
      "Feb",
      "Mar",
    ]);
    months.slice(1).forEach((m, i) => expect(m.week - months[i]!.week).toBeGreaterThanOrEqual(3));
  });
});

describe("levelOf", () => {
  // Catches: busy days drawn the same as quiet ones, or an empty day coloured.
  it.each([
    [0, 0],
    [1, 1],
    [2, 2],
    [3, 2],
    [4, 3],
    [6, 3],
    [7, 4],
    [40, 4],
  ])("%i submissions is level %i", (submissions, level) => {
    expect(levelOf(submissions)).toBe(level);
  });
});

describe("moveFocus", () => {
  const model = buildHeatmap([], TODAY);
  const today = todayPosition(model);

  // Catches: arrow keys moving the wrong way, focus landing on an empty slot (after today or
  // before the window), or Home and End leaving the row.
  it.each([
    { key: "ArrowLeft", from: today, to: { week: WEEKS - 2, weekday: 4 } },
    { key: "ArrowUp", from: today, to: { week: WEEKS - 1, weekday: 3 } },
    { key: "ArrowRight", from: today, to: today },
    { key: "ArrowDown", from: today, to: today },
    { key: "ArrowUp", from: { week: 10, weekday: 0 }, to: { week: 10, weekday: 0 } },
    { key: "ArrowDown", from: { week: 10, weekday: 6 }, to: { week: 10, weekday: 6 } },
    { key: "Home", from: today, to: { week: 0, weekday: 4 } },
    { key: "Home", from: { week: 20, weekday: 0 }, to: { week: 1, weekday: 0 } },
    { key: "End", from: { week: 3, weekday: 6 }, to: { week: WEEKS - 2, weekday: 6 } },
    { key: "ArrowLeft", from: { week: 1, weekday: 0 }, to: { week: 1, weekday: 0 } },
  ] as const)("$key from $from.week/$from.weekday", ({ key, from, to }) => {
    expect(moveFocus(model, from, key)).toEqual(to);
  });
});

describe("heatmapToday", () => {
  // Catches: the grid ending a day before the API's latest day when the API's clock has passed
  // midnight UTC and the web server's has not, hiding today's submissions.
  it.each([
    { now: "2026-03-12T23:59:59Z", last: "2026-03-13", today: "2026-03-13" },
    { now: "2026-03-12T10:00:00Z", last: "2026-03-01", today: "2026-03-12" },
    { now: "2026-03-12T00:00:00Z", last: undefined, today: "2026-03-12" },
  ])("is $today at $now with the last activity on $last", ({ now, last, today }) => {
    const activity = last ? [{ date: last, submissions: 1, accepted: 1 }] : [];
    expect(heatmapToday(activity, new Date(now))).toBe(today);
  });
});
