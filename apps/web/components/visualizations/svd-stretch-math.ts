// The singular value decomposition A = U Sigma V^T, read as turn, stretch, turn. A 2x2 matrix
// has a closed form that gives the two angles directly; a picture (a larger matrix) uses
// one-sided Jacobi rotations. Dropping the smallest singular values gives the closest matrix of
// lower rank, with an error read off the values that were dropped.

import { apply, type Matrix } from "./matrix-math";

/** A singular value this many times smaller than the largest is rounding noise, so it is 0. */
const RELATIVE_EPSILON = 1e-12;

export function multiply(p: Matrix, q: Matrix): Matrix {
  const first = apply(p, { x: q.a, y: q.c });
  const second = apply(p, { x: q.b, y: q.d });
  return { a: first.x, b: second.x, c: first.y, d: second.y };
}

/** Counter-clockwise by an angle in radians. */
function rotation(t: number): Matrix {
  return { a: Math.cos(t), b: -Math.sin(t), c: Math.sin(t), d: Math.cos(t) };
}

/** An angle in radians as degrees above −180 and up to 180. */
function toDegrees(t: number): number {
  const degrees = (t * 180) / Math.PI;
  return degrees - 360 * Math.ceil((degrees - 180) / 360);
}

export interface Svd2 {
  /** Orthogonal: a rotation, after a flip of the second axis when det A < 0. */
  u: Matrix;
  /** The singular values, largest first, never negative. */
  sigma: [number, number];
  /** Always a plain rotation. */
  vt: Matrix;
  /** The turns made by V^T and by U, in degrees, counter-clockwise. */
  vtDegrees: number;
  uDegrees: number;
  /** Whether U flips the plane over before it turns it. */
  flips: boolean;
}

/**
 * Every 2x2 matrix is a rotation-and-scaling part [[e, −h], [h, e]] plus a reflection-and-scaling
 * part [[f, g], [g, −f]]. The singular values are the sum and the difference of the two parts'
 * sizes, and the turns come from the parts' angles.
 */
export function svd2(m: Matrix): Svd2 {
  const e = (m.a + m.d) / 2;
  const f = (m.a - m.d) / 2;
  const g = (m.c + m.b) / 2;
  const h = (m.c - m.b) / 2;
  const turnSize = Math.hypot(e, h);
  const flipSize = Math.hypot(f, g);
  const largest = turnSize + flipSize;
  const isNoise = (size: number) => size <= largest * RELATIVE_EPSILON;

  let flipAngle = Math.atan2(g, f);
  let turnAngle = Math.atan2(h, e);
  // Equal singular values leave the axes free. Taking the angles equal puts them at V = I.
  if (isNoise(flipSize)) flipAngle = turnAngle;
  if (isNoise(turnSize)) turnAngle = flipAngle;

  let vAngle = (turnAngle - flipAngle) / 2;
  let uAngle = (turnAngle + flipAngle) / 2;
  // (u, v) and (−u, −v) are the same pair; choose the one whose first v points right.
  if (Math.cos(vAngle) < 0) {
    vAngle += Math.PI;
    uAngle += Math.PI;
  }

  const second = turnSize - flipSize;
  const flips = !isNoise(Math.abs(second)) && second < 0;
  const turn = rotation(uAngle);
  return {
    u: flips ? { a: turn.a, b: -turn.b, c: turn.c, d: -turn.d } : turn,
    sigma: [largest, isNoise(Math.abs(second)) ? 0 : Math.abs(second)],
    vt: rotation(vAngle),
    vtDegrees: toDegrees(vAngle),
    uDegrees: toDegrees(uAngle),
    flips,
  };
}

/** The best approximation of rank at most `rank`: sigma2 is kept only at rank 2. */
export function truncate(svd: Svd2, rank: 1 | 2): Svd2 {
  return rank === 2 ? svd : { ...svd, sigma: [svd.sigma[0], 0] };
}

