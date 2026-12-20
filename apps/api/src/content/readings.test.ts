import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContentError, loadContentFromDisk } from "./loader.js";
import { validatePy } from "./validate-py.js";

// Each case runs validate.py too, which can take a few seconds on a loaded machine.
vi.setConfig({ testTimeout: 60_000 });

const VALID_FIXTURE = fileURLToPath(new URL("./__fixtures__/valid", import.meta.url));
// The fixture lesson with two readings: a book without a URL (readings.0) and a paper (readings.1).
const THIRD = "courses/fixture-course/more/third-lesson.md";
const PAPER_URL = "https://example.org/paper";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "tensordojo-readings-"));
  await cp(VALID_FIXTURE, root, { recursive: true });
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const file = (rel: string) => path.join(root, ...rel.split("/"));
async function edit(rel: string, change: (text: string) => string) {
  const before = await readFile(file(rel), "utf8");
  const after = change(before);
  // A replace that matched nothing would make a case test the valid fixture.
  if (after === before) throw new Error(`edit of ${rel} changed nothing`);
  await writeFile(file(rel), after);
}
/** Replaces the third lesson's whole readings list with `yaml` (the lines after "readings:"). */
const setReadings = (yaml: string) =>
  edit(THIRD, (s) => s.replace(/readings:\n[\s\S]*?\n---\n/, `readings:\n${yaml}---\n`));

/** One reading's YAML lines, overriding or dropping (`null`) fields of a valid paper. */
function reading(overrides: Record<string, string | null> = {}): string {
  const fields: Record<string, string | null> = {
    kind: "paper",
    title: '"A Paper"',
    authors: '["C. Author"]',
    year: "2019",
    where: '"Section 3"',
    url: `"${PAPER_URL}"`,
    level: "core",
    why: '"Says why."',
    ...overrides,
  };
  const lines = Object.entries(fields)
    .filter((entry): entry is [string, string] => entry[1] !== null)
    .map(([key, value]) => `${key}: ${value}`);
  return lines.map((line, i) => `${i === 0 ? "  - " : "    "}${line}\n`).join("");
}

