// Softmax with a temperature, computed the textbook way and the stable way, so the widget can
// show where the textbook way breaks. JavaScript numbers are IEEE doubles like NumPy's
// float64, so exp overflows (just above 709.78) and underflows to 0 (just below -745) at the
// same points as it does in the problem.

/**
 * How the sum of exponentials broke, if it did:
 * - overflow: some exp is Infinity, so the sum is too; those entries become Infinity / Infinity
 *   = NaN and the rest finite / Infinity = 0;
 * - underflow: every exp rounds to 0, so the sum is 0 and every entry is 0 / 0 = NaN.
 */
export type Breakdown = "overflow" | "underflow" | null;

export interface SoftmaxSteps {
  /** The logits divided by the temperature. */
  scaled: number[];
  /** The amount subtracted before exponentiating: 0 for naive, max(scaled) for stable. */
  shift: number;
  /** exp(scaled - shift) for each logit. */
  exps: number[];
  sum: number;
  /** exps / sum; holds NaN when the sum broke down. */
  probabilities: number[];
  breakdown: Breakdown;
}

function breakdownOf(sum: number): Breakdown {
  if (!Number.isFinite(sum)) return "overflow";
  if (sum === 0) return "underflow";
  return null;
}

function softmaxWithShift(
  logits: readonly number[],
  temperature: number,
  stable: boolean,
): SoftmaxSteps {
  // !(t > 0) also rejects NaN.
  if (!(temperature > 0)) throw new RangeError(`temperature must be positive, got ${temperature}`);
  const scaled = logits.map((z) => z / temperature);
  const shift = stable ? Math.max(...scaled) : 0;
  const exps = scaled.map((z) => Math.exp(z - shift));
  const sum = exps.reduce((a, b) => a + b, 0);
  return {
    scaled,
    shift,
    exps,
    sum,
    probabilities: exps.map((e) => e / sum),
    breakdown: breakdownOf(sum),
  };
}

/** The textbook formula exp(z_i / T) / sum_k exp(z_k / T). */
export function naiveSoftmax(logits: readonly number[], temperature: number): SoftmaxSteps {
  return softmaxWithShift(logits, temperature, false);
}

/** The same distribution with the largest scaled logit subtracted first, so no exp exceeds 1. */
export function stableSoftmax(logits: readonly number[], temperature: number): SoftmaxSteps {
  return softmaxWithShift(logits, temperature, true);
}
