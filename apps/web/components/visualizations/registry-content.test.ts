// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { VISUALIZATION_KEYS } from "./registry";

const PROBLEMS_DIR = join(import.meta.dirname, "../../../../content/problems");

/** Every non-null `visualization:` value in content/problems/*\/problem.yaml, by slug. */
function contentKeys(): { slug: string; key: string }[] {
  return readdirSync(PROBLEMS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const yaml = readFileSync(join(PROBLEMS_DIR, entry.name, "problem.yaml"), "utf8");
      const key = /^visualization:\s*(\S+)\s*$/m.exec(yaml)?.[1];
      return key && key !== "null" ? [{ slug: entry.name, key }] : [];
    });
}

describe("visualisation keys in content", () => {
  // Catches: content naming a visualisation the web app does not ship, which would silently
  // show nothing. Registered keys no problem uses yet (gradient-descent-path) are allowed.
  it("registers every key that content names", () => {
    const used = contentKeys();
    expect(
      used.length,
      "content names no visualisation, so this test checks nothing",
    ).toBeGreaterThan(0);
    for (const { slug, key } of used) {
      expect(VISUALIZATION_KEYS, `${slug} names ${key}`).toContain(key);
    }
  });
});
