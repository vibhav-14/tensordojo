/** Round steps people read easily: 1, 2 or 5 times a power of ten. */
function niceStep(rough: number): number {
  const power = 10 ** Math.floor(Math.log10(rough));
  const factor = rough / power;
  return power * (factor <= 1 ? 1 : factor <= 2 ? 2 : factor <= 5 ? 5 : 10);
}

/** Roughly how many gridlines an axis gets. */
const TICKS = 4;

/**
 * An axis that holds all of [low, high] and starts and ends on a tick. It is at least `minSpan`
 * tall, so a flat signal's last digits are not blown up to fill the plot.
 */
export function niceAxis(low: number, high: number, minSpan: number): number[] {
  const slack = Math.max(0, minSpan - (high - low)) / 2;
  const [from, to] = [low - slack, high + slack];
  const step = niceStep((to - from) / TICKS);
  const first = Math.floor(from / step);
  const last = Math.ceil(to / step);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

/** The time window a rolling plot shows: from zero until it is full, then the last `seconds`. */
export const rollingWindow = (now: number, seconds: number): [number, number] => [
  Math.max(0, now - seconds),
  Math.max(seconds, now),
];

/** Smallest and largest finite value, or null when there is none. */
export function extent(values: Iterable<number>): [number, number] | null {
  let low = Infinity;
  let high = -Infinity;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  return low <= high ? [low, high] : null;
}
