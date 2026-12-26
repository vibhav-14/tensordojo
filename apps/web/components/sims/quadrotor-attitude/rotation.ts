import type { Vec3 } from "../engine/faults";

/** A unit quaternion (w, x, y, z) that rotates body vectors into the world. */
export type Quaternion = readonly [w: number, x: number, y: number, z: number];

export const cross = ([ax, ay, az]: Vec3, [bx, by, bz]: Vec3): Vec3 => [
  ay * bz - az * by,
  az * bx - ax * bz,
  ax * by - ay * bx,
];

export function multiply([aw, ax, ay, az]: Quaternion, [bw, bx, by, bz]: Quaternion): Quaternion {
  return [
    aw * bw - ax * bx - ay * by - az * bz,
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
  ];
}

export const conjugate = ([w, x, y, z]: Quaternion): Quaternion => [w, -x, -y, -z];

export function normalize([w, x, y, z]: Quaternion): Quaternion {
  const n = Math.hypot(w, x, y, z);
  return [w / n, x / n, y / n, z / n];
}

/** q v q*: a body vector in world axes. With `conjugate(q)`, a world vector in body axes. */
export function rotate([w, x, y, z]: Quaternion, v: Vec3): Vec3 {
  const u: Vec3 = [x, y, z];
  const t = cross(u, v).map((c) => 2 * c) as unknown as Vec3;
  const c = cross(u, t);
  return [v[0] + w * t[0] + c[0], v[1] + w * t[1] + c[1], v[2] + w * t[2] + c[2]];
}

/** Z-Y-X (yaw, then pitch, then roll) Euler angles to a quaternion. */
export function fromEuler(roll: number, pitch: number, yaw: number): Quaternion {
  const half = (angle: number) => [Math.cos(angle / 2), Math.sin(angle / 2)] as const;
  const [cr, sr] = half(roll);
  const [cp, sp] = half(pitch);
  const [cy, sy] = half(yaw);
  return multiply(multiply([cy, 0, 0, sy], [cp, 0, sp, 0]), [cr, sr, 0, 0]);
}

/** The inverse of `fromEuler`. */
export function toEuler([w, x, y, z]: Quaternion): { roll: number; pitch: number; yaw: number } {
  return {
    roll: Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)),
    pitch: Math.asin(Math.min(1, Math.max(-1, 2 * (w * y - z * x)))),
    yaw: Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)),
  };
}
