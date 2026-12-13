const INDENT = "  ";
/** Deeper than any real answer; user code can return anything, so recursion stops here. */
const MAX_DEPTH = 64;

const isPrimitive = (value: unknown) => value === null || typeof value !== "object";

/**
 * JSON with short arrays kept on one line, so a matrix reads as rows instead of one number per
 * line the way JSON.stringify(value, null, 2) prints it. Nesting past MAX_DEPTH prints as
 * `[…]` or `{…}`.
 */
export function formatValue(value: unknown, indent = "", depth = 0): string {
  const inner = indent + INDENT;
  if (Array.isArray(value)) {
    if (depth >= MAX_DEPTH) return "[…]";
    if (value.every(isPrimitive)) return `[${value.map((v) => formatValue(v)).join(", ")}]`;
    const items = value.map((v) => inner + formatValue(v, inner, depth + 1));
    return `[\n${items.join(",\n")}\n${indent}]`;
  }
  if (value !== null && typeof value === "object") {
    if (depth >= MAX_DEPTH) return "{…}";
    const entries = Object.entries(value);
    if (entries.length === 0) return "{}";
    const lines = entries.map(
      ([k, v]) => `${inner}${JSON.stringify(k)}: ${formatValue(v, inner, depth + 1)}`,
    );
    return `{\n${lines.join(",\n")}\n${indent}}`;
  }
  return JSON.stringify(value) ?? String(value);
}

// Loose on purpose: this only decides what to highlight, the judge decides pass or fail.
const REL_TOLERANCE = 1e-6;
const ABS_TOLERANCE = 1e-9;

function sameValue(a: unknown, b: unknown): boolean {
  if (typeof a === "number" && typeof b === "number") {
    return Math.abs(a - b) <= ABS_TOLERANCE + REL_TOLERANCE * Math.abs(b);
  }
  return Object.is(a, b);
}

export type Mismatch =
  { kind: "scalar"; differs: boolean } | { kind: "flat"; indices: number[] } | { kind: "none" };

/**
 * Which parts of `actual` differ from `expected`, for the simple shapes worth highlighting:
 * two numbers, or two flat arrays of the same length. Anything else (nested lists, a shape
 * mismatch) is left to the side-by-side view.
 */
export function findMismatch(expected: unknown, actual: unknown): Mismatch {
  if (typeof expected === "number" && typeof actual === "number") {
    return { kind: "scalar", differs: !sameValue(actual, expected) };
  }
  if (
    Array.isArray(expected) &&
    Array.isArray(actual) &&
    expected.length === actual.length &&
    expected.every(isPrimitive) &&
    actual.every(isPrimitive)
  ) {
    const indices = actual.flatMap((v, i) => (sameValue(v, expected[i]) ? [] : [i]));
    return { kind: "flat", indices };
  }
  return { kind: "none" };
}

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "just now", "5 minutes ago", "yesterday". */
export function formatRelativeTime(iso: string, now = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < MINUTE) return "just now";
  if (abs < HOUR) return relative.format(Math.round(seconds / MINUTE), "minute");
  if (abs < DAY) return relative.format(Math.round(seconds / HOUR), "hour");
  return relative.format(Math.round(seconds / DAY), "day");
}

/** A program case's stdin, from its `{ stdin }` inputs. */
export function stdinOf(inputs: Record<string, unknown> | null): string {
  return typeof inputs?.stdin === "string" ? inputs.stdin : "";
}

/** Program output as shown: the text itself, or a note when there is none. */
export function outputText(value: unknown): string {
  if (typeof value !== "string") return "(no output)";
  return value === "" ? "(empty)" : value;
}
