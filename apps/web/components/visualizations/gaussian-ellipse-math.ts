export type Gaussian = { mx: number; my: number; sx: number; sy: number; rho: number };

// Positive scales and |rho| < 1 give a nonsingular Cholesky factor.
// Map both the standard normal draws and its circular contours through it.
export function gaussian({ mx, my, sx, sy, rho }: Gaussian) {
  const xx = sx * sx,
    yy = sy * sy,
    xy = rho * sx * sy;
  const spread = sy * Math.sqrt(1 - rho * rho);
  const transform = (u: number, v: number) =>
    [mx + sx * u, my + rho * sy * u + spread * v] as const;
  return { xx, yy, xy, determinant: xx * yy - xy * xy, transform };
}

export function normalPairs(seed: number, count: number) {
  let state = seed;
  function uniform() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state + 0.5) / 2 ** 32;
  }
  return Array.from({ length: count }, () => {
    const radius = Math.sqrt(-2 * Math.log(uniform()));
    const theta = 2 * Math.PI * uniform();
    return [radius * Math.cos(theta), radius * Math.sin(theta)] as const;
  });
}
