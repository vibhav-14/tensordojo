import { describe, expect, it } from "vitest";
import { findMismatch, formatRelativeTime, formatValue } from "./format";

describe("formatValue", () => {
  // Catches: matrices printed one number per line, unreadable in a small panel.
  it("keeps flat arrays on one line and puts each matrix row on its own line", () => {
    expect(
      formatValue({
        x: [
          [1, 2],
          [3, 4],
        ],
        k: 2,
      }),
    ).toBe('{\n  "x": [\n    [1, 2],\n    [3, 4]\n  ],\n  "k": 2\n}');
  });
});

describe("findMismatch", () => {
  // Catches: float noise flagged as a mismatch, or a real difference not flagged.
  it.each([
    ["differing numbers", 0.5, 0.25, { kind: "scalar", differs: true }],
    ["numbers equal up to float noise", 0.1 + 0.2, 0.3, { kind: "scalar", differs: false }],
    ["flat arrays", [1, 2, 3, 4], [1, 9, 3, 0], { kind: "flat", indices: [1, 3] }],
    ["arrays of different length", [1, 2], [1, 2, 3], { kind: "none" }],
    ["nested lists", [[1], [2]], [[1], [3]], { kind: "none" }],
    ["a scalar against an array", 1, [1], { kind: "none" }],
  ])("%s", (_label, expected, actual, mismatch) => {
    expect(findMismatch(expected, actual)).toEqual(mismatch);
  });
});

describe("formatRelativeTime", () => {
  const now = Date.parse("2026-01-10T12:00:00Z");

  it.each([
    ["2026-01-10T11:59:30Z", "just now"],
    ["2026-01-10T11:55:00Z", "5 minutes ago"],
    ["2026-01-10T09:00:00Z", "3 hours ago"],
    ["2026-01-09T12:00:00Z", "yesterday"],
  ])("%s reads as %s", (iso, text) => {
    expect(formatRelativeTime(iso, now)).toBe(text);
  });
});

describe("formatValue depth guard", () => {
  // Catches: a deeply nested result (user code can return anything) overflowing the stack.
  it("stops at a safe depth instead of recursing 10,000 levels", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 10_000; i++) deep = [deep, 2];
    const text = formatValue(deep);
    expect(text).toContain("[…]");
    expect(text.length).toBeLessThan(20_000);
  });
});
