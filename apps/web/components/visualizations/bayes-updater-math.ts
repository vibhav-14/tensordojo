// Bayes' rule over a finite list of hypotheses. Beliefs are probabilities that add to 1; a
// likelihood column holds P(evidence | hypothesis) for one piece of evidence. Each update
// multiplies the two and rescales, and the result is the prior for the next piece.

/** Weights rescaled to add to 1, or null when every weight is zero. */
export function normalise(weights: readonly number[]): number[] | null {
  const total = weights.reduce((sum, w) => sum + w, 0);
  return total > 0 ? weights.map((w) => w / total) : null;
}

export interface Update {
  /** Belief before this piece of evidence. */
  before: readonly number[];
  /** P(evidence | hypothesis). */
  likelihood: readonly number[];
  /** before times likelihood: P(evidence and hypothesis). */
  joint: number[];
  /** P(evidence), the sum of the joint probabilities. */
  evidence: number;
  /** Belief after it, or null when the evidence is impossible (probability 0). */
  after: number[] | null;
}

export function update(before: readonly number[], likelihood: readonly number[]): Update {
  const joint = before.map((p, i) => p * likelihood[i]!);
  const evidence = joint.reduce((sum, p) => sum + p, 0);
  return { before, likelihood, joint, evidence, after: normalise(joint) };
}

/** An update, with the index of the outcome that caused it. */
export type EvidenceUpdate = Update & { outcome: number };

/**
 * Feeds in the evidence one piece at a time and returns the last update made, or null when there
 * is no evidence. It stops at a piece that is impossible, since no belief is left to go on with.
 * `table[h][e]` is P(outcome e | hypothesis h).
 */
export function updateAll(
  prior: readonly number[],
  table: readonly (readonly number[])[],
  history: readonly number[],
): EvidenceUpdate | null {
  let last: EvidenceUpdate | null = null;
  let belief = prior;
  for (const outcome of history) {
    const next = update(
      belief,
      table.map((row) => row[outcome]!),
    );
    last = { ...next, outcome };
    if (next.after === null) break;
    belief = next.after;
  }
  return last;
}

/** A Beta(a, b) prior read off at grid points of theta, rescaled to add to 1; a and b >= 1. */
export function betaOnGrid(a: number, b: number, grid: readonly number[]): number[] {
  // Only a grid holding nothing but 0 and 1 could have no weight anywhere.
  return normalise(grid.map((t) => t ** (a - 1) * (1 - t) ** (b - 1)))!;
}

/** The average of the values, weighted by belief. */
export function mean(values: readonly number[], belief: readonly number[]): number {
  return values.reduce((sum, value, i) => sum + value * belief[i]!, 0);
}
