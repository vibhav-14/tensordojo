/** A seeded source of randomness. Every random draw in a sim goes through one of these. */
export interface Rng {
  /** Uniform in [0, 1). */
  next(): number;
  /** Standard normal, mean 0 and standard deviation 1. */
  normal(): number;
}

/**
 * mulberry32: a 32-bit state, full-period generator. Small and fast, and plenty for noise in a
 * teaching sim; not for cryptography. Normals come from Box-Muller with both outputs used, so
 * one normal costs one uniform on average.
 */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  let spare: number | undefined;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => {
    if (spare !== undefined) {
      const value = spare;
      spare = undefined;
      return value;
    }
    // 1 - u keeps the logarithm's argument in (0, 1].
    const radius = Math.sqrt(-2 * Math.log(1 - next()));
    const angle = 2 * Math.PI * next();
    spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
  return { next, normal };
}
