import { describe, expect, it } from "vitest";
import {
  allRegions,
  evaluate,
  formatSet,
  members,
  notation,
  regionOf,
  setsShown,
  type Expression,
} from "./set-operations-math";

const two = setsShown(2);
const three = setsShown(3);
const expr = (
  operation: Expression["operation"],
  shown = two,
  focus: Expression["focus"] = "A",
) => ({
  operation,
  shown,
  focus,
});

describe("set operations", () => {
  // Catches: a set rule drifting from what the lab says (evens, multiples of 3, primes).
  it("builds the three sets from their rules", () => {
    expect(members("A")).toEqual([2, 4, 6, 8, 10, 12]);
    expect(members("B")).toEqual([3, 6, 9, 12]);
    expect(members("C")).toEqual([2, 3, 5, 7, 11]);
  });

  // Catches: an operation computed wrongly, a difference that is symmetric, or a complement
  // taken of the wrong set. Expected values worked out by hand from the rules.
  it.each([
    ["A ∪ B", expr("union"), [2, 3, 4, 6, 8, 9, 10, 12]],
    ["A ∩ B", expr("intersection"), [6, 12]],
    ["A ∖ B", expr("difference"), [2, 4, 8, 10]],
    ["B ∖ A", expr("difference", two, "B"), [3, 9]],
    ["Aᶜ", expr("complement"), [1, 3, 5, 7, 9, 11]],
    ["A ∪ B ∪ C", expr("union", three), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]],
    ["A ∩ B ∩ C", expr("intersection", three), []],
    ["C ∖ (A ∪ B)", expr("difference", three, "C"), [5, 7, 11]],
    ["Cᶜ", expr("complement", three, "C"), [1, 4, 6, 8, 9, 10, 12]],
  ])("%s", (written, expression, expected) => {
    expect(notation(expression)).toBe(written);
    expect(evaluate(expression)).toEqual(expected);
  });

  // Catches: a third set leaking into a two-set diagram's regions.
  it("places an element in the sets that hold it among those shown", () => {
    expect(regionOf(2, two)).toEqual(["A"]);
    expect(regionOf(2, three)).toEqual(["A", "C"]);
    expect(regionOf(1, three)).toEqual([]);
  });

  // Catches: a missing or duplicated region, which would leave part of the diagram unshaded.
  it("lists every region once, outside first", () => {
    expect(allRegions(two)).toEqual([[], ["A"], ["B"], ["A", "B"]]);
    expect(allRegions(three)).toHaveLength(8);
    expect(new Set(allRegions(three).map((r) => r.join(""))).size).toBe(8);
  });

  it("writes the empty set as ∅", () => {
    expect(formatSet([])).toBe("∅");
    expect(formatSet([6, 12])).toBe("{6, 12}");
  });
});
