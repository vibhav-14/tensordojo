// Problem-of-the-day selection: a pure function of the UTC date and the candidate count, so
// every API process (and every restart) picks the same problem for the same day.

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/** 32-bit FNV-1a of the string's UTF-16 code units (dates are ASCII, so these are bytes). */
export function fnv1a32(text: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return hash >>> 0;
}

/** The UTC calendar day of `at` as YYYY-MM-DD. */
export function utcDate(at: Date): string {
  return at.toISOString().slice(0, 10);
}

/** Which of `count` candidates (ordered by slug) is the problem of `date`. */
export function potdIndex(date: string, count: number): number {
  return fnv1a32(date) % count;
}
