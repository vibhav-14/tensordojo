// A 2x2 matrix acting on the plane. Its columns are where the basis vectors land, its
// determinant is the signed area the unit square becomes, and its real eigenvectors are the
// directions it only stretches. Eigenvalues come from the characteristic polynomial
// lambda^2 - trace * lambda + det = 0.

/** The matrix [[a, b], [c, d]]: first column (a, c), second column (b, d). */
export interface Matrix {
  a: number;
  b: number;
  c: number;
  d: number;
}

export interface Vec {
  x: number;
  y: number;
}

/** Below this a value counts as zero, so rounding noise does not invent a direction. */
const EPSILON = 1e-9;

export function apply(m: Matrix, v: Vec): Vec {
  return { x: m.a * v.x + m.b * v.y, y: m.c * v.x + m.d * v.y };
}

export function determinant(m: Matrix): number {
  return m.a * m.d - m.b * m.c;
}

/** v scaled to length 1 and pointing right (or up, when vertical), so a direction reads one way. */
function unitDirection(v: Vec): Vec {
  const flip = v.x < -EPSILON || (Math.abs(v.x) <= EPSILON && v.y < 0) ? -1 : 1;
  const length = Math.hypot(v.x, v.y) * flip;
  return { x: v.x / length + 0, y: v.y / length + 0 };
}

export type Eigen =
  /** Complex pair re ± im i: no real direction is kept (a rotation part). */
  | { kind: "complex"; re: number; im: number }
  /** A multiple of the identity: every direction is an eigenvector. */
  | { kind: "scalar"; value: number }
  /** One or two real eigenvalues, each with a unit eigenvector. */
  | { kind: "real"; pairs: { value: number; vector: Vec }[] };

/** A unit vector v with (m - lambda I) v = 0, assuming m is not a multiple of the identity. */
function eigenvector(m: Matrix, lambda: number): Vec {
  // Each row of (m - lambda I) is orthogonal to v; use the row with the larger entries.
  const row1 = { x: m.a - lambda, y: m.b };
  const row2 = { x: m.c, y: m.d - lambda };
  const row = Math.hypot(row1.x, row1.y) >= Math.hypot(row2.x, row2.y) ? row1 : row2;
  return unitDirection({ x: -row.y, y: row.x });
}

export function eigen(m: Matrix): Eigen {
  const trace = m.a + m.d;
  // trace^2 - 4 det, written so that rounding is relative to the entries it comes from. When
  // b = c both terms are at least 0, so a symmetric matrix is never complex or defective.
  const gap = (m.a - m.d) ** 2;
  const mixed = 4 * m.b * m.c;
  const disc = gap + mixed;
  const noise = EPSILON * (gap + Math.abs(mixed));
  if (disc < -noise) return { kind: "complex", re: trace / 2, im: Math.sqrt(-disc) / 2 };
  if (Math.abs(m.b) < EPSILON && Math.abs(m.c) < EPSILON && Math.abs(m.a - m.d) < EPSILON) {
    return { kind: "scalar", value: m.a };
  }
  if (Math.abs(disc) <= noise) {
    // A repeated eigenvalue of a non-scalar matrix (a shear) keeps a single direction.
    const value = trace / 2;
    return { kind: "real", pairs: [{ value, vector: eigenvector(m, value) }] };
  }
  const root = Math.sqrt(disc);
  return {
    kind: "real",
    pairs: [(trace + root) / 2, (trace - root) / 2].map((value) => ({
      value,
      vector: eigenvector(m, value),
    })),
  };
}

/** How the unit square comes out: flattened (area 0), kept the same way round, or flipped. */
export type Orientation = "flat" | "kept" | "flipped";

/** One reading of the determinant's sign, so the colour and the description cannot disagree. */
export function orientation(det: number): Orientation {
  if (Math.abs(det) < EPSILON) return "flat";
  return det > 0 ? "kept" : "flipped";
}

/** Snaps a value to the editing grid, so dragged and typed matrices hold tidy numbers. */
export function snap(value: number, step: number): number {
  const snapped = Math.round(value / step) * step;
  // Clears float noise such as 0.30000000000000004 and turns -0 into 0.
  return Number(snapped.toFixed(6)) + 0;
}