/** What has been applied after each step: nothing, V^T, Sigma V^T, then U Sigma V^T. */
export function stages({ u, sigma, vt }: Svd2): [Matrix, Matrix, Matrix, Matrix] {
  const stretched = multiply({ a: sigma[0], b: 0, c: 0, d: sigma[1] }, vt);
  return [{ a: 1, b: 0, c: 0, d: 1 }, vt, stretched, multiply(u, stretched)];
}

/** sigma1 / sigma2: infinite for a singular matrix, and undefined (null) for the zero matrix. */
export function conditionNumber([first, second]: [number, number]): number | null {
  if (first === 0) return null;
  return second === 0 ? Infinity : first / second;
}

export interface SvdTerm {
  sigma: number;
  u: number[];
  v: number[];
}

const JACOBI_SWEEPS = 60;
const JACOBI_TOLERANCE = 1e-14;

const dotOf = (p: readonly number[], q: readonly number[]) =>
  p.reduce((sum, value, i) => sum + value * q[i]!, 0);

/**
 * The terms sigma_i u_i v_i^T of any matrix (rows of numbers), largest first, zero terms left
 * out. One-sided Jacobi: rotate pairs of columns until all are perpendicular; their lengths are
 * then the singular values, and the rotations collected along the way are V.
 */
export function svdTerms(rows: readonly (readonly number[])[]): SvdTerm[] {
  const n = rows[0]?.length ?? 0;
  const columns = Array.from({ length: n }, (_, j) => rows.map((row) => row[j]!));
  const v = Array.from({ length: n }, (_, j) => Array.from({ length: n }, (_, i) => +(i === j)));
  const rotate = (p: number[], q: number[], cos: number, sin: number) => {
    for (let i = 0; i < p.length; i++) {
      const x = p[i]!;
      const y = q[i]!;
      p[i] = cos * x - sin * y;
      q[i] = sin * x + cos * y;
    }
  };

  for (let sweep = 0, rotated = true; rotated && sweep < JACOBI_SWEEPS; sweep++) {
    rotated = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const p = columns[i]!;
        const q = columns[j]!;
        const pp = dotOf(p, p);
        const qq = dotOf(q, q);
        const pq = dotOf(p, q);
        if (Math.abs(pq) <= JACOBI_TOLERANCE * Math.sqrt(pp * qq)) continue;
        rotated = true;
        const zeta = (qq - pp) / (2 * pq);
        const tan = (zeta >= 0 ? 1 : -1) / (Math.abs(zeta) + Math.hypot(1, zeta));
        const cos = 1 / Math.hypot(1, tan);
        rotate(p, q, cos, cos * tan);
        rotate(v[i]!, v[j]!, cos, cos * tan);
      }
    }
  }

  const terms = columns.map((column, j) => ({
    sigma: Math.sqrt(dotOf(column, column)),
    column,
    v: v[j]!,
  }));
  terms.sort((a, b) => b.sigma - a.sigma);
  const floor = (terms[0]?.sigma ?? 0) * RELATIVE_EPSILON;
  return terms
    .filter(({ sigma }) => sigma > floor)
    .map(({ sigma, column, v: right }) => ({ sigma, u: column.map((x) => x / sigma), v: right }));
}

/** The sum of the terms, as rows. */
export function sumTerms(terms: readonly SvdTerm[], height: number, width: number): number[][] {
  return Array.from({ length: height }, (_, i) =>
    Array.from({ length: width }, (_, j) =>
      terms.reduce((sum, { sigma, u, v }) => sum + sigma * u[i]! * v[j]!, 0),
    ),
  );
}

/** The share of the squared Frobenius size held by the first `rank` terms, from 0 to 1. */
export function energyKept(terms: readonly SvdTerm[], rank: number): number {
  const energy = (list: readonly SvdTerm[]) => list.reduce((sum, t) => sum + t.sigma * t.sigma, 0);
  return energy(terms.slice(0, rank)) / energy(terms);
}

/** Numbers stored by rank-k factors of an m by n matrix: k columns of U and V and k sigmas. */
export const factorSize = (rank: number, height: number, width: number) =>
  rank * (height + width + 1);
