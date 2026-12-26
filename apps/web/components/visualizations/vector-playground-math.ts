// Vector arithmetic in the plane, read as geometry: sums and differences as arrows placed tip to
// tail, the dot product as |u| |v| cos(angle), and projection as the shadow one vector casts on
// the line of the other.

import type { Vec } from "./matrix-math";

/** Below this a length counts as zero, so a zero vector has no direction to measure. */
const EPSILON = 1e-9;

export const add = (u: Vec, v: Vec): Vec => ({ x: u.x + v.x, y: u.y + v.y });
export const subtract = (u: Vec, v: Vec): Vec => ({ x: u.x - v.x, y: u.y - v.y });
export const scale = (c: number, v: Vec): Vec => ({ x: c * v.x, y: c * v.y });
export const dot = (u: Vec, v: Vec): number => u.x * v.x + u.y * v.y;

/** The three norms the lab draws unit balls for. */
export type NormKind = "l1" | "l2" | "linf";

export function norm(v: Vec, kind: NormKind): number {
  switch (kind) {
    case "l1":
      return Math.abs(v.x) + Math.abs(v.y);
    case "l2":
      return Math.hypot(v.x, v.y);
    case "linf":
      return Math.max(Math.abs(v.x), Math.abs(v.y));
  }
}

/** The angle between u and v in degrees, from 0 to 180, or null when either is the zero vector. */
export function angleDegrees(u: Vec, v: Vec): number | null {
  const [first, second] = [norm(u, "l2"), norm(v, "l2")];
  if (first < EPSILON || second < EPSILON) return null;
  // Rounding can push the cosine a hair past ±1, where acos is NaN.
  const cos = Math.max(-1, Math.min(1, dot(u, v) / (first * second)));
  return (Math.acos(cos) * 180) / Math.PI;
}

export interface Projection {
  /** The signed length of the shadow along v's direction. */
  scalar: number;
  /** The shadow itself: the point on v's line closest to u. */
  vector: Vec;
  /** What is left over, u minus its shadow, which is perpendicular to v. */
  residual: Vec;
}

/** u projected onto the line through v, or null when v is the zero vector and has no line. */
export function project(u: Vec, v: Vec): Projection | null {
  if (norm(v, "l2") < EPSILON) return null;
  const vv = dot(v, v);
  const vector = scale(dot(u, v) / vv, v);
  return { scalar: dot(u, v) / Math.sqrt(vv), vector, residual: subtract(u, vector) };
}
