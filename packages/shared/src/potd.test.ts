import { describe, expect, it } from "vitest";
import { fnv1a32, potdIndex, utcDate } from "./potd.js";

describe("problem of the day selection", () => {
  // Catches: a hash that is not FNV-1a (the published 32-bit test vectors), which would pick
  // different problems than documented.
  it.each([
    ["", 0x811c9dc5],
    ["a", 0xe40c292c],
    ["foobar", 0xbf9cf968],
  ])("fnv1a32(%j) matches the reference vector", (input, expected) => {
    expect(fnv1a32(input)).toBe(expected);
  });

  // Catches: the day taken from local time instead of UTC, which flips near midnight.
  it.each([
    ["2026-11-29T23:59:59.999Z", "2026-11-29"],
    ["2026-11-30T00:00:00.000Z", "2026-11-30"],
    ["2026-11-29T20:30:00-05:00", "2026-11-30"],
  ])("the date of %s is %s", (at, date) => {
    expect(utcDate(new Date(at))).toBe(date);
  });

  // Catches: an index outside the candidate list.
  it("always lands inside the candidate list", () => {
    for (const count of [1, 2, 3, 10, 97]) {
      const index = potdIndex("2026-11-29", count);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(count);
    }
  });
});
