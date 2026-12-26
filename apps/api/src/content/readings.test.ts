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
const CROSS = "courses/other-course/only/cross-lesson.md";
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

/**
 * One reading's YAML lines, overriding or dropping (`null`) fields of a valid paper, which is not
 * the paper the cross lesson cites.
 */
function reading(overrides: Record<string, string | null> = {}): string {
  const fields: Record<string, string | null> = {
    kind: "paper",
    title: '"A Paper"',
    authors: '["C. Author"]',
    year: "2019",
    where: '"Section 3"',
    url: '"https://example.org/a-paper"',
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
          Array.from({ length: 9 }, (_, i) => reading({ title: `"P${i}"`, url: `"https://example.org/p${i}"` })).join(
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
      () => setReadings(reading({ level: "expert" })),
      /readings\.0\.level: must be one of intro, core, advanced, frontier$/m,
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
      /readings\.0\.why: is shown as plain text/,
    ],
    [
      "a javascript: link in a title",
      () => setReadings(reading({ title: '"[x](javascript:alert(1))"' })),
      /readings\.0\.title: is shown as plain text/,
    ],
    [
      "maths in why, which readers would see as typed",
      () => setReadings(reading({ why: '"Derives $x < y$."' })),
      /readings\.0\.why: is shown as plain text/,
    ],
    [
      "a title of spaces",
      () => setReadings(reading({ title: '"   "' })),
      /readings\.0\.title: must be a non-empty string/,
    ],
    [
      "an author of spaces",
      () => setReadings(reading({ authors: '["   "]' })),
      /readings\.0\.authors\.0: must be a non-empty string/,
    ],
    // jsonb cannot store either, so the seed would fail; and Python and JavaScript disagree on
    // which of the others are whitespace, so they would disagree on duplicate titles.
    ...["\\u0000", "\\ud800", "\\u0085", "\\u001c", "\\ufeff", "\\u00a0", "\\u202e", "\\u00ad", "\\u200f"].map(
      (escape): [string, () => Promise<unknown>, RegExp] => [
        `a title containing ${escape}`,
        () => setReadings(reading({ title: `"A${escape}Paper"` })),
        /readings\.0\.title: must not contain control or invisible characters/,
      ],
    ),
    [
      "maths opened by a byte order mark",
      () => setReadings(reading({ title: '"$\\ufeff<b>$"' })),
      /readings\.0\.title: must not contain control or invisible characters/,
    ],
    ...[
      ["an anchor", "&a x", /anchors, aliases and tags/],
      ["an alias", "*a", /anchors, aliases and tags/],
      ["a tag", "!!str x", /anchors, aliases and tags/],
      ["a flow mapping", "{a: 1}", /flow mappings are not supported/],
    ].map(([label, value, cause]): [string, () => Promise<unknown>, RegExp] => [
      `${label as string} as a title`,
      () => setReadings(reading({ title: value as string })),
      cause as RegExp,
    ]),
    [
      "a list inside authors",
      () => setReadings(reading({ authors: '[["A"]]' })),
      /nested flow collections are not supported/,
    ],
    [
      "an author broken over two lines",
      () => setReadings(reading({ authors: "[Ada\n      Lovelace]" })),
      /a string must stay on one line/,
    ],
    [
      "an empty item in authors",
      () => setReadings(reading({ authors: '["A",,]' })),
      /empty item in flow sequence|invalid YAML/,
    ],
    [
      "authors as dashes inside brackets",
      () => setReadings(reading({ authors: "[\n      - Ada Lovelace\n    ]" })),
      /quote this value|nested flow collections/,
    ],
    [
      "a no-break space before an unquoted author",
      () => setReadings(reading({ authors: "[Ada, \u00a0Bob]" })),
      /readings\.0\.authors.*: must not contain control or invisible characters/,
    ],
    ...[
      ["a value on the line after its key", { url: '\n      "https://example.org/a"' }],
      ["a list on the line after its key", { authors: '\n      ["A"]' }],
    ].map(([label, override]): [string, () => Promise<unknown>, RegExp] => [
      label as string,
      () => setReadings(reading(override as Record<string, string>)),
      /expected 'key: value' on one line/,
    ]),
    [
      "a quoted key",
      () => setReadings(reading().replace("level:", '"level":')),
      /expected 'key: value' on one line/,
    ],
    [
      "a tab before an item on a line of its own",
      () => setReadings(reading({ authors: '[\n    \t"A"\n    ]' })),
      /tabs are not allowed for indentation/,
    ],
    [
      "the same book, once with a comment after an apostrophe in its title",
      () =>
        setReadings(
          reading({ kind: "book", url: null, title: "Bishop's Book # 2nd edition" }) +
            reading({ kind: "book", url: null, title: `"Bishop's Book"` }),
        ),
      /readings\.1: cites the same work as readings\.0/,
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
      Array.from({ length: 8 }, (_, i) => reading({ title: `"P${i}"`, url: `"https://example.org/p${i}"` })).join(""),
    ],
    [
      "the same title in different years",
      `${reading({ kind: "book", url: null })}${reading({ kind: "book", url: null, year: "2020" })}`,
    ],
    [
      "notes and a video at the frontier level",
      `${reading({ kind: "notes" })}${reading({ kind: "video", title: '"A Talk"', url: '"https://example.org/v"', level: "frontier" })}`,
    ],
    [
      "prices and a comparison, which are not markup",
      reading({ title: '"Is P<NP?"', why: '"Costs $5 or $6, and 1 < 2 > 0."' }),
    ],
    [
      "titles that differ only by a case pair some Unicode versions lack",
      `${reading({ kind: "book", url: null, title: '"\\ua7dc"' })}` +
        `${reading({ kind: "book", url: null, title: '"\\u019b"' })}`,
    ],
  ])("accepts %s", async (_label, yaml) => {
    await setReadings(yaml);
    await expect(loadContentFromDisk(root)).resolves.toBeDefined();
    expect(await validatePy(root)).toMatchObject({ code: 0 });
  });

  // Catches: either validator rejecting an ordinary way of writing a list, or splitting it wrongly.
  it.each<[string, string, string[]]>([
    ["a trailing comma", '["A",]', ["A"]],
    ["several lines", '[\n      "A", # first\n      B. C,\n    ]', ["A", "B. C"]],
    ["quoted commas and quotes", '["A \\"B, C\\" D", \'E, F\']', ['A "B, C" D', "E, F"]],
    ["an apostrophe", "[Peter O'Hearn, B]", ["Peter O'Hearn", "B"]],
  ])("reads authors with %s", async (_label, yaml, authors) => {
    await setReadings(reading({ authors: yaml }));
    // The cross lesson is made to cite the same paper; its authors must match, which also makes validate.py
    // compare its own parse of the list with the plain spelling below.
    await edit(CROSS, (s) =>
      s
        .replace('"Fixture Paper"', '"A Paper"')
        .replace(PAPER_URL, "https://example.org/a-paper")
        .replace(
          'authors: ["C. Author"]',
          `authors:\n${authors.map((a) => `      - ${JSON.stringify(a)}\n`).join("")}`.trimEnd(),
        ),
    );
    const content = await loadContentFromDisk(root);
    const lessons = content.courses.flatMap((c) => c.modules.flatMap((m) => m.lessons));
    expect(lessons.find((l) => l.slug === "third-lesson")!.readings[0]!.authors).toEqual(authors);
    expect(await validatePy(root)).toMatchObject({ code: 0 });
  });

  // Catches: two lessons disagreeing about one work, which the Library would hide by showing the
  // first lesson's details, or list twice when only the URL differs.
  it.each<[string, () => Promise<unknown>, string]>([
    ["kind", () => edit(CROSS, (s) => s.replace("kind: paper", "kind: notes")), "kind"],
    ["title", () => edit(CROSS, (s) => s.replace("Fixture Paper", "Another Paper")), "title"],
    ["authors", () => edit(CROSS, (s) => s.replace("C. Author", "Carol Author")), "authors"],
    ["year", () => edit(CROSS, (s) => s.replace("year: 2019", "year: 2020")), "year"],
    [
      "title and year",
      () =>
        edit(CROSS, (s) => s.replace("Fixture Paper", "Another").replace("year: 2019", "year: 2020")),
      "title, year",
    ],
    ["URL", () => edit(CROSS, (s) => s.replace(PAPER_URL, `${PAPER_URL}/`)), "url"],
  ])("rejects the same work cited with a different %s", async (_label, breakContent, fields) => {
    await breakContent();
    const message = `readings.0: is the same work as readings.1 in ${THIRD}, but with a different ${fields}`;

    const error = await loadContentFromDisk(root).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ContentError);
    expect((error as ContentError).issues).toEqual([{ problem: CROSS, message }]);

    const py = await validatePy(root);
    expect(py.code).toBe(1);
    expect(py.stdout.match(/^FAIL .*$/gm)).toEqual([`FAIL ${CROSS}`]);
    expect(py.stdout.replace(/\r/g, "").split("\n").map((l) => l.trim())).toContainEqual(
      expect.stringMatching(new RegExp(`${message.replace(/[.]/g, "\\.")}$`)),
    );
  });

  // Catches: a book cited with a link in one lesson and without one in another listed twice.
  it("rejects the same book cited with and without a URL", async () => {
    await edit(CROSS, (s) =>
      s
        .replace("kind: paper", "kind: book")
        .replace("Fixture Paper", "Fixture Book")
        .replace('["C. Author"]', '["A. Author", "B. Author"]')
        .replace("year: 2019", "year: 2020")
        .replace(PAPER_URL, "https://example.org/book"),
    );
    const message = `readings.0: is the same work as readings.0 in ${THIRD}, but with a different url`;
    await expect(loadContentFromDisk(root)).rejects.toMatchObject({
      issues: [{ problem: CROSS, message }],
    });
    expect((await validatePy(root)).stdout).toContain(message);
  });
});
