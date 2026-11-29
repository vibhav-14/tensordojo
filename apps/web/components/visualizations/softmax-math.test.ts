import { describe, expect, it } from "vitest";
import { naiveSoftmax, stableSoftmax } from "./softmax-math";

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe("softmax", () => {
  // Catches: wrong normalisation or temperature applied the wrong way round (z * T).
  it("matches the textbook values and sums to one", () => {
    const p = stableSoftmax([1, 2, 3], 1).probabilities;
    expect(p[0]).toBeCloseTo(0.09003057317038046, 12);
    expect(p[1]).toBeCloseTo(0.24472847105479764, 12);
    expect(p[2]).toBeCloseTo(0.6652409557748219, 12);
    expect(sum(p)).toBeCloseTo(1, 12);
  });

  it("flattens towards uniform as the temperature rises and sharpens as it falls", () => {
    const hot = stableSoftmax([1, 2, 3], 100).probabilities;
    const cold = stableSoftmax([1, 2, 3], 0.1).probabilities;
    for (const p of hot) expect(p).toBeCloseTo(1 / 3, 2);
    expect(cold[2]).toBeGreaterThan(0.9999);
  });

  // Catches: the stable version diverging from the naive one where both are defined.
  it("agrees with the naive formula when nothing breaks down", () => {
    const naive = naiveSoftmax([-1, 0.5, 4, 2], 0.7);
    const stable = stableSoftmax([-1, 0.5, 4, 2], 0.7);
    expect(naive.breakdown).toBeNull();
    stable.probabilities.forEach((p, i) => expect(p).toBeCloseTo(naive.probabilities[i]!, 12));
  });

  // Catches: the overflow the stable_softmax problem is about going unflagged, or the stable
  // version not actually shifting by the maximum.
  it("flags the naive overflow above exp(709.78) while the stable version stays exact", () => {
    const naive = naiveSoftmax([1000, 1000, 999], 1);
    expect(naive.breakdown).toBe("overflow");
    expect(naive.sum).toBe(Infinity);
    expect(naive.probabilities.every(Number.isNaN)).toBe(true);

    const stable = stableSoftmax([1000, 1000, 999], 1);
    expect(stable.breakdown).toBeNull();
    expect(stable.shift).toBe(1000);
    expect(stable.exps).toEqual([1, 1, Math.exp(-1)]);
    expect(stable.probabilities[0]).toBeCloseTo(1 / (2 + Math.exp(-1)), 12);
  });

  // Catches: describing an overflow as "every probability is NaN": only the entries whose exp
  // overflowed are Infinity / Infinity; the finite ones are finite / Infinity = 0.
  it("gives NaN only where exp overflowed and 0 elsewhere", () => {
    expect(naiveSoftmax([800, 0, -3], 1).probabilities).toEqual([Number.NaN, 0, 0]);
  });

  it("overflows naively once a logit divided by the temperature passes 709.78", () => {
    expect(naiveSoftmax([70, 0, 0], 0.1).breakdown).toBeNull();
    expect(naiveSoftmax([71, 0, 0], 0.1).breakdown).toBe("overflow");
  });

  // Catches: the opposite failure going unflagged: when every exp underflows to 0 the naive
  // sum is 0 and every probability is 0 / 0 = NaN, while the stable version is unaffected.
  it("flags the naive underflow when every logit is below about -745", () => {
    const naive = naiveSoftmax([-800, -900, -1000], 1);
    expect(naive.breakdown).toBe("underflow");
    expect(naive.sum).toBe(0);
    expect(naive.probabilities.every(Number.isNaN)).toBe(true);

    const stable = stableSoftmax([-800, -900, -1000], 1);
    expect(stable.breakdown).toBeNull();
    expect(stable.probabilities[0]).toBeCloseTo(1, 12);
  });

  // Catches: a zero or negative temperature silently giving Infinity, NaN or a flipped ranking.
  it.each([0, -1, Number.NaN])("rejects temperature %d", (temperature) => {
    expect(() => stableSoftmax([1, 2, 3], temperature)).toThrow(RangeError);
    expect(() => naiveSoftmax([1, 2, 3], temperature)).toThrow(RangeError);
  });
});
