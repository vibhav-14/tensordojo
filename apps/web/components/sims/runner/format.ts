import { formatNumber } from "@/components/visualizations/plot";

const DEGREES = 180 / Math.PI;
/** Multiplies radians for display; the sims themselves only use radians. */
export const DEGREES_PER_RADIAN = DEGREES;
export const radians = (degrees: number) => degrees / DEGREES;

/** Values with their unit; a missing value (NaN) reads as a dash. */
const withUnit =
  (unit: string, digits: number, scale = 1) =>
  (value: number) =>
    Number.isNaN(value) ? "–" : `${formatNumber(value * scale, digits)}${unit}`;

export const metres = withUnit(" m", 2);
export const degrees = withUnit("°", 1, DEGREES);
export const degreesPerSecond = withUnit("°/s", 1, DEGREES);
export const newtons = withUnit(" N", 1);
export const newtonMetres = withUnit(" N·m", 2);
export const seconds = withUnit(" s", 2);
export const milliseconds = withUnit(" ms", 0, 1000);
export const percent = withUnit(" %", 0, 100);
export const plain = (digits: number) => withUnit("", digits);
