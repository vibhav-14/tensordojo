import type { LibraryReadingDto } from "@tensordojo/shared";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authClient, createAuthApp } from "../auth/testing.js";
import { loadContentFromDisk } from "../content/loader.js";
import { syncContent } from "../content/sync.js";
import { course, lesson } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { mergeReadings } from "./queries.js";

// Seeding PGlite can be slow while the whole suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;
const VALID_FIXTURE = fileURLToPath(new URL("../content/__fixtures__/valid", import.meta.url));

const WORK_KEYS = ["authors", "citations", "kind", "title", "url", "year"];
const CITATION_KEYS = [
  "courseSlug",
  "courseTitle",
  "lessonSlug",
  "lessonTitle",
  "level",
  "where",
  "why",
];

// The fixture's readings: the third lesson (a learn course) cites a book and a paper; the cross
// lesson (a build course) cites the same paper with its own chapter, level and reason.
const THIRD = {
  courseSlug: "fixture-course",
  courseTitle: "Fixture Course",
  lessonSlug: "third-lesson",
  lessonTitle: "Third Lesson",
};
const CROSS = {
  courseSlug: "other-course",
  courseTitle: "Other Course",
  lessonSlug: "cross-lesson",
  lessonTitle: "Cross Lesson",
};
const BOOK: LibraryReadingDto = {
  kind: "book",
  title: "Fixture Book",
  authors: ["A. Author", "B. Author"],
  year: 2020,
  url: null,
  citations: [{ ...THIRD, where: "Chapter 2", level: "intro", why: "Explains the basics slowly." }],
};
const PAPER: LibraryReadingDto = {
  kind: "paper",
  title: "Fixture Paper",
  authors: ["C. Author"],
  year: 2019,
  url: "https://example.org/paper",
  citations: [
    { ...THIRD, where: "arXiv", level: "advanced", why: "The original result." },
    { ...CROSS, where: "Section 3", level: "core", why: "Applies the result to a build." },
  ],
};

describe("library read API", () => {
  let t: TestDb;
  let app: ReturnType<typeof createAuthApp>;

  beforeAll(async () => {
    t = await createTestDb();
    await syncContent(t.db, await loadContentFromDisk(VALID_FIXTURE));
    app = createAuthApp(t.db);
  }, SETUP_TIMEOUT_MS);
  afterAll(async () => {
    await t?.close();
  });

  async function library(): Promise<LibraryReadingDto[]> {
    const res = await app.request("/api/library");
    expect(res.status).toBe(200);
    return ((await res.json()) as { data: LibraryReadingDto[] }).data;
  }

  // Catches: a work cited by two lessons listed twice, a citation lost in the merge, works out
  // of course order, or row fields (ids, hashes) leaking into the DTO.
  it("lists each work once with every lesson citing it, in course order", async () => {
    const works = await library();
    expect(works).toEqual([BOOK, PAPER]);
    for (const work of works) {
      expect(Object.keys(work).sort()).toEqual(WORK_KEYS);
      for (const citation of work.citations) {
        expect(Object.keys(citation).sort()).toEqual(CITATION_KEYS);
      }
    }
  });

  // Catches: an archived lesson or course still credited with a citation, or a work only it
  // cites still listed.
  it("leaves out archived lessons and courses", async () => {
    await t.db.update(lesson).set({ isArchived: true }).where(eq(lesson.slug, "cross-lesson"));
    try {
      expect(await library()).toEqual([BOOK, { ...PAPER, citations: [PAPER.citations[0]] }]);
    } finally {
      await t.db.update(lesson).set({ isArchived: false }).where(eq(lesson.slug, "cross-lesson"));
    }
    await t.db.update(course).set({ isArchived: true }).where(eq(course.slug, "fixture-course"));
    try {
      expect(await library()).toEqual([{ ...PAPER, citations: [PAPER.citations[1]] }]);
    } finally {
      await t.db.update(course).set({ isArchived: false }).where(eq(course.slug, "fixture-course"));
    }
  });

  // Catches: a visitor's answer not cached, a signed-in answer marked public, or no Vary.
  it("caches the list for visitors only", async () => {
    const { cookie } = await authClient(app).signUp();
    for (const [headers, cacheControl] of [
      [{}, "public, max-age=300"],
      [{ cookie }, "private, no-store"],
    ] as const) {
      const res = await app.request("/api/library", { headers });
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe(cacheControl);
      expect(res.headers.get("vary")).toMatch(/\bCookie\b/);
    }
  });
});

describe("merging readings into works", () => {
  const book = (title: string, year: number) => ({
    kind: "book" as const,
    title,
    authors: ["A. Author"],
    year,
    where: "Chapter 1",
    url: null,
    level: "intro" as const,
    why: "Why.",
  });

  // Catches: books without a URL merged on title alone (two editions are two works), or not
  // merged when only the title's case or spacing differs.
  it("merges URL-less works by normalised title and year", () => {
    const works = mergeReadings([
      { ...THIRD, readings: [book("Deep Learning", 2016), book("Deep Learning", 2023)] },
      { ...CROSS, readings: [book("deep  learning", 2016)] },
    ]);
    expect(works.map((w) => [w.title, w.year, w.citations.map((c) => c.lessonSlug)])).toEqual([
      ["Deep Learning", 2016, ["third-lesson", "cross-lesson"]],
      ["Deep Learning", 2023, ["third-lesson"]],
    ]);
  });
});
