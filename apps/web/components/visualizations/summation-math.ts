// Finite sums from a fixed menu of terms. Learners pick a term, never type one, so nothing is
// parsed or evaluated from text. Each closed form is written as F(b) - F(a - 1) or a direct
// formula in a and b, and the tests check it against the term-by-term sum.

export type TermKey =
  "linear" | "square" | "cube" | "odd" | "halving" | "telescoping" | "alternating" | "harmonic";

export interface Term {
  /** The term as written after the summation sign, in plain text. */
  label: string;
  value: (i: number) => number;
  /** The exact sum for i from a to b (a <= b), or null when there is no simple formula. */
  closedForm: ((a: number, b: number) => number) | null;
  /** The closed form as a reader would write it. */
  closedFormText: string;
}

/** A prefix sum F(n) = term(1) + ... + term(n) turned into a sum from a to b. */
const fromPrefix = (prefix: (n: number) => number) => (a: number, b: number) =>
  prefix(b) - prefix(a - 1);

export const TERMS: Record<TermKey, Term> = {
  linear: {
    label: "i",
    value: (i) => i,
    closedForm: fromPrefix((n) => (n * (n + 1)) / 2),
    closedFormText: "F(b) − F(a − 1) with F(n) = n(n + 1) / 2",
  },
  square: {
    label: "i²",
    value: (i) => i * i,
    closedForm: fromPrefix((n) => (n * (n + 1) * (2 * n + 1)) / 6),
    closedFormText: "F(b) − F(a − 1) with F(n) = n(n + 1)(2n + 1) / 6",
  },
  cube: {
    label: "i³",
    value: (i) => i ** 3,
    closedForm: fromPrefix((n) => ((n * (n + 1)) / 2) ** 2),
    closedFormText: "F(b) − F(a − 1) with F(n) = (n(n + 1) / 2)²",
  },
  odd: {
    label: "2i − 1",
    value: (i) => 2 * i - 1,
    closedForm: fromPrefix((n) => n * n),
    closedFormText: "b² − (a − 1)²",
  },
  halving: {
    label: "(1/2)ⁱ",
    value: (i) => 0.5 ** i,
    closedForm: (a, b) => 2 ** (1 - a) - 2 ** -b,
    closedFormText: "2^(1 − a) − 2^(−b)",
  },
  telescoping: {
    label: "1 / (i(i + 1))",
    value: (i) => 1 / (i * (i + 1)),
    closedForm: (a, b) => 1 / a - 1 / (b + 1),
    closedFormText: "1/a − 1/(b + 1), since each term is 1/i − 1/(i + 1)",
  },
  alternating: {
    label: "(−1)ⁱ",
    value: (i) => (i % 2 === 0 ? 1 : -1),
    closedForm: (a, b) => ((a % 2 === 0 ? 1 : -1) + (b % 2 === 0 ? 1 : -1)) / 2,
    closedFormText: "((−1)^a + (−1)^b) / 2",
  },
  harmonic: {
    label: "1 / i",
    value: (i) => 1 / i,
    closedForm: null,
    closedFormText: "none: the harmonic sum has no simple formula and grows like ln b",
  },
};

export const TERM_KEYS = Object.keys(TERMS) as TermKey[];

export interface SumStep {
  i: number;
  term: number;
  /** The sum of the terms up to and including this one. */
  partial: number;
}

/** Each term from i = a to b with the running total; empty when b < a. */
export function partialSums(term: Term, a: number, b: number): SumStep[] {
  const steps: SumStep[] = [];
  let partial = 0;
  for (let i = a; i <= b; i++) {
    const value = term.value(i);
    partial += value;
    steps.push({ i, term: value, partial });
  }
  return steps;
}

/** The closed form's value for the bounds; 0 for an empty sum, null when there is none. */
export function closedFormValue(term: Term, a: number, b: number): number | null {
  if (term.closedForm === null) return null;
  return b < a ? 0 : term.closedForm(a, b);
}
