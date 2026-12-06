import type { NotationEntryDto } from "@tensordojo/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authClient, createAuthApp } from "../auth/testing.js";
import { loadContentFromDisk } from "../content/loader.js";
import { syncContent } from "../content/sync.js";
import { lesson, notation } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";

// Seeding PGlite from the real content tree can be slow while the whole suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;

const MATHS = "mathematics-for-machine-learning";

/** content/notation/sets.yaml by position. */
const SETS = [
  "element-of",
  "not-element-of",
  "empty-set",
  "set-builder",
  "subset",
  "proper-subset",
  "union",
  "intersection",
  "set-difference",
  "cardinality",
  "cartesian-product",
  "real-numbers",
];
/** content/notation/sums.yaml by position. */
const SUMS = [
  "summation",
  "product",
  "sum-over-set",
  "conditional-sum",
  "double-summation",
  "ellipsis",
  "sample-mean",
  "indicator-function",
  "factorial",
  "binomial-coefficient",
];

const ENTRY_KEYS = [
  "category",
  "exampleLatex",
  "lessons",
  "meaning",
  "reading",
  "slug",
  "symbolLatex",
];
const LESSON_KEYS = ["courseSlug", "slug", "title"];

type App = ReturnType<typeof createAuthApp>;

const slugsOf = (entries: NotationEntryDto[]) => entries.map((e) => e.slug);
/** Keeps the sets and sums entries, so these tests do not change when a module adds a category. */
const sample = (entries: NotationEntryDto[]) =>
  entries.filter((e) => e.category === "sets" || e.category === "sums");

