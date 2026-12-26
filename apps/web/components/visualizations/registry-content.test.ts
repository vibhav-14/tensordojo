// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { VISUALIZATION_KEYS } from "./registry";

const CONTENT_DIR = join(import.meta.dirname, "../../../../content");
const PROBLEMS_DIR = join(CONTENT_DIR, "problems");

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

/** The keys of content/labs/labs.yaml, in order. */
const labKeys = () =>
  Array.from(
    readFileSync(join(CONTENT_DIR, "labs/labs.yaml"), "utf8").matchAll(/^- key: (\S+)\s*$/gm),
    ([, key]) => key!,
  );

/** The lab keys each lesson embeds in a ```lab block, by path. */
function lessonKeys(): { lesson: string; key: string }[] {
  const courses = join(CONTENT_DIR, "courses");
  return readdirSync(courses, { recursive: true, encoding: "utf8" })
    .filter((path) => path.endsWith(".md"))
    .flatMap((lesson) =>
      Array.from(
        readFileSync(join(courses, lesson), "utf8").matchAll(/^```lab\s+key: (\S+)\s/gm),
        ([, key]) => ({ lesson, key: key! }),
      ),
    );
}

describe("visualisation keys in content", () => {
  // Catches: a lab listed on /labs, or embedded in a lesson, that the web app does not ship.
  it("registers every lab, and lists every lab a lesson embeds", () => {
    const labs = labKeys();
    const lessons = lessonKeys();
    expect(labs.length, "no lab found, so this test checks nothing").toBeGreaterThan(0);
    expect(lessons.length, "no lesson embeds a lab, so this checks nothing").toBeGreaterThan(0);
    for (const key of labs) expect(VISUALIZATION_KEYS, `labs.yaml names ${key}`).toContain(key);
    for (const { lesson, key } of lessons) expect(labs, `${lesson} embeds ${key}`).toContain(key);
  });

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
