import type { LibraryCourseDto, ReadingDto } from "@tensordojo/shared";
import { fileURLToPath } from "node:url";
import { eq, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authClient, createAuthApp } from "../auth/testing.js";
import { loadContentFromDisk } from "../content/loader.js";
import { syncContent } from "../content/sync.js";
import { course, courseModule, lesson } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { groupReadings } from "./queries.js";

// Seeding PGlite can be slow while the whole suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;
const VALID_FIXTURE = fileURLToPath(new URL("../content/__fixtures__/valid", import.meta.url));

const COURSE_KEYS = ["modules", "readings", "slug", "title"];
const WORK_KEYS = ["authors", "citations", "kind", "title", "url", "year"];
const CITATION_KEYS = ["lessonSlug", "lessonTitle", "level", "moduleSlug", "where", "why"];

// The fixture's readings: the third lesson (a learn course) cites a book and a paper; the cross
// lesson (a build course) cites the same paper with its own chapter, level and reason.
const PAPER = {
  kind: "paper" as const,
  title: "Fixture Paper",
  authors: ["C. Author"],
  year: 2019,
  url: "https://example.org/paper",
};
const FIXTURE_COURSE: LibraryCourseDto = {
  slug: "fixture-course",
  title: "Fixture Course",
  modules: [{ slug: "more", title: "More" }],
  readings: [
    {
      kind: "book",
      title: "Fixture Book",
      authors: ["A. Author", "B. Author"],
      year: 2020,
      url: null,
      citations: [
        {
          moduleSlug: "more",
          lessonSlug: "third-lesson",
          lessonTitle: "Third Lesson",
          where: "Chapter 2",
          level: "intro",
          why: "Explains the basics slowly.",
        },
      ],
    },
    {
      ...PAPER,
      citations: [
        {
          moduleSlug: "more",
          lessonSlug: "third-lesson",
          lessonTitle: "Third Lesson",
          where: "arXiv",
          level: "advanced",
          why: "The original result.",
        },
      ],
    },
  ],
};
const OTHER_COURSE: LibraryCourseDto = {
  slug: "other-course",
  title: "Other Course",
  modules: [{ slug: "only", title: "Only" }],
  readings: [
    {
      ...PAPER,
      citations: [
        {
          moduleSlug: "only",
          lessonSlug: "cross-lesson",
          lessonTitle: "Cross Lesson",
          where: "Section 3",
          level: "core",
          why: "Applies the result to a build.",
        },
      ],
    },
  ],
};