describe("notation read API", () => {
  let t: TestDb;
  let app: App;

  beforeAll(async () => {
    t = await createTestDb();
    await syncContent(t.db, await loadContentFromDisk());
    app = createAuthApp(t.db);
  }, SETUP_TIMEOUT_MS);
  afterAll(async () => {
    await t?.close();
  });

  async function list(query = "", cookie?: string): Promise<NotationEntryDto[]> {
    const res = await app.request(`/api/notation${query}`, {
      headers: cookie ? { cookie } : {},
    });
    expect(res.status, `${query} status`).toBe(200);
    const body = (await res.json()) as { status: string; data: NotationEntryDto[] };
    expect(body.status).toBe("success");
    return body.data;
  }

  // Catches: entries in content-file order or alphabetical slug order instead of category,
  // then position; an archived or missing category; a dropped entry.
  it("lists every live entry by category, then position", async () => {
    const entries = await list();
    expect(slugsOf(sample(entries))).toEqual([...SETS, ...SUMS]);
    const categories = [...new Set(entries.map((e) => e.category))];
    expect(categories).toEqual([...categories].sort());
  });

  // Catches: a row mapped wholesale, leaking id, content hash or archive flag, or a field
  // renamed out from under the web client.
  it("sends exactly the DTO fields, with the entry's own content", async () => {
    const entries = await list();
    for (const entry of entries) expect(Object.keys(entry).sort()).toEqual(ENTRY_KEYS);
    for (const ref of entries.flatMap((e) => e.lessons)) {
      expect(Object.keys(ref).sort()).toEqual(LESSON_KEYS);
    }
    expect(entries.find((e) => e.slug === "union")).toEqual({
      slug: "union",
      symbolLatex: "\\cup",
      reading: "union",
      meaning: "$A \\cup B$ is the set of objects that are in $A$, in $B$, or in both.",
      exampleLatex: "\\{1, 2\\} \\cup \\{2, 3\\} = \\{1, 2, 3\\}",
      category: "sets",
      lessons: [
        { courseSlug: MATHS, slug: "reading-set-notation", title: "Reading set notation" },
        { courseSlug: MATHS, slug: "set-operations", title: "Combining sets" },
      ],
    });
  });

  // Catches: lessons listed in insertion or alphabetical order rather than reading order, a
  // lesson listed twice, or an entry no lesson introduces getting someone else's lessons.
  it("lists the lessons that introduce each entry in reading order", async () => {
    const entries = await list();
    const lessonsOf = (slug: string) =>
      entries.find((e) => e.slug === slug)!.lessons.map((l) => l.slug);
    expect(lessonsOf("element-of")).toEqual(["reading-set-notation", "functions-and-mappings"]);
    expect(lessonsOf("summation")).toEqual(["summation-and-product-notation"]);
    expect(lessonsOf("binomial-coefficient")).toEqual([]);
  });

  // Catches: the category filter ignored, or matched as a prefix ("sum" catching "sums").
  it.each([
    ["sums", SUMS],
    ["sets", SETS],
    ["sum", []],
  ])("filters category=%s", async (category, expected) => {
    expect(slugsOf(await list(`?category=${category}`))).toEqual(expected);
  });

  it("treats an empty category as no filter", async () => {
    expect(await list("?category=")).toEqual(await list());
  });

  // Catches: search limited to one field, case-sensitive, or a LaTeX query never reaching
  // symbol_latex (sample-mean matches through the \sum in its meaning).
  it.each([
    ["subset", ["empty-set", "subset", "proper-subset"]],
    ["SUBSET", ["empty-set", "subset", "proper-subset"]],
    ["%5Csum", ["summation", "sum-over-set", "conditional-sum", "double-summation", "sample-mean"]],
    ["%5Cmathbb", ["real-numbers", "indicator-function"]],
    ["n%20choose", ["binomial-coefficient"]],
    ["%20%20cardinality%20", ["cardinality"]],
  ])("searches q=%s", async (q, expected) => {
    expect(slugsOf(sample(await list(`?q=${q}`)))).toEqual(expected);
  });

  // Catches: unescaped LIKE wildcards, where "%" or "_" would match nearly every entry.
  it.each(["su%25m", "s_m", "%25"])("treats q=%s literally", async (q) => {
    expect(await list(`?q=${q}`)).toEqual([]);
  });

  it("combines search with the category filter", async () => {
    expect(slugsOf(await list("?q=set&category=sums"))).toEqual(["sum-over-set"]);
  });

  // Catches: a bad parameter reaching the database (NUL fails there as a 500) or being
  // silently ignored, and an error response that a cache may keep.
  it.each([
    ["q too long", `?q=${"x".repeat(101)}`],
    ["q with NUL", "?q=a%00b"],
    ["category not a slug", "?category=Sets!"],
  ])("rejects %s with 400 VALIDATION", async (_name, query) => {
    const res = await app.request(`/api/notation${query}`);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ status: "error", code: "VALIDATION" });
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  // Catches: a visitor's answer not cached, or cached without Vary: Cookie.
  it("lets any cache keep a visitor's answer for five minutes", async () => {
    const res = await app.request("/api/notation");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
    expect(res.headers.get("vary")).toMatch(/\bCookie\b/);
  });

  // Catches: a signed-in answer, which may carry a session refresh Set-Cookie, marked public
  // so a shared cache hands that cookie to the next visitor.
  it("never stores a signed-in answer", async () => {
    const { cookie } = await authClient(app).signUp();
    const res = await app.request("/api/notation", { headers: { cookie } });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("vary")).toMatch(/\bCookie\b/);
  });

  // Catches: archived entries listed, or archived lessons still offered as "introduced in".
  it("leaves out archived entries and archived lessons", async () => {
    await t.db.update(notation).set({ isArchived: true }).where(eq(notation.slug, "union"));
    await t.db
      .update(lesson)
      .set({ isArchived: true })
      .where(eq(lesson.slug, "functions-and-mappings"));
    try {
      const entries = await list();
      expect(slugsOf(entries)).not.toContain("union");
      expect(entries.find((e) => e.slug === "element-of")!.lessons.map((l) => l.slug)).toEqual([
        "reading-set-notation",
      ]);
    } finally {
      await t.db.update(notation).set({ isArchived: false }).where(eq(notation.slug, "union"));
      await t.db
        .update(lesson)
        .set({ isArchived: false })
        .where(eq(lesson.slug, "functions-and-mappings"));
    }
  });
});
