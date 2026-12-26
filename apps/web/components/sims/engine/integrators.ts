/** dx/dt = f(x) for a state packed as a flat array. Inputs are held constant over a step. */
export type Derivative = (x: readonly number[]) => number[];

export type Integrator = "rk4" | "semi-implicit-euler";

const axpy = (x: readonly number[], k: readonly number[], h: number) =>
  x.map((xi, i) => xi + h * k[i]!);

/** Classic fourth-order Runge-Kutta: local error O(dt^5), global O(dt^4). */
export function rk4(f: Derivative, x: readonly number[], dt: number): number[] {
  const k1 = f(x);
  const k2 = f(axpy(x, k1, dt / 2));
  const k3 = f(axpy(x, k2, dt / 2));
  const k4 = f(axpy(x, k3, dt));
  return x.map((xi, i) => xi + (dt / 6) * (k1[i]! + 2 * k2[i]! + 2 * k3[i]! + k4[i]!));
}

/**
 * Semi-implicit (symplectic) Euler for a state laid out as [positions..., velocities...] with
 * `split` positions: velocities step first from the current accelerations, then positions step
 * with the new velocities. First order, but it keeps energy bounded on oscillators where explicit
 * Euler spirals out.
 */
export function semiImplicitEuler(
  f: Derivative,
  x: readonly number[],
  dt: number,
  split: number,
): number[] {
  const a = f(x);
  const next = x.map((xi, i) => (i < split ? xi : xi + dt * a[i]!));
  const v = f(next);
  return next.map((xi, i) => (i < split ? xi + dt * v[i]! : xi));
}

/** One step with the chosen integrator. */
export function integrate(
  method: Integrator,
  f: Derivative,
  x: readonly number[],
  dt: number,
  split: number,
): number[] {
  return method === "rk4" ? rk4(f, x, dt) : semiImplicitEuler(f, x, dt, split);
}