const book = (title: string, year = 2016): ReadingDto => ({
  kind: "book",
  title,
  authors: ["A. Author"],
  year,
  where: "Chapter 1",
  url: null,
  level: "intro",
  why: "Why.",
});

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

  async function library(): Promise<LibraryCourseDto[]> {
    const res = await app.request("/api/library");
    expect(res.status).toBe(200);
    return ((await res.json()) as { data: LibraryCourseDto[] }).data;
  }

  // Catches: a work missing from one of the courses that cite it, a citation credited to the
  // wrong course or topic, or row fields (ids, hashes) leaking into the DTO.
  it("lists each course's works with the lessons citing them", async () => {
    const courses = await library();
    expect(courses).toEqual([FIXTURE_COURSE, OTHER_COURSE]);
    for (const c of courses) {
      expect(Object.keys(c).sort()).toEqual(COURSE_KEYS);
      for (const work of c.readings) {
        expect(Object.keys(work).sort()).toEqual(WORK_KEYS);
        for (const citation of work.citations) {
          expect(Object.keys(citation).sort()).toEqual(CITATION_KEYS);
        }
      }
    }
  });

  // Catches: any part of the ordering lost. The rows are inserted in the reverse of the expected
  // order, and each pair is told apart by one sort key alone.
  it("orders courses as the course list does, then modules and lessons by position", async () => {
    const insertCourse = async (
      slug: string,
      section: "learn" | "build",
      position: number,
      modules: { slug: string; position: number; lessons: [slug: string, position: number][] }[],
    ) => {
      const shared = { title: slug, summary: "A summary." };
      const [c] = await t.db
        .insert(course)
        .values({ slug, section, position, contentHash: "test", ...shared })
        .returning();
      for (const m of modules) {
        const [row] = await t.db
          .insert(courseModule)
          .values({ courseId: c!.id, slug: m.slug, position: m.position, ...shared })
          .returning();
        for (const [lessonSlug, lessonPosition] of m.lessons) {
          await t.db.insert(lesson).values({
            courseId: c!.id,
            moduleId: row!.id,
            slug: lessonSlug,
            position: lessonPosition,
            title: lessonSlug,
            summary: "A summary.",
            bodyMd: "Body.",
            estimatedMinutes: 5,
            readings: [book(`Book of ${lessonSlug}`)],
            contentHash: "test",
          });
        }
      }
    };
    const one = (name: string) => [
      { slug: "m", position: 0, lessons: [[name, 0]] as [string, number][] },
    ];
    await insertCourse("order-a-build", "build", 0, one("fifth"));
    await insertCourse("order-b-late", "learn", 9, one("fourth"));
    await insertCourse("order-d-tie", "learn", 8, one("third"));
    await insertCourse("order-c-tie", "learn", 8, [
      { slug: "a-later", position: 1, lessons: [["second", 0]] },
      {
        slug: "z-earlier",
        position: 0,
        lessons: [
          ["first-b", 1],
          ["first-z", 0],
        ],
      },
    ]);
    try {
      const courses = (await library()).filter((c) => c.slug.startsWith("order-"));
      expect(
        courses.map((c) => [
          c.slug,
          c.modules.map((m) => m.slug),
          c.readings.map((r) => r.citations[0]!.lessonSlug),
        ]),
      ).toEqual([
        ["order-c-tie", ["z-earlier", "a-later"], ["first-z", "first-b", "second"]],
        ["order-d-tie", ["m"], ["third"]],
        ["order-b-late", ["m"], ["fourth"]],
        ["order-a-build", ["m"], ["fifth"]],
      ]);
    } finally {
      await t.db.delete(course).where(like(course.slug, "order-%"));
    }
  });

  // Catches: an archived lesson, module or course still credited with its citations.
  it.each<[string, typeof lesson | typeof courseModule | typeof course, string, unknown]>([
    ["lesson", lesson, "cross-lesson", [FIXTURE_COURSE]],
    ["module", courseModule, "more", [OTHER_COURSE]],
    ["course", course, "fixture-course", [OTHER_COURSE]],
  ])("leaves out an archived %s", async (_label, table, slug, expected) => {
    await t.db.update(table).set({ isArchived: true }).where(eq(table.slug, slug));
    try {
      expect(await library()).toEqual(expected);
    } finally {
      await t.db.update(table).set({ isArchived: false }).where(eq(table.slug, slug));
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

describe("grouping readings into works", () => {
  const row = (courseSlug: string, lessonSlug: string, readings: ReadingDto[]) => ({
    courseSlug,
    courseTitle: courseSlug,
    moduleSlug: "m",
    moduleTitle: "M",
    lessonSlug,
    lessonTitle: lessonSlug,
    readings,
  });

  // Catches: books without a URL merged on title alone (two editions are two works), not merged
  // when only the title's case or spacing differs, or merged across courses.
  it("merges a course's URL-less works by normalised title and year", () => {
    const courses = groupReadings([
      row("a", "one", [book("Deep Learning"), book("Deep Learning", 2023)]),
      row("a", "two", [book("deep  learning")]),
      row("b", "three", [book("Deep Learning")]),
    ]);
    expect(
      courses.map((c) => [
        c.slug,
        c.readings.map((w) => [w.year, w.citations.map((x) => x.lessonSlug)]),
      ]),
    ).toEqual([
      [
        "a",
        [
          [2016, ["one", "two"]],
          [2023, ["one"]],
        ],
      ],
      ["b", [[2016, ["three"]]]],
    ]);
  });
});
