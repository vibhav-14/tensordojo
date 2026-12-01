import { describe, expect, it } from "vitest";
import { TERMS, TERM_KEYS, closedFormValue, partialSums } from "./summation-math";

describe("summation", () => {
  // Catches: a running total that restarts, skips the last term or starts at 1 regardless of a.
  it("adds each term to the running total from a to b inclusive", () => {
    expect(partialSums(TERMS.square, 2, 4)).toEqual([
      { i: 2, term: 4, partial: 4 },
      { i: 3, term: 9, partial: 13 },
      { i: 4, term: 16, partial: 29 },
    ]);
  });

  // Catches: an empty sum that is not 0 when the upper bound is below the lower one.
  it("treats b < a as the empty sum", () => {
    expect(partialSums(TERMS.linear, 5, 4)).toEqual([]);
    expect(closedFormValue(TERMS.linear, 5, 4)).toBe(0);
  });

  // Catches: a wrong closed form, or one only right when a = 1. Hand-computed values.
  it.each([
    ["linear", 1, 10, 55],
    ["linear", 4, 6, 15],
    ["square", 1, 10, 385],
    ["cube", 1, 4, 100],
    ["odd", 1, 7, 49],
    ["odd", 3, 5, 21],
    ["halving", 1, 3, 0.875],
    ["telescoping", 1, 4, 0.8],
    ["alternating", 1, 3, -1],
    ["alternating", 2, 5, 0],
  ] as const)("%s from %i to %i is %d", (key, a, b, expected) => {
    expect(closedFormValue(TERMS[key], a, b)).toBeCloseTo(expected, 12);
    expect(partialSums(TERMS[key], a, b).at(-1)!.partial).toBeCloseTo(expected, 12);
  });

  // Catches: any closed form drifting from the term it claims to sum, for every bound pair.
  it("agrees with the term-by-term sum for every term with a closed form", () => {
    for (const key of TERM_KEYS) {
      const term = TERMS[key];
      if (term.closedForm === null) continue;
      for (let a = 1; a <= 10; a++) {
        for (let b = a; b <= 20; b++) {
          expect(closedFormValue(term, a, b), `${key} ${a}..${b}`).toBeCloseTo(
            partialSums(term, a, b).at(-1)!.partial,
            9,
          );
        }
      }
    }
  });

  it("has no closed form for the harmonic sum", () => {
    expect(closedFormValue(TERMS.harmonic, 1, 4)).toBeNull();
    expect(partialSums(TERMS.harmonic, 1, 4).at(-1)!.partial).toBeCloseTo(25 / 12, 12);
  });
});
