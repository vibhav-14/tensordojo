import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { courseArt, roadmapArt } from "./course-art";

const root = join(import.meta.dirname, "../../../..");

/** Every published course, and every course that has a syllabus. */
const slugs = new Set([
  ...readdirSync(join(root, "content/courses")),
  ...readdirSync(join(root, "docs/syllabus"))
    .filter((file) => file !== "roadmaps.md")
    .flatMap((file) => {
      const text = readFileSync(join(root, "docs/syllabus", file), "utf8");
      return /Slug: `([a-z-]+)`/.exec(text)?.[1] ?? [];
    }),
]);

describe("courseArt", () => {
  // Catches: a new course shown with the stand-in picture, or two courses with the same one.
  it("has a different picture for every course", () => {
    expect(slugs.size).toBeGreaterThanOrEqual(16);
    const pictures = [...slugs].map((slug) => courseArt(slug).boxes);
    expect([...slugs].filter((slug) => courseArt(slug) === roadmapArt)).toEqual([]);
    expect(new Set(pictures).size).toBe(slugs.size);
  });
});
