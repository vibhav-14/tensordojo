import type { NotationEntryDto } from "@tensordojo/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authClient, createAuthApp } from "../auth/testing.js";
import { loadContentFromDisk, type LoadedContent } from "../content/loader.js";
import type { LoadedNotation } from "../content/study-loader.js";
import { syncContent } from "../content/sync.js";
import { lesson, notation } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";

// Seeding PGlite from the real content tree can be slow while the whole suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;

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

// Expectations come from the content files, so a new batch of notation needs no test edit.
const byCode = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const NOTATION_ORDER = (a: LoadedNotation, b: LoadedNotation) =>
  byCode(a.category, b.category) || a.position - b.position || byCode(a.slug, b.slug);

/** The lessons that introduce an entry, in reading order: course, module, then lesson. */
function introducedBy(content: LoadedContent, notationSlug: string) {
  return [...content.courses]
    .sort((a, b) => a.position - b.position || byCode(a.slug, b.slug))
    .flatMap((c) =>
      [...c.modules]
        .sort((a, b) => a.position - b.position)
        .flatMap((m) =>
          [...m.lessons]
            .sort((a, b) => a.position - b.position)
            .filter((l) => l.notationSlugs.includes(notationSlug))
            .map((l) => ({ courseSlug: c.slug, slug: l.slug, title: l.title })),
        ),
    );
}

/** The words and LaTeX the search looks in. */
const searchable = (n: LoadedNotation) =>
  [n.slug, n.reading, n.meaningMd, n.symbolLatex].join("\n").toLowerCase();

/** Slugs of the live content entries a request with these filters should return, in order. */
function expectedSlugs(content: LoadedContent, filters: { q?: string; category?: string } = {}) {
  const q = filters.q?.trim().toLowerCase();
  return content.notation
    .filter((n) => !filters.category || n.category === filters.category)
    .filter((n) => !q || searchable(n).includes(q))
    .sort(NOTATION_ORDER)
    .map((n) => n.slug);
}

describe("notation read API", () => {
  let t: TestDb;
  let app: App;
  let content: LoadedContent;

  beforeAll(async () => {
    t = await createTestDb();
    content = await loadContentFromDisk();
    await syncContent(t.db, content);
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
    const slugs = slugsOf(await list());
    expect(slugs.length).toBeGreaterThan(0);
    expect(slugs).toEqual(expectedSlugs(content));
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
      lessons: introducedBy(content, "union"),
    });
  });

  // Catches: lessons listed in insertion or alphabetical order rather than reading order, a
  // lesson listed twice, or an entry no lesson introduces getting someone else's lessons.
  it("lists the lessons that introduce each entry in reading order", async () => {
    const entries = await list();
    for (const entry of entries) {
      expect(entry.lessons, entry.slug).toEqual(introducedBy(content, entry.slug));
    }
    expect(entries.some((e) => e.lessons.length > 1)).toBe(true);
    expect(entries.some((e) => e.lessons.length === 0)).toBe(true);
  });

  // Catches: the category filter ignored, or matched as a prefix ("sum" catching "sums").
  it("filters by each category, exactly", async () => {
    const categories = [...new Set(content.notation.map((n) => n.category))];
    expect(categories.length).toBeGreaterThan(1);
    for (const category of categories) {
      const entries = await list(`?category=${category}`);
      expect(entries.length, category).toBeGreaterThan(0);
      expect(
        entries.every((e) => e.category === category),
        category,
      ).toBe(true);
      expect(slugsOf(entries), category).toEqual(expectedSlugs(content, { category }));
    }
  });

  it("matches a category exactly, not as a prefix", async () => {
    const categories = new Set(content.notation.map((n) => n.category));
    const prefix = [...categories].map((c) => c.slice(0, -1)).find((p) => !categories.has(p));
    expect(await list(`?category=${prefix}`)).toEqual([]);
  });

  it("treats an empty category as no filter", async () => {
    expect(slugsOf(await list("?category="))).toEqual(expectedSlugs(content));
  });

  // Catches: search limited to one field, case-sensitive, or a LaTeX query never reaching
  // symbol_latex; every hit must contain the query and no entry containing it may be missing.
  it.each([
    ["subset", "subset"],
    ["SUBSET", "subset"],
    ["%5Csum", "\\sum"],
    ["%5Cmathbb", "\\mathbb"],
    ["n%20choose", "n choose"],
    ["%20%20cardinality%20", "cardinality"],
  ])("searches q=%s", async (q, text) => {
    const hits = slugsOf(await list(`?q=${q}`));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits).toEqual(expectedSlugs(content, { q: text }));
  });

  // Catches: unescaped LIKE wildcards, where "%" or "_" would match nearly every entry.
  it.each(["su%25m", "s_m", "%25"])("treats q=%s literally", async (q) => {
    expect(await list(`?q=${q}`)).toEqual([]);
  });

  it("combines search with the category filter", async () => {
    const filters = { q: "set", category: content.notation[0]!.category };
    const hits = slugsOf(await list(`?q=${filters.q}&category=${filters.category}`));
    expect(hits).toEqual(expectedSlugs(content, filters));
    expect(hits.length).toBeLessThan(expectedSlugs(content, { q: filters.q }).length);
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
    const shared = (await list()).find((e) => e.lessons.length > 1)!;
    const hidden = content.notation.find((n) => n.slug !== shared.slug)!.slug;
    const dropped = shared.lessons[1]!;
    const archive = (isArchived: boolean) =>
      Promise.all([
        t.db.update(notation).set({ isArchived }).where(eq(notation.slug, hidden)),
        t.db.update(lesson).set({ isArchived }).where(eq(lesson.slug, dropped.slug)),
      ]);
    await archive(true);
    try {
      const entries = await list();
      expect(slugsOf(entries)).not.toContain(hidden);
      const after = entries.find((e) => e.slug === shared.slug)!;
      expect(after.lessons.map((l) => l.slug)).not.toContain(dropped.slug);
    } finally {
      await archive(false);
    }
  });
});
