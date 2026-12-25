import { describe, expect, it } from "vitest";
import { betaOnGrid, mean, normalise, update, updateAll } from "./bayes-updater-math";

const total = (p: readonly number[]) => p.reduce((sum, x) => sum + x, 0);
// The lesson's fraud detector: a rule (90% detection, 4% false alarms), then a device check.
const PRIOR = [0.005, 0.995];
const TABLE = [
  [0.9, 0.1, 0.7, 0.3],
  [0.04, 0.96, 0.05, 0.95],
];
const RATES = [0.05, 0.1, 0.2];
const CLICK_TABLE = RATES.map((t) => [t, 1 - t]);
const COIN_GRID = Array.from({ length: 11 }, (_, i) => i / 10);
const COIN_TABLE = COIN_GRID.map((t) => [t, 1 - t]);

describe("update", () => {
  // Catches: dividing by the wrong total. The lesson: P(flag) = 0.0443, P(fraud | flag) = 0.102.
  it("matches the lesson's fraud detector", () => {
    const result = update(PRIOR, [0.9, 0.04]);
    expect(result.joint[0]).toBeCloseTo(0.0045, 12);
    expect(result.evidence).toBeCloseTo(0.0443, 12);
    expect(result.after![0]).toBeCloseTo(0.1016, 4);
  });

  // Catches: a posterior that does not add to 1, for any mix of beliefs and likelihoods.
  it.each([
    [
      [0.5, 0.5],
      [0.2, 0.9],
    ],
    [
      [0.1, 0.2, 0.7],
      [1, 0, 0.3],
    ],
    [
      [1, 0],
      [0.4, 0.9],
    ],
    [
      [0.25, 0.25, 0.25, 0.25],
      [1e-9, 2e-9, 0, 1e-12],
    ],
  ])("%o under %o adds to 1", (before, likelihood) => {
    expect(total(update(before, likelihood).after!)).toBeCloseTo(1, 12);
  });

  // Catches: evidence no hypothesis allows giving NaN (0 / 0) instead of being refused.
  it("has no posterior for impossible evidence", () => {
    expect(update([0.5, 0.5], [0, 0])).toMatchObject({ evidence: 0, after: null });
    // Possible in the table, but only under a hypothesis already ruled out.
    expect(update([1, 0], [0, 0.8]).after).toBeNull();
  });

  // Catches: evidence that cannot tell the hypotheses apart moving belief anyway.
  it("changes nothing when every hypothesis predicts the evidence equally", () => {
    const { after } = update([0.2, 0.8], [0.3, 0.3]);
    expect(after![0]).toBeCloseTo(0.2, 12);
    expect(after![1]).toBeCloseTo(0.8, 12);
  });
});

describe("updateAll", () => {
  // Catches: the second update starting from the original prior again. The lesson: 0.61 (0.00315 / 0.00514).
  it("uses each posterior as the next prior", () => {
    expect(updateAll(PRIOR, TABLE, [0, 2])!.after![0]).toBeCloseTo(0.6128, 4);
  });

  // Catches: an update that depends on the order in which the evidence arrives.
  it("gives the same posterior in any order", () => {
    const forward = updateAll(PRIOR, TABLE, [0, 2, 3, 1, 0])!.after!;
    const backward = updateAll(PRIOR, TABLE, [0, 1, 3, 2, 0])!.after!;
    forward.forEach((p, i) => expect(p).toBeCloseTo(backward[i]!, 12));
  });

  // Catches: one-at-a-time updating drifting from the batch rule. The lesson's table for
  // 3 clicks in 20: 0.233, 0.446, 0.321.
  it("matches the lesson's click-rate posterior", () => {
    const history = Array.from({ length: 20 }, (_, i) => (i < 3 ? 0 : 1));
    const { after } = updateAll([0.5, 0.3, 0.2], CLICK_TABLE, history)!;
    expect(after!.map((p) => Number(p.toFixed(3)))).toEqual([0.233, 0.446, 0.321]);
  });

  // Catches: a hypothesis ruled out by zero-likelihood evidence coming back later.
  it("never revives a hypothesis that was ruled out", () => {
    const flat = betaOnGrid(1, 1, COIN_GRID);
    // One head rules out a coin that never lands heads; one tail, a coin that always does.
    const { after } = updateAll(flat, COIN_TABLE, [0, 1, 1, 1])!;
    expect(after![0]).toBe(0);
    expect(after![10]).toBe(0);
    expect(total(after!)).toBeCloseTo(1, 12);
  });

  // Catches: carrying on past impossible evidence from the untouched prior, as if it never came.
  it("stops at impossible evidence", () => {
    const certain = [
      [1, 0],
      [1, 0],
    ];
    const last = updateAll([0.3, 0.7], certain, [0, 1, 0])!;
    expect(last.after).toBeNull();
    expect(last.before[0]).toBeCloseTo(0.3, 12);
    expect(last.outcome).toBe(1);
  });

  it("is null without evidence", () => {
    expect(updateAll(PRIOR, TABLE, [])).toBeNull();
  });

  // Catches: hundreds of small factors underflowing to a total of zero.
  it("survives a long run of evidence", () => {
    const history = Array.from({ length: 2000 }, (_, i) => (i % 10 === 0 ? 0 : 1));
    const { after } = updateAll([0.5, 0.3, 0.2], CLICK_TABLE, history)!;
    expect(total(after!)).toBeCloseTo(1, 12);
    expect(after![1]).toBeGreaterThan(0.99);
  });
});

describe("betaOnGrid", () => {
  // Catches: swapped a and b, or powers off by one. Updating on the grid must land on the
  // conjugate posterior: Beta(2, 2) and 7 heads in 10 give Beta(9, 5).
  it("updates to the same grid as the conjugate posterior", () => {
    const history = [0, 0, 0, 0, 0, 0, 0, 1, 1, 1];
    const { after } = updateAll(betaOnGrid(2, 2, COIN_GRID), COIN_TABLE, history)!;
    betaOnGrid(9, 5, COIN_GRID).forEach((p, i) => expect(after![i]).toBeCloseTo(p, 12));
    expect(mean(COIN_GRID, after!)).toBeCloseTo(9 / 14, 2);
  });

  it("is flat for Beta(1, 1), end points included", () => {
    for (const p of betaOnGrid(1, 1, COIN_GRID)) expect(p).toBeCloseTo(1 / 11, 12);
  });
});

describe("normalise", () => {
  // Catches: a prior of all zeros turned into NaN beliefs.
  it("refuses weights that are all zero", () => {
    expect(normalise([5, 3, 2])).toEqual([0.5, 0.3, 0.2]);
    expect(normalise([0, 0, 0])).toBeNull();
  });
});
