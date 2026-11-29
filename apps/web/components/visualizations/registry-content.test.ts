// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { VISUALIZATION_KEYS } from "./registry";

const PROBLEMS_DIR = join(import.meta.dirname, "../../../../content/problems");

/** The `visualization:` value of a problem.yaml, or null when it is null or absent. */
function visualizationKey(yaml: string): string | null {
  // Plain, "double" or 'single' quoted, as YAML allows.
  const value = /^visualization:\s*(["']?)([^"'\s]+)\1\s*$/m.exec(yaml)?.[2];
  return value && value !== "null" ? value : null;
}

/** Every non-null `visualization:` value in content/problems/*\/problem.yaml, by slug. */
function contentKeys(): { slug: string; key: string }[] {
  return readdirSync(PROBLEMS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const yaml = readFileSync(join(PROBLEMS_DIR, entry.name, "problem.yaml"), "utf8");
      const key = visualizationKey(yaml);
      return key ? [{ slug: entry.name, key }] : [];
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

  // Catches: a key written in quotes (valid YAML, and what the content guide asks for any value
  // with special characters) slipping past this check with its quotes attached.
  it.each([
    ["visualization: softmax-temperature", "softmax-temperature"],
    ['visualization: "softmax-temperature"', "softmax-temperature"],
    ["visualization: 'softmax-temperature'", "softmax-temperature"],
    ["visualization: null", null],
    ["title: no visualization line", null],
  ])("reads %s as %s", (line, key) => {
    expect(visualizationKey(`slug: x\n${line}\nrelated: []\n`)).toBe(key);
  });
});
