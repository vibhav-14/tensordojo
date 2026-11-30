import { describe, expect, it } from "vitest";
import { checkUsername, type UsernameCheck } from "./index.js";

interface Case {
  input: string;
  /** The expected result for a valid input. */
  result?: UsernameCheck;
  /** Words from the message for an invalid one. */
  rule?: string;
}

describe("checkUsername", () => {
  // Catches: a handle that is not URL-safe, shadows a site route, or differs only by case
  // or surrounding spaces from someone else's.
  it.each<Case>([
    { input: "ada", result: { ok: true, username: "ada" } },
    { input: "  Ada-Lovelace99 ", result: { ok: true, username: "ada-lovelace99" } },
    { input: "a1b", result: { ok: true, username: "a1b" } },
    { input: "x".repeat(24), result: { ok: true, username: "x".repeat(24) } },
    { input: "ab", rule: "3 to 24 characters" },
    { input: "  ab  ", rule: "3 to 24 characters" },
    { input: "x".repeat(25), rule: "3 to 24 characters" },
    { input: "-ada", rule: "start and end with a letter or number" },
    { input: "ada-", rule: "start and end with a letter or number" },
    { input: "ada_l", rule: "only letters, numbers and hyphens" },
    { input: "ada l", rule: "only letters, numbers and hyphens" },
    { input: "adä", rule: "only letters, numbers and hyphens" },
    { input: "ada--l", rule: "two in a row" },
    { input: "admin", rule: "reserved" },
    { input: "Settings", rule: "reserved" },
    { input: "study-plans", rule: "reserved" },
    { input: "tensordojo", rule: "reserved" },
    { input: "undefined", rule: "reserved" },
    // Route segments of the web app, present and planned.
    ...[
      "starred",
      "study-plan",
      "plans",
      "sign-in",
      "sign-up",
      "notes",
      "submissions",
      "explore",
      "topics",
      "problem-list",
      "leaderboard",
      "profiles",
      "settings",
      "styleguide",
    ].map((input): Case => ({ input, rule: "reserved" })),
  ])("$input", ({ input, result, rule }) => {
    const checked = checkUsername(input);
    if (result) {
      expect(checked).toEqual(result);
    } else {
      expect(checked.ok).toBe(false);
      expect(checked.ok ? "" : checked.message).toContain(rule!);
    }
  });
});
