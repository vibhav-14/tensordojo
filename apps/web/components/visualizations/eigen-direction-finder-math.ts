// A unit vector x turned around the circle while a 2x2 matrix A acts on it. x is an eigenvector
// when A x stays on x's own line; power iteration gets there by applying A and rescaling, over
// and over. Eigenvalues are the roots of the characteristic polynomial
// p(lambda) = lambda^2 - trace * lambda + det.

import { apply, determinant, type Matrix, type Vec } from "./matrix-math";

/** Below this a length counts as zero, so rounding noise is not read as a direction. */
const EPSILON = 1e-9;
/** Within this many degrees of its own line, x is close to an eigen-direction. */
const NEAR_DEGREES = 2;

export function unitVector(degrees: number): Vec {
  const t = (degrees * Math.PI) / 180;
  return { x: Math.cos(t), y: Math.sin(t) };
}

/** The direction of a non-zero vector in degrees, from 0 up to but not including 360. */
export function directionDegrees(v: Vec): number {
  return ((Math.atan2(v.y, v.x) * 180) / Math.PI + 360) % 360;
}

export type Alignment =
  /** A x = 0: x is an eigenvector with eigenvalue 0. */
  | "zero"
  /** A x is on x's line: x is an eigenvector. */
  | "eigen"
  /** A x is a degree or two off x's line. */
  | "near"
  | "turned";

export interface Probe {
  x: Vec;
  /** A x. */
  image: Vec;
  /** How many times as long A x is as x. */
  stretch: number;
  /** The angle from x to A x in degrees, 0 to 180, or null when A x = 0 has no direction. */
  turn: number | null;
  /** x . A x, the Rayleigh quotient: the eigenvalue itself when x is an eigenvector. */
  rayleigh: number;
  alignment: Alignment;
}

export function probe(m: Matrix, degrees: number): Probe {
  const x = unitVector(degrees);
  const image = apply(m, x);
  const stretch = Math.hypot(image.x, image.y);
  const rayleigh = x.x * image.x + x.y * image.y;
  if (stretch < EPSILON) {
    return { x, image, stretch, turn: null, rayleigh, alignment: "zero" };
  }
  // The part of A x across x's line; atan2 stays accurate for tiny angles, where acos does not.
  const across = Math.abs(x.x * image.y - x.y * image.x);
  const turn = (Math.atan2(across, rayleigh) * 180) / Math.PI;
  const offLine = Math.min(turn, 180 - turn);
  const alignment = across < EPSILON ? "eigen" : offLine <= NEAR_DEGREES ? "near" : "turned";
  return { x, image, stretch, turn, rayleigh, alignment };
}

/** One step of power iteration, A x / |A x| as a direction, or null when A x = 0. */
export function iterate(m: Matrix, degrees: number): number | null {
  const { image, alignment } = probe(m, degrees);
  return alignment === "zero" ? null : directionDegrees(image);
}

export function characteristicPolynomial(m: Matrix, lambda: number): number {
  return lambda * lambda - (m.a + m.d) * lambda + determinant(m);
}

export const isSymmetric = (m: Matrix) => m.b === m.c;
