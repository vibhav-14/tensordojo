// Set operations over a small, fixed universe: the whole numbers 1 to 12 and three sets with
// rules a learner can check in their head. Every operation is a predicate on an element's
// memberships, so the diagram's shading, the result list and the membership checker all come
// from the same function and cannot disagree.

export type SetName = "A" | "B" | "C";
export type Operation = "union" | "intersection" | "difference" | "complement";

export const UNIVERSE: readonly number[] = Array.from({ length: 12 }, (_, i) => i + 1);

const PRIMES = new Set([2, 3, 5, 7, 11]);

export const SET_RULES: Record<SetName, { rule: string; has: (x: number) => boolean }> = {
  A: { rule: "even numbers", has: (x) => x % 2 === 0 },
  B: { rule: "multiples of 3", has: (x) => x % 3 === 0 },
  C: { rule: "primes", has: (x) => PRIMES.has(x) },
};

/** The sets on show: two (A, B) or three (A, B, C). */
export function setsShown(count: 2 | 3): SetName[] {
  return count === 2 ? ["A", "B"] : ["A", "B", "C"];
}

export function members(name: SetName): number[] {
  return UNIVERSE.filter(SET_RULES[name].has);
}

/** Which of the shown sets hold x, in A, B, C order; empty when x lies outside all of them. */
export function regionOf(x: number, shown: readonly SetName[]): SetName[] {
  return shown.filter((name) => SET_RULES[name].has(x));
}

export interface Expression {
  operation: Operation;
  shown: readonly SetName[];
  /** The set a difference starts from and a complement is taken of. */
  focus: SetName;
}

/**
 * Whether an element in exactly the sets `region` belongs to the result:
 * - union: in at least one shown set;
 * - intersection: in every shown set;
 * - difference: in the focus set and in none of the others;
 * - complement: in the universe but not in the focus set.
 */
export function inResult(region: readonly SetName[], { operation, shown, focus }: Expression) {
  switch (operation) {
    case "union":
      return region.length > 0;
    case "intersection":
      return region.length === shown.length;
    case "difference":
      return region.length === 1 && region[0] === focus;
    case "complement":
      return !region.includes(focus);
  }
}

export function evaluate(expression: Expression): number[] {
  return UNIVERSE.filter((x) => inResult(regionOf(x, expression.shown), expression));
}

/** The expression in set notation, such as "A ∖ (B ∪ C)" or "Bᶜ". */
export function notation({ operation, shown, focus }: Expression): string {
  const others = shown.filter((name) => name !== focus);
  switch (operation) {
    case "union":
      return shown.join(" ∪ ");
    case "intersection":
      return shown.join(" ∩ ");
    case "difference":
      return others.length === 1 ? `${focus} ∖ ${others[0]}` : `${focus} ∖ (${others.join(" ∪ ")})`;
    case "complement":
      return `${focus}ᶜ`;
  }
}

/** Every region of the diagram as the list of sets it lies inside, the outside region first. */
export function allRegions(shown: readonly SetName[]): SetName[][] {
  return Array.from({ length: 2 ** shown.length }, (_, bits) =>
    shown.filter((_, i) => bits & (1 << i)),
  );
}

/** A finite set written out: "{2, 4, 6}", or "∅" when empty. */
export function formatSet(values: readonly number[]): string {
  return values.length === 0 ? "∅" : `{${values.join(", ")}}`;
}
