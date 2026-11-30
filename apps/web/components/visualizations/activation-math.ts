// The four activations the explorer plots, with their derivatives. Pure functions, so the
// numbers the widget shows are tested here rather than read back from the SVG.

export type ActivationId = "sigmoid" | "tanh" | "relu" | "leaky-relu";

export interface Activation {
  id: ActivationId;
  label: string;
  f: (x: number, alpha: number) => number;
  df: (x: number, alpha: number) => number;
}

/** Logistic sigmoid, split by sign so exp never overflows for large |x|. */
export function sigmoid(x: number): number {
  if (x >= 0) return 1 / (1 + Math.exp(-x));
  const e = Math.exp(x);
  return e / (1 + e);
}

export function sigmoidDerivative(x: number): number {
  const s = sigmoid(x);
  return s * (1 - s);
}

export function tanhDerivative(x: number): number {
  const t = Math.tanh(x);
  return 1 - t * t;
}

/** Leaky ReLU as the problem defines it: x for x > 0, alpha * x otherwise. alpha = 0 is ReLU. */
export function leakyRelu(x: number, alpha: number): number {
  return x > 0 ? x : alpha * x;
}

/**
 * The slope of leaky ReLU. At the kink (x = 0) there is no derivative; like the common
 * frameworks, this uses the left-hand slope alpha there.
 */
export function leakyReluDerivative(x: number, alpha: number): number {
  return x > 0 ? 1 : alpha;
}

export const ACTIVATIONS: readonly Activation[] = [
  { id: "sigmoid", label: "Sigmoid", f: sigmoid, df: sigmoidDerivative },
  { id: "tanh", label: "Tanh", f: Math.tanh, df: tanhDerivative },
  { id: "relu", label: "ReLU", f: (x) => leakyRelu(x, 0), df: (x) => leakyReluDerivative(x, 0) },
  { id: "leaky-relu", label: "Leaky ReLU", f: leakyRelu, df: leakyReluDerivative },
];
