import type { NotationNoteDto, ProblemDetailDto } from "@tensordojo/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAuthApp } from "../auth/testing.js";
import { loadContentFromDisk, type LoadedContent } from "../content/loader.js";
import { syncContent } from "../content/sync.js";
import { notation } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";

// Seeding PGlite from the real content tree can be slow while the whole suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;

describe("the symbols a problem explains", () => {
  let t: TestDb;
  let app: ReturnType<typeof createAuthApp>;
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

  async function detail(slug: string): Promise<ProblemDetailDto> {
    const res = await app.request(`/api/problems/${slug}`);
    expect(res.status, slug).toBe(200);
    return ((await res.json()) as { data: ProblemDetailDto }).data;
  }

  /** The entry as the content file writes it, in the DTO's shape. */
  function note(slug: string): NotationNoteDto {
    const n = content.notation.find((entry) => entry.slug === slug)!;
    return {
      slug: n.slug,
      symbolLatex: n.symbolLatex,
      reading: n.reading,
      meaning: n.meaningMd,
      exampleLatex: n.exampleLatex,
    };
  }

  // Catches: the problem.yaml list dropped by the sync or the query, entries in database order
  // instead of the author's, or a field mapped from the wrong column.
  it("lists the entries problem.yaml names, in that order, with their explanations", async () => {
    expect(content.problems.some((p) => p.notationSlugs.length > 1)).toBe(true);
    expect(content.problems.some((p) => p.notationSlugs.length === 0)).toBe(true);
    for (const p of content.problems) {
      expect((await detail(p.slug)).notation, p.slug).toEqual(p.notationSlugs.map(note));
    }
  });

  // Catches: an archived entry still explained on a problem page.
  it("leaves out an archived entry", async () => {
    const p = content.problems.find((x) => x.notationSlugs.length > 1)!;
    const [hidden, ...kept] = p.notationSlugs;
    const archive = (isArchived: boolean) =>
      t.db.update(notation).set({ isArchived }).where(eq(notation.slug, hidden!));
    await archive(true);
    try {
      expect((await detail(p.slug)).notation).toEqual(kept.map(note));
    } finally {
      await archive(false);
    }
  });
});
