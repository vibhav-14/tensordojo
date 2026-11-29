// Gradient descent on the bowl f(x, y) = (a x^2 + b y^2) / 2. The gradient is (a x, b y), so
// one step multiplies x by (1 - lr a) and y by (1 - lr b). That makes every outcome exact:
// the path converges when both factors lie strictly between -1 and 1, i.e. lr < 2 / max(a, b).

export interface Point {
  x: number;
  y: number;
}

export interface Bowl {
  /** Curvature along x. */
  a: number;
  /** Curvature along y. */
  b: number;
}

/** A bowl four times steeper along y than x, so a too-large step shows up as a y zig-zag. */
export const DEFAULT_BOWL: Bowl = { a: 1, b: 4 };

export function bowlLoss(p: Point, bowl: Bowl): number {
  return (bowl.a * p.x * p.x + bowl.b * p.y * p.y) / 2;
}

export function bowlGradient(p: Point, bowl: Bowl): Point {
  return { x: bowl.a * p.x, y: bowl.b * p.y };
}

export function gradientStep(p: Point, learningRate: number, bowl: Bowl): Point {
  const g = bowlGradient(p, bowl);
  return { x: p.x - learningRate * g.x, y: p.y - learningRate * g.y };
}

/** The start point followed by `steps` gradient steps. */
export function descentPath(
  start: Point,
  learningRate: number,
  steps: number,
  bowl: Bowl,
): Point[] {
  const path = [start];
  for (let i = 0; i < steps; i++) path.push(gradientStep(path[i]!, learningRate, bowl));
  return path;
}

/**
 * What a learning rate does on this bowl, from the steepest direction's factor 1 - lr * max(a, b):
 * - smooth: factor in [0, 1), every step moves straight downhill;
 * - zigzag: factor in (-1, 0), steps overshoot the valley floor but still shrink;
 * - bounce: factor exactly -1, the point jumps between the same two heights forever;
 * - diverge: factor below -1, every step lands higher than the last.
 */
export type Regime = "smooth" | "zigzag" | "bounce" | "diverge";

export function learningRateRegime(learningRate: number, bowl: Bowl): Regime {
  const factor = 1 - learningRate * Math.max(bowl.a, bowl.b);
  if (factor >= 0) return "smooth";
  if (factor > -1) return "zigzag";
  if (factor === -1) return "bounce";
  return "diverge";
}
