// Softmax with a temperature, computed the textbook way and the stable way, so the widget can
// show where the textbook way breaks. JavaScript numbers are IEEE doubles like NumPy's
// float64, so exp overflows at the same point (just above 709.78) as it does in the problem.

export interface SoftmaxSteps {
  /** The logits divided by the temperature. */
  scaled: number[];
  /** The amount subtracted before exponentiating: 0 for naive, max(scaled) for stable. */
  shift: number;
  /** exp(scaled - shift) for each logit. */
  exps: number[];
  sum: number;
  /** exps / sum; NaN when the naive sum overflowed. */
  probabilities: number[];
  /** True when some exp overflowed to Infinity. */
  overflow: boolean;
}

function softmaxWithShift(logits: readonly number[], temperature: number, stable: boolean) {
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
    overflow: exps.some((e) => e === Infinity),
  } satisfies SoftmaxSteps;
}

/** The textbook formula exp(z_i / T) / sum_k exp(z_k / T). */
export function naiveSoftmax(logits: readonly number[], temperature: number): SoftmaxSteps {
  return softmaxWithShift(logits, temperature, false);
}

/** The same distribution with the largest scaled logit subtracted first, so no exp exceeds 1. */
export function stableSoftmax(logits: readonly number[], temperature: number): SoftmaxSteps {
  return softmaxWithShift(logits, temperature, true);
}