describe("lesson readings", () => {
  // Catches: the loader dropping a reading, a field, or a book's missing URL turning into a
  // string, which the lesson page and the library would then show wrongly.
  it("loads every reading with its fields, in file order", async () => {
    const content = await loadContentFromDisk(root);
    const lessons = content.courses.flatMap((c) => c.modules.flatMap((m) => m.lessons));
    const third = lessons.find((l) => l.slug === "third-lesson")!;
    expect(third.readings).toEqual([
      {
        kind: "book",
        title: "Fixture Book",
        authors: ["A. Author", "B. Author"],
        year: 2020,
        where: "Chapter 2",
        url: null,
        level: "intro",
        why: "Explains the basics slowly.",
      },
      {
        kind: "paper",
        title: "Fixture Paper",
        authors: ["C. Author"],
        year: 2019,
        where: "arXiv",
        url: PAPER_URL,
        level: "advanced",
        why: "The original result.",
      },
    ]);
    expect(lessons.find((l) => l.slug === "first-lesson")!.readings).toEqual([]);
  });

  // Each case breaks one thing. The loader and validate.py must both reject it, naming the
  // third lesson (and only it) and the same cause.
  it.each<[string, () => Promise<unknown>, RegExp]>([
    [
      "readings that are not a list",
      () => setReadings("  kind: book\n"),
      /readings: must be a list/,
    ],
    [
      "more than 8 readings",
      () =>
        setReadings(
          Array.from({ length: 9 }, (_, i) => reading({ url: `"https://example.org/p${i}"` })).join(
            "",
          ),
        ),
      /readings: a lesson may list at most 8 readings/,
    ],
    [
      "a reading that is not a mapping",
      () => setReadings('  - "a book"\n'),
      /readings\.0: must be a mapping/,
    ],
    ["a missing why", () => setReadings(reading({ why: null })), /readings\.0\.why: is required/],
    [
      "an unknown key",
      () => setReadings(`${reading()}    isbn: "123"\n`),
      /readings\.0: unknown key "isbn"/,
    ],
    [
      "an unknown kind",
      () => setReadings(reading({ kind: "blog" })),
      /readings\.0\.kind: must be one of book, paper, notes, video/,
    ],
    [
      "an unknown level",
      () => setReadings(reading({ level: "frontier" })),
      /readings\.0\.level: must be one of intro, core, advanced/,
    ],
    [
      "an http URL",
      () => edit(THIRD, (s) => s.replace(PAPER_URL, "http://example.org/paper")),
      /readings\.1\.url: must be an https URL of at most 500 characters/,
    ],
    [
      "a javascript: URL",
      () => edit(THIRD, (s) => s.replace(PAPER_URL, "javascript:alert(1)")),
      /readings\.1\.url: must be an https URL/,
    ],
    [
      "a URL with a space",
      () => edit(THIRD, (s) => s.replace(PAPER_URL, "https://example.org/a paper")),
      /readings\.1\.url: must be an https URL/,
    ],
    [
      "a URL with no dotted host",
      () => edit(THIRD, (s) => s.replace(PAPER_URL, "https://localhost/paper")),
      /readings\.1\.url: must be an https URL/,
    ],
    [
      "a URL over 500 characters",
      () => edit(THIRD, (s) => s.replace(PAPER_URL, `${PAPER_URL}/${"a".repeat(480)}`)),
      /readings\.1\.url: must be an https URL of at most 500 characters/,
    ],
    [
      "a paper without a URL",
      () => setReadings(reading({ url: null })),
      /readings\.0\.url: is required unless kind is book/,
    ],
    [
      "a title over 200 characters",
      () => setReadings(reading({ title: `"${"t".repeat(201)}"` })),
      /readings\.0\.title: must be a non-empty string of at most 200 characters/,
    ],
    [
      "an empty where",
      () => setReadings(reading({ where: '""' })),
      /readings\.0\.where: must be a non-empty string of at most 200 characters/,
    ],
    [
      "no authors",
      () => setReadings(reading({ authors: "[]" })),
      /readings\.0\.authors: must be a list of 1 to 20 names/,
    ],
    [
      "an author over 100 characters",
      () => setReadings(reading({ authors: `["${"n".repeat(101)}"]` })),
      /readings\.0\.authors\.0: must be a non-empty string of at most 100 characters/,
    ],
    [
      "a year out of range",
      () => setReadings(reading({ year: "1500" })),
      /readings\.0\.year: must be an integer from 1700 to 2100/,
    ],
    [
      "a year that is a string",
      () => setReadings(reading({ year: '"2019"' })),
      /readings\.0\.year: must be an integer from 1700 to 2100/,
    ],
    [
      "raw HTML in why",
      () => setReadings(reading({ why: '"Read <b>this</b>."' })),
      /readings\.0\.why: raw HTML is not allowed/,
    ],
    [
      "a javascript: link in a title",
      () => setReadings(reading({ title: '"[x](javascript:alert(1))"' })),
      /readings\.0\.title: link destination "javascript:alert\(1" is not allowed/,
    ],
    [
      "the same URL twice",
      () => setReadings(`${reading()}${reading({ title: '"Another"' })}`),
      /readings\.1: cites the same work as readings\.0/,
    ],
    [
      "the same book twice, by title and year",
      () =>
        setReadings(
          `${reading({ kind: "book", url: null, title: '"Deep  Learning"' })}` +
            `${reading({ kind: "book", url: null, title: '"deep learning"' })}`,
        ),
      /readings\.1: cites the same work as readings\.0/,
    ],
  ])("rejects %s", async (_label, breakContent, cause) => {
    await breakContent();

    const error = await loadContentFromDisk(root).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ContentError);
    const issues = (error as ContentError).issues;
    expect(issues.map((i) => i.problem)).toEqual(issues.map(() => THIRD));
    expect(issues.map((i) => i.message).join("\n")).toMatch(cause);

    const py = await validatePy(root);
    expect(py.code).toBe(1);
    expect(py.stdout.match(/^FAIL .*$/gm)).toEqual([`FAIL ${THIRD}`]);
    expect(py.stdout).toMatch(cause);
    expect(py.stdout).not.toMatch(/validator crashed|Traceback/);
  });

  // Catches: either validator rejecting a legitimate reading, so both must accept each.
  it.each<[string, string]>([
    [
      "a URL with a port, query, fragment and parentheses",
      reading({ url: '"https://www.example.org:8443/a_(b)/c.pdf?x=1&y=%20#sec-2.1"' }),
    ],
    [
      "exactly 8 readings",
      Array.from({ length: 8 }, (_, i) => reading({ url: `"https://example.org/p${i}"` })).join(""),
    ],
    [
      "the same title in different years",
      `${reading({ kind: "book", url: null })}${reading({ kind: "book", url: null, year: "2020" })}`,
    ],
    [
      "notes, a video and maths in why",
      `${reading({ kind: "notes" })}${reading({ kind: "video", url: '"https://example.org/v"', why: '"Derives $x < y$."' })}`,
    ],
  ])("accepts %s", async (_label, yaml) => {
    await setReadings(yaml);
    await expect(loadContentFromDisk(root)).resolves.toBeDefined();
    expect(await validatePy(root)).toMatchObject({ code: 0 });
  });
});
