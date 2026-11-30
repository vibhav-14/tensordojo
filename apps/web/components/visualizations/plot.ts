// Small helpers for drawing functions into an SVG viewBox. No chart library: each widget is a
// few lines, curves and labels, and owns its own layout.

export type Scale = (value: number) => number;

/** Maps [d0, d1] onto [r0, r1] linearly. Flip the range for y, since SVG y grows downwards. */
export function linearScale([d0, d1]: [number, number], [r0, r1]: [number, number]): Scale {
  return (value) => r0 + ((value - d0) / (d1 - d0)) * (r1 - r0);
}

/** An SVG path through f sampled at `samples` evenly spaced x values across the domain. */
export function functionPath(
  f: (x: number) => number,
  [x0, x1]: [number, number],
  samples: number,
  sx: Scale,
  sy: Scale,
): string {
  const points: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const x = x0 + ((x1 - x0) * i) / samples;
    points.push(`${i === 0 ? "M" : "L"}${round(sx(x))} ${round(sy(f(x)))}`);
  }
  return points.join(" ");
}

/** Rounds to 0.01 so path strings stay short; finer than a pixel at any zoom we draw at. */
export const round = (value: number) => Math.round(value * 100) / 100;

/** A number for people: fixed decimals, a real minus sign, and words for NaN and infinity. */
export function formatNumber(value: number, digits = 3): string {
  if (Number.isNaN(value)) return "NaN";
  if (value === Infinity) return "Infinity";
  if (value === -Infinity) return "−Infinity";
  const fixed = Math.abs(value) >= 1e6 ? value.toExponential(2) : value.toFixed(digits);
  // -0.000 reads as a sign error; show it as 0.
  return (Number(fixed) === 0 ? Math.abs(Number(fixed)).toFixed(digits) : fixed).replace("-", "−");
}
