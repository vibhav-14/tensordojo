import type { SubmissionVerdict } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
import { type IcpcAttempt, type IcpcEntrant, icpcStandings, minutesSinceStart } from "./icpc.js";

const START = new Date("2027-01-31T18:00:00Z");
const LABELS = ["A", "B", "C"];

/** `at` is "mm:ss" after the start. */
const attempt = (
  userId: string,
  label: string,
  verdict: SubmissionVerdict,
  at: string,
): IcpcAttempt => {
  const [m, s] = at.split(":").map(Number);
  return { userId, label, verdict, submittedAt: new Date(START.getTime() + (m! * 60 + s!) * 1000) };
};

const entrant = (userId: string, username: string | null = userId): IcpcEntrant => ({
  userId,
  username,
  name: `Name of ${userId}`,
});

function standings(attempts: IcpcAttempt[], users = ["ada", "bob", "cy", "dee"]) {
  return icpcStandings({
    startsAt: START,
    labels: LABELS,
    entrants: new Map(users.map((u) => [u, entrant(u)])),
    attempts,
  });
}

const summary = (rows: ReturnType<typeof standings>) =>
  rows.map((r) => [r.entrant.userId, r.rank, r.solved, r.penalty]);

describe("minutesSinceStart", () => {
  // Catches: rounding to nearest (an accept at 0:59 scored as 1 minute) or counting seconds.
  it.each([
    ["00:00", 0],
    ["00:59", 0],
    ["01:00", 1],
    ["01:59", 1],
    ["119:59", 119],
  ])("%s after the start is %i minutes", (at, minutes) => {
    expect(minutesSinceStart(START, attempt("ada", "A", "accepted", at).submittedAt)).toBe(minutes);
  });
});

describe("icpcStandings", () => {
  // Catches: ranking by penalty before solved count, or summing penalty across unsolved problems.
  it("ranks by solved count first, then by penalty", () => {
    const rows = standings([
      attempt("ada", "A", "accepted", "50:00"),
      attempt("ada", "B", "accepted", "60:00"),
      attempt("bob", "A", "accepted", "05:00"),
      attempt("cy", "A", "accepted", "10:00"),
      attempt("cy", "B", "wrong_answer", "11:00"),
    ]);
    expect(summary(rows)).toEqual([
      ["ada", 1, 2, 110],
      ["bob", 2, 1, 5],
      ["cy", 3, 1, 10],
    ]);
  });

  // Catches: wrong attempts not costing 20 minutes each, or the minutes taken from the wrong
  // attempt instead of the accepted one.
  it("adds 20 minutes per wrong attempt before the first accept", () => {
    const [row] = standings([
      attempt("ada", "A", "wrong_answer", "03:00"),
      attempt("ada", "A", "time_limit_exceeded", "07:30"),
      attempt("ada", "A", "accepted", "12:45"),
    ]);
    expect(row!.penalty).toBe(12 + 2 * 20);
    expect(row!.cells[0]).toEqual({ label: "A", attempts: 3, solved: true, minutes: 12 });
  });

  // Catches: a compile error charged as a wrong attempt (it depends on the code alone and is
  // free in ICPC), or counted in the attempts shown.
  it("does not penalise or count compile errors", () => {
    const [row] = standings([
      attempt("ada", "A", "compile_error", "01:00"),
      attempt("ada", "A", "runtime_error", "02:00"),
      attempt("ada", "A", "compile_error", "03:00"),
      attempt("ada", "A", "accepted", "04:00"),
    ]);
    expect(row!.cells[0]).toEqual({ label: "A", attempts: 2, solved: true, minutes: 4 });
    expect(row!.penalty).toBe(4 + 20);
  });

  // Catches: resubmitting after an accept changing the time or adding penalty.
  it("ignores attempts after the first accept", () => {
    const [row] = standings([
      attempt("ada", "A", "accepted", "10:00"),
      attempt("ada", "A", "wrong_answer", "11:00"),
      attempt("ada", "A", "accepted", "30:00"),
    ]);
    expect(row!.cells[0]).toEqual({ label: "A", attempts: 1, solved: true, minutes: 10 });
    expect(row!.penalty).toBe(10);
  });

  // Catches: attempts sorted by arrival instead of submission time, so an accept that came
  // first is scored after a later wrong attempt.
  it("orders each problem's attempts by submission time", () => {
    const [row] = standings([
      attempt("ada", "A", "wrong_answer", "20:00"),
      attempt("ada", "A", "accepted", "15:00"),
    ]);
    expect(row!.cells[0]).toEqual({ label: "A", attempts: 1, solved: true, minutes: 15 });
  });

  // Catches: wrong attempts on an unsolved problem adding penalty.
  it("charges nothing for wrong attempts on a problem never solved", () => {
    const [row] = standings([
      attempt("ada", "A", "accepted", "10:00"),
      attempt("ada", "B", "wrong_answer", "20:00"),
      attempt("ada", "B", "wrong_answer", "25:00"),
    ]);
    expect(row!.penalty).toBe(10);
    expect(row!.cells[1]).toEqual({ label: "B", attempts: 2, solved: false, minutes: null });
  });

  // Catches: dense or row-number ranking where ICPC shares ranks and skips the next one, or an
  // unstable order among tied entrants between polls.
  it("shares the rank of tied entrants and skips the next rank", () => {
    const rows = standings([
      attempt("dee", "A", "accepted", "10:00"),
      attempt("bob", "A", "accepted", "10:30"),
      attempt("ada", "A", "accepted", "05:00"),
      attempt("cy", "A", "wrong_answer", "01:00"),
    ]);
    expect(summary(rows)).toEqual([
      ["ada", 1, 1, 5],
      ["bob", 2, 1, 10],
      ["dee", 2, 1, 10],
      ["cy", 4, 0, 0],
    ]);
  });

  // Catches: a cell missing for an untried problem, cells out of contest order, or attempts on
  // a label no longer in the contest leaking into the score.
  it("fills a cell for every label in contest order and ignores unknown labels", () => {
    const [row] = standings([
      attempt("ada", "C", "accepted", "10:00"),
      attempt("ada", "Z", "accepted", "11:00"),
    ]);
    expect(row!.cells).toEqual([
      { label: "A", attempts: 0, solved: false, minutes: null },
      { label: "B", attempts: 0, solved: false, minutes: null },
      { label: "C", attempts: 1, solved: true, minutes: 10 },
    ]);
    expect(row!.solved).toBe(1);
  });

  // Catches: registered entrants who never submitted crowding the board, or attempts from
  // users who are not entrants being scored.
  it("lists only entrants with at least one attempt", () => {
    const rows = standings(
      [attempt("ada", "A", "compile_error", "01:00"), attempt("eve", "A", "accepted", "01:00")],
      ["ada", "bob"],
    );
    expect(summary(rows)).toEqual([["ada", 1, 0, 0]]);
  });
});
